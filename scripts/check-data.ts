/**
 * Stage 3 of the data pipeline: check the knowledge base before the app or the evals use it.
 *
 *   npm run data:check
 *
 * Fails (exit 1) if any product breaks the schema or any slug reference is broken.
 * Otherwise prints a coverage report and a to-do list for human review.
 */
import { readFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { Product } from "../lib/product-schema";

const DIR = path.resolve("data/products");
const STALE_DAYS = 14;

async function main() {
  const files = (await readdir(DIR)).filter((f) => f.endsWith(".json"));
  const products: Product[] = [];
  const errors: string[] = [];

  for (const f of files) {
    const parsed = Product.safeParse(JSON.parse(await readFile(path.join(DIR, f), "utf8")));
    if (!parsed.success) errors.push(`${f}: ${parsed.error.issues.map((i) => i.path.join(".") + " " + i.message).join("; ")}`);
    else if (parsed.data.slug + ".json" !== f) errors.push(`${f}: slug "${parsed.data.slug}" does not match file name`);
    else products.push(parsed.data);
  }

  const slugs = new Set(products.map((p) => p.slug));
  for (const p of products) {
    for (const s of [...p.pairs_well_with, ...p.do_not_mix_with]) {
      if (!slugs.has(s)) errors.push(`${p.slug}: unknown slug "${s}" in pairs`);
    }
  }
  const storesFile = path.resolve("data/stores.json");
  if (existsSync(storesFile)) {
    const stores: { id: string; stock: string[] }[] = JSON.parse(await readFile(storesFile, "utf8"));
    for (const st of stores) for (const s of st.stock) if (!slugs.has(s)) errors.push(`stores.json ${st.id}: unknown slug "${s}"`);
  }

  // ----- coverage report -----
  const singles = products.filter((p) => !p.is_bundle);
  const bySub = new Map<string, number>();
  for (const p of singles) bySub.set(`${p.category}/${p.subcategory}`, (bySub.get(`${p.category}/${p.subcategory}`) ?? 0) + 1);

  const gaps = (label: string, test: (p: Product) => boolean) => {
    const list = singles.filter(test).map((p) => p.slug);
    console.log(`  ${label.padEnd(34)} ${String(list.length).padStart(4)}${list.length && list.length <= 8 ? "  " + list.join(", ") : ""}`);
  };
  const ageDays = (p: Product) => (Date.now() - Date.parse(p.scraped_at)) / 86_400_000;

  console.log(`\nProducts: ${singles.length} (+ ${products.length - singles.length} combos/kits used for pairing only)`);
  console.log(`  hair: ${singles.filter((p) => p.category === "hair").length} · skin: ${singles.filter((p) => p.category === "skin").length}`);
  console.log("\nBy subcategory:");
  for (const [k, n] of [...bySub].sort()) console.log(`  ${k.padEnd(34)} ${String(n).padStart(4)}`);

  console.log("\nGaps:");
  gaps("no description", (p) => !p.description);
  gaps("no how_to_use", (p) => p.how_to_use.length === 0);
  gaps("no key_ingredients", (p) => p.key_ingredients.length === 0);
  gaps("no full_ingredients", (p) => p.full_ingredients.length === 0);
  gaps("no concerns", (p) => p.concerns.length === 0);
  gaps("no price on any variant", (p) => p.variants.every((v) => v.price_inr === null));
  gaps("no pairs_well_with", (p) => p.pairs_well_with.length === 0);
  gaps(`scraped > ${STALE_DAYS} days ago`, (p) => ageDays(p) > STALE_DAYS);

  console.log("\nHuman review:");
  gaps("has needs_review fields", (p) => p.extraction.needs_review.length > 0);
  gaps("not yet reviewed", (p) => !p.extraction.reviewed);

  if (errors.length) {
    console.error(`\n${errors.length} ERROR(S):`);
    for (const e of errors) console.error("  " + e);
    process.exit(1);
  }
  console.log("\nSchema and references OK.");
}

main().catch((e) => { console.error(e); process.exit(1); });
