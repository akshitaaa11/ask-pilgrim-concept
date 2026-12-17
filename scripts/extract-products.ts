/**
 * Stage 2 of the data pipeline: turn each downloaded product page into a structured record.
 *
 *   npm run extract                 # every product not yet extracted
 *   npm run extract -- --force      # re-extract everything
 *   npm run extract -- --only=<handle>
 *
 * For each product it:
 *   1. cleans the page HTML to readable text (drops scripts, menus, popups, reviews, testimonials),
 *   2. asks Claude to fill in lib/product-schema.ts → ExtractedProduct, quoting the page verbatim,
 *   3. takes prices, sizes, tags and images straight from Shopify's JSON (never from the model),
 *   4. checks that key claims really appear in the page text and lists any that don't in needs_review,
 *   5. applies human corrections from data/overrides/<slug>.json,
 *   6. writes data/products/<slug>.json.
 * A final pass links pairs_well_with between products (from page suggestions and from combos).
 */
import { mkdir, readFile, writeFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import * as cheerio from "cheerio";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { ExtractedProduct, Product, type Variant } from "../lib/product-schema";

const RAW = path.resolve("data/raw");
const OUT = path.resolve("data/products");
const OVERRIDES = path.resolve("data/overrides");
const MODEL = process.env.EXTRACT_MODEL ?? "claude-sonnet-5-5";
const CONCURRENCY = Number(process.env.EXTRACT_CONCURRENCY ?? 3);
const MAX_PAGE_CHARS = 90_000;
const FORCE = process.argv.includes("--force");
const ONLY = process.argv.find((a) => a.startsWith("--only="))?.split("=")[1];

let client: Anthropic | null = null;

type CatalogEntry = {
  handle: string; category: "hair" | "skin"; is_bundle: boolean; url: string; scraped_at: string;
  shopify: {
    title: string; body_html: string | null; product_type: string; tags: string[] | string;
    variants: { title: string; price: string; compare_at_price: string | null; available?: boolean }[];
    images: { src: string }[];
  };
};

// ---------- 1. HTML → text ----------
const NOISE = /(review|judgeme|jdgm|testimonial|real-people|cart|drawer|popup|modal|newsletter|login|otp|announcement|cookie|wishlist|recently-viewed|you-may-also)/i;

export function pageToText(html: string): { text: string; rating: { average: number | null; count: number | null } } {
  const $ = cheerio.load(html);

  // Aggregate rating only, from JSON-LD. Individual reviews are never kept.
  let rating = { average: null as number | null, count: null as number | null };
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const data = JSON.parse($(el).text());
      const items = Array.isArray(data) ? data : [data];
      for (const item of items) {
        const agg = item?.aggregateRating;
        if (agg) rating = { average: Number(agg.ratingValue) || null, count: Number(agg.reviewCount ?? agg.ratingCount) || null };
      }
    } catch { /* ignore malformed JSON-LD */ }
  });

  $("script, style, noscript, svg, iframe, header, footer, nav, form, link, meta").remove();
  $("*").each((_, el) => {
    const $el = $(el);
    const marker = `${$el.attr("class") ?? ""} ${$el.attr("id") ?? ""}`;
    if (NOISE.test(marker) && $el.find("h1").length === 0) $el.remove();
  });

  $("h1, h2, h3, h4, h5").each((_, el) => { $(el).prepend("\n## ").append("\n"); });
  $("li").each((_, el) => { $(el).prepend("\n- "); });
  $("td, th").each((_, el) => { $(el).append(" | "); });
  $("p, div, tr, br, section, details, summary").each((_, el) => { $(el).after("\n"); });

  const text = $("body").text()
    .split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean)
    .filter((line, i, all) => line !== all[i - 1]) // drop immediate repeats (carousels, sliders)
    .join("\n");
  return { text: text.slice(0, MAX_PAGE_CHARS), rating };
}

const htmlToPlain = (html: string | null) => (html ? cheerio.load(html).text().replace(/\s+/g, " ").trim() : "");

// ---------- 2. Claude extraction ----------
const toolSchema = (() => {
  const s = z.toJSONSchema(ExtractedProduct) as Record<string, unknown>;
  delete s.$schema;
  return s;
})();

