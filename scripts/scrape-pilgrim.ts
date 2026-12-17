/**
 * Stage 1 of the data pipeline: download Pilgrim's full hair care and skin care lines.
 *
 * Runs in GitHub Actions (.github/workflows/build-data.yml), not in a Claude Code session. It is polite by design:
 * it reads robots.txt and skips anything disallowed, waits between requests,
 * identifies itself, and skips files already downloaded unless --force is given.
 *
 * Output (all git-ignored, under data/raw/):
 *   catalog.json             one entry per product: handle, category, Shopify JSON
 *   pages/<handle>.html      the full product page HTML
 *   report.json              counts per collection, skipped URLs, errors
 */
import { mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const BASE = "https://discoverpilgrim.com";
const OUT = path.resolve("data/raw");
const DELAY_MS = Number(process.env.SCRAPE_DELAY_MS ?? 1500);
const USER_AGENT =
  process.env.SCRAPE_USER_AGENT ?? "AskPilgrimConcept/0.1 (non-commercial portfolio project)";
const FORCE = process.argv.includes("--force");

/** Collections to read. The "all" collection of each line comes first; the others catch anything it misses. */
const COLLECTIONS: Record<"hair" | "skin", string[]> = {
  hair: ["hair-care", "shampoos", "hair-conditioner", "hair-serums", "hair-oil", "hair-masks", "scalp-scrub"],
  skin: [
    "face-care", "face-washes", "face-serums", "day-creams", "night-creams", "sunscreen", "face-masks",
    "face-mists-toners", "under-eye-creams", "face-peel", "facial-kit", "body-lotion",
  ],
};
/** Products the site links to directly rather than through a collection. */
const EXTRA_PRODUCTS: Record<string, "hair" | "skin"> = { "vitamin-c-tinted-lip-balm": "skin" };

const BUNDLE_PATTERN = /\b(combo|kit|duo|trio|regime|routine|bundle|pack of \d+|set)\b/i;

type ShopifyVariant = { title: string; price: string; compare_at_price: string | null; available?: boolean };
type ShopifyProduct = {
  id: number; title: string; handle: string; body_html: string | null; product_type: string;
  tags: string[] | string; variants: ShopifyVariant[]; images: { src: string }[];
};
type CatalogEntry = {
  handle: string; category: "hair" | "skin"; collections: string[]; is_bundle: boolean;
  shopify: ShopifyProduct; url: string; scraped_at: string;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---------- robots.txt ----------
let disallow: RegExp[] = [];
async function loadRobots() {
  const res = await fetch(`${BASE}/robots.txt`, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) return;
  const lines = (await res.text()).split("\n").map((l) => l.trim());
  let applies = false;
  for (const line of lines) {
    const [rawKey, ...rest] = line.split(":");
    const key = rawKey?.toLowerCase();
    const value = rest.join(":").trim();
    if (key === "user-agent") applies = value === "*";
    else if (applies && key === "disallow" && value) {
      const anchored = value.endsWith("$");
      const body = (anchored ? value.slice(0, -1) : value)
        .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
        .replace(/\*/g, ".*");
      disallow.push(new RegExp("^" + body + (anchored ? "$" : "")));
    }
  }
}
const allowed = (p: string) => !disallow.some((re) => re.test(p));

// ---------- fetching ----------
const report = { collections: {} as Record<string, number>, skipped: [] as string[], errors: [] as string[] };

async function get(p: string, as: "json" | "text"): Promise<unknown> {
  if (!allowed(p)) {
    report.skipped.push(p);
    return null;
  }
  for (let attempt = 1; attempt <= 3; attempt++) {
    await sleep(DELAY_MS);
    try {
      const res = await fetch(BASE + p, { headers: { "User-Agent": USER_AGENT } });
      if (res.status === 429 || res.status >= 500) {
        await sleep(DELAY_MS * 4 * attempt);
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return as === "json" ? await res.json() : await res.text();
    } catch (e) {
      if (attempt === 3) report.errors.push(`${p}: ${(e as Error).message}`);
    }
  }
  return null;
}

async function readCollection(handle: string): Promise<ShopifyProduct[]> {
  const all: ShopifyProduct[] = [];
  for (let page = 1; page < 20; page++) {
    const data = (await get(`/collections/${handle}/products.json?limit=250&page=${page}`, "json")) as
      | { products: ShopifyProduct[] }
      | null;
    if (!data || data.products.length === 0) break;
    all.push(...data.products);
    if (data.products.length < 250) break;
  }
  report.collections[handle] = all.length;
  console.log(`  ${handle}: ${all.length} products`);
  return all;
}

// ---------- main ----------
async function main() {
  await mkdir(path.join(OUT, "pages"), { recursive: true });
  await loadRobots();
  console.log(`robots.txt: ${disallow.length} disallow rules for *`);

  const catalog = new Map<string, CatalogEntry>();
  const now = new Date().toISOString();

  for (const category of ["hair", "skin"] as const) {
    console.log(`\n${category.toUpperCase()}`);
    for (const collection of COLLECTIONS[category]) {
      for (const p of await readCollection(collection)) {
        const existing = catalog.get(p.handle);
        if (existing) {
          if (!existing.collections.includes(collection)) existing.collections.push(collection);
          continue;
        }
        catalog.set(p.handle, {
          handle: p.handle, category, collections: [collection], is_bundle: BUNDLE_PATTERN.test(p.title),
          shopify: p, url: `${BASE}/products/${p.handle}`, scraped_at: now,
        });
      }
    }
  }

  for (const [handle, category] of Object.entries(EXTRA_PRODUCTS)) {
    if (catalog.has(handle)) continue;
    const data = (await get(`/products/${handle}.json`, "json")) as { product: ShopifyProduct } | null;
    if (data) {
      catalog.set(handle, {
        handle, category, collections: [], is_bundle: false, shopify: data.product,
        url: `${BASE}/products/${handle}`, scraped_at: now,
      });
    }
  }

  // Facial kits are real products, not bundles.
  for (const entry of catalog.values()) {
    if (entry.collections.includes("facial-kit")) entry.is_bundle = false;
  }

  console.log(`\nDownloading ${catalog.size} product pages…`);
  let i = 0;
  for (const entry of catalog.values()) {
    i++;
    const file = path.join(OUT, "pages", `${entry.handle}.html`);
    if (!FORCE && existsSync(file)) continue;
    const html = (await get(`/products/${entry.handle}`, "text")) as string | null;
    if (html) await writeFile(file, html);
    if (i % 10 === 0) console.log(`  ${i}/${catalog.size}`);
  }

  const list = [...catalog.values()].sort((a, b) => a.handle.localeCompare(b.handle));
  await writeFile(path.join(OUT, "catalog.json"), JSON.stringify(list, null, 2));
  await writeFile(path.join(OUT, "report.json"), JSON.stringify({ at: now, total: list.length,
    products: list.filter((p) => !p.is_bundle).length, bundles: list.filter((p) => p.is_bundle).length, ...report }, null, 2));

  console.log(`\nDone: ${list.length} entries (${list.filter((p) => p.is_bundle).length} flagged as bundles).`);
  console.log(`Skipped by robots.txt: ${report.skipped.length} · Errors: ${report.errors.length}`);
  console.log("Next: check data/raw/report.json, then run npm run extract");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