const SYSTEM = `You extract product data from a Pilgrim (discoverpilgrim.com) product page for a product knowledge base.
Rules:
- Use ONLY what is on the page text given. Never add outside knowledge about ingredients or products.
- Copy claims, steps, results wording, FAQs and benefits VERBATIM (keep * marks and numbers exactly).
- If something is not on the page, use null or [].
- Ignore prices, discounts, coupons, offers, delivery promises, site-wide marketing, reviews and testimonials.
- full_ingredients: include every row of the ingredient list or table, in page order.
- origin: only when the page explicitly ties the product or a hero ingredient to Korea/Jeju, France/Bordeaux, Spain, the Amazon or Australia.
Call save_product exactly once.`;

async function extract(entry: CatalogEntry, pageText: string): Promise<ExtractedProduct> {
  const user = `PRODUCT TITLE: ${entry.shopify.title}
SHOPIFY TYPE: ${entry.shopify.product_type}
CATEGORY: ${entry.category}${entry.is_bundle ? " (this is a combo/kit: fill bundle_contains)" : ""}

SHOPIFY DESCRIPTION:
${htmlToPlain(entry.shopify.body_html)}

PAGE TEXT:
${pageText}`;

  for (let attempt = 1; attempt <= 2; attempt++) {
    client ??= new Anthropic();
    const msg = await client.messages.create({
      model: MODEL,
      max_tokens: 16000,
      system: SYSTEM,
      tools: [{ name: "save_product", description: "Save the extracted product record", input_schema: toolSchema as Anthropic.Tool.InputSchema }],
      tool_choice: { type: "tool", name: "save_product" },
      messages: [{ role: "user", content: user }],
    });
    const block = msg.content.find((b) => b.type === "tool_use");
    const parsed = ExtractedProduct.safeParse(block && "input" in block ? block.input : null);
    if (parsed.success) return parsed.data;
    if (attempt === 2) throw new Error(`invalid extraction: ${parsed.error.message.slice(0, 500)}`);
  }
  throw new Error("unreachable");
}

// ---------- 3–5. merge, verify, override ----------
const norm = (s: string) => s.toLowerCase().replace(/[*"'“”‘’]/g, "").replace(/[^\p{L}\p{N}%]+/gu, " ").trim();

export function verify(x: ExtractedProduct, pageText: string): string[] {
  const page = norm(pageText);
  const found = (s: string | null) => !s || page.includes(norm(s).slice(0, 80));
  const missing: string[] = [];
  if (!found(x.tagline)) missing.push("tagline");
  if (!found(x.results_timeline)) missing.push("results_timeline");
  x.clinical_claims.forEach((c, i) => { if (!found(c)) missing.push(`clinical_claims[${i}]`); });
  x.how_to_use.forEach((s, i) => { if (!found(s)) missing.push(`how_to_use[${i}]`); });
  x.key_ingredients.forEach((k, i) => {
    if (k.percent !== null && !page.includes(`${k.percent}%`)) missing.push(`key_ingredients[${i}].percent`);
  });
  x.faqs.forEach((f, i) => { if (!found(f.q)) missing.push(`faqs[${i}]`); });
  return missing;
}

const rupees = (s: string | null) => (s && Number(s) > 0 ? Math.round(Number(s)) : null);
function variants(entry: CatalogEntry): z.infer<typeof Variant>[] {
  return entry.shopify.variants.map((v) => {
    const price = rupees(v.price);
    const compare = rupees(v.compare_at_price);
    return { size: v.title === "Default Title" ? "one size" : v.title, mrp_inr: compare ?? price, price_inr: price, available: v.available ?? true };
  });
}

function deepMerge<T>(base: T, patch: unknown): T {
  if (patch === null || typeof patch !== "object" || Array.isArray(patch)) return patch as T;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(patch)) out[k] = deepMerge(out[k], v);
  return out as T;
}

async function processOne(entry: CatalogEntry): Promise<string> {
  const outFile = path.join(OUT, `${entry.handle}.json`);
  if (!FORCE && !ONLY && existsSync(outFile)) return "skipped (exists)";
  const htmlFile = path.join(RAW, "pages", `${entry.handle}.html`);
  if (!existsSync(htmlFile)) return "skipped (no page downloaded)";

  const { text, rating } = pageToText(await readFile(htmlFile, "utf8"));
  const x = await extract(entry, text);
  const tags = Array.isArray(entry.shopify.tags) ? entry.shopify.tags : entry.shopify.tags.split(",").map((t) => t.trim());

  let record: Product = {
    ...x,
    slug: entry.handle,
    category: entry.category,
    is_bundle: entry.is_bundle,
    shopify_type: entry.shopify.product_type || null,
    tags,
    variants: variants(entry),
    rating,
    image_urls: entry.shopify.images.map((i) => i.src),
    pairs_well_with: [],
    do_not_mix_with: [],
    translations: {},
    source_url: entry.url,
    scraped_at: entry.scraped_at,
    extraction: { model: MODEL, at: new Date().toISOString(), needs_review: verify(x, text), reviewed: false },
  };

  const overrideFile = path.join(OVERRIDES, `${entry.handle}.json`);
  if (existsSync(overrideFile)) record = deepMerge(record, JSON.parse(await readFile(overrideFile, "utf8")));

  const checked = Product.parse(record);
  await writeFile(outFile, JSON.stringify(checked, null, 2) + "\n");
  return checked.extraction.needs_review.length ? `ok, ${checked.extraction.needs_review.length} to review` : "ok";
}

// ---------- 6. link pairs ----------
async function linkPairs() {
  const files = (await readdir(OUT)).filter((f) => f.endsWith(".json"));
  const products: Product[] = await Promise.all(files.map(async (f) => JSON.parse(await readFile(path.join(OUT, f), "utf8"))));
  const singles = products.filter((p) => !p.is_bundle);

  const toSlug = (name: string): string | null => {
    const n = norm(name);
    const exact = singles.find((p) => norm(p.name) === n);
    if (exact) return exact.slug;
    const partial = singles.filter((p) => norm(p.name).includes(n) || n.includes(norm(p.name)));
    return partial.length === 1 ? partial[0].slug : null; // ambiguous → leave for a human
  };

  const pairs = new Map<string, Set<string>>(singles.map((p) => [p.slug, new Set<string>()]));
  const add = (a: string, b: string) => { if (a !== b) { pairs.get(a)?.add(b); pairs.get(b)?.add(a); } };

  for (const p of singles) for (const name of p.pairs_mentioned) { const s = toSlug(name); if (s) add(p.slug, s); }
  for (const b of products.filter((p) => p.is_bundle)) {
    const inside = b.bundle_contains.map(toSlug).filter((s): s is string => !!s);
    for (const a of inside) for (const c of inside) add(a, c);
  }

  for (const p of singles) {
    const overrideFile = path.join(OVERRIDES, `${p.slug}.json`);
    const override = existsSync(overrideFile) ? JSON.parse(await readFile(overrideFile, "utf8")) : {};
    if (override.pairs_well_with) continue; // a human set it; keep theirs
    p.pairs_well_with = [...(pairs.get(p.slug) ?? [])].sort();
    await writeFile(path.join(OUT, `${p.slug}.json`), JSON.stringify(p, null, 2) + "\n");
  }
  console.log(`Linked pairs for ${singles.length} products using ${products.length - singles.length} combos.`);
}

// ---------- main ----------
async function main() {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("Set ANTHROPIC_API_KEY (e.g. in .env.local) first.");
  await mkdir(OUT, { recursive: true });
  const catalog: CatalogEntry[] = JSON.parse(await readFile(path.join(RAW, "catalog.json"), "utf8"));
  const queue = ONLY ? catalog.filter((c) => c.handle === ONLY) : catalog;
  console.log(`Extracting ${queue.length} products with ${MODEL}…`);

  let next = 0;
  const failures: string[] = [];
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (next < queue.length) {
      const entry = queue[next++];
      try {
        console.log(`  ${entry.handle}: ${await processOne(entry)}`);
      } catch (e) {
        failures.push(entry.handle);
        console.error(`  ${entry.handle}: FAILED ${(e as Error).message}`);
      }
    }
  }));

  await linkPairs();
  if (failures.length) console.log(`\nFailed (${failures.length}): ${failures.join(", ")}. Re-run with --only=<handle>.`);
  console.log("Next: npm run data:check");
}

if (process.argv[1]?.includes("extract-products")) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
