/**
 * The single schema for every product in data/products/*.json.
 * Used by the extraction script (as the tool schema Claude must fill in)
 * and by the app (to validate the data at load time).
 */
import { z } from "zod";

export const Category = z.enum(["hair", "skin"]);

export const Subcategory = z.enum([
  // hair
  "shampoo",
  "conditioner",
  "hair-serum",
  "hair-oil",
  "hair-mask",
  "scalp-scrub",
  "hair-other",
  // skin
  "face-wash",
  "face-serum",
  "moisturiser",
  "night-cream",
  "sunscreen",
  "face-mask-scrub",
  "toner-mist",
  "under-eye",
  "face-peel",
  "facial-kit",
  "body-lotion",
  "lip-care",
  "skin-other",
]);

export const Origin = z.enum(["korea", "france", "spain", "amazon", "australia", "other"]);

const Text = z.string().min(1);

/** What Claude extracts from the page text. Every field is optional on the page, so null/[] is allowed. */
export const ExtractedProduct = z.object({
  name: Text.describe("Full product name exactly as shown on the page"),
  tagline: z.string().nullable().describe("Short line under the title, verbatim, e.g. 'Clinically Tested To Show New Hair Growth in 28 Days*'"),
  subcategory: Subcategory,
  range: z.string().nullable().describe("Product range or collection name if stated, e.g. 'Red Vine', 'Squalane Glow', 'Korean Rice Water'"),
  origin: Origin.nullable().describe("Only if the page explicitly ties the product or a hero ingredient to a place (Korea/Jeju, France/Bordeaux, Spain, Amazon, Australia). Otherwise null."),
  description: z.string().nullable().describe("The full product description, as plain text, verbatim"),
  benefits: z.array(Text).describe("Each benefit or 'why you'll love it' claim, verbatim"),
  concerns: z.array(Text).describe("Concerns the page says it addresses, lower case, e.g. 'hair fall', 'dandruff', 'acne', 'pigmentation', 'dullness'"),
  suitable_for: z.object({
    skin_types: z.array(Text).describe("e.g. 'oily', 'dry', 'combination', 'sensitive', 'all skin types'"),
    hair_types: z.array(Text).describe("e.g. 'all hair types', 'curly', 'dry & frizzy'"),
    gender: z.enum(["unisex", "women", "men"]).nullable(),
    notes: z.string().nullable().describe("Any other 'suitable for' wording, verbatim"),
  }),
  key_ingredients: z
    .array(
      z.object({
        name: Text,
        percent: z.number().nullable().describe("Only if the page states a percentage"),
        what_it_does: z.string().nullable().describe("The page's own wording"),
      }),
    )
    .describe("The highlighted / hero ingredients"),
  full_ingredients: z
    .array(
      z.object({
        name: Text,
        type: z.string().nullable().describe("e.g. natural / synthetic, if listed"),
        source: z.string().nullable(),
        benefit: z.string().nullable(),
      }),
    )
    .describe("Every row of the full ingredient list or table, in page order"),
  how_to_use: z.array(Text).describe("Each step, verbatim, in order"),
  time_of_day: z.array(z.enum(["morning", "night", "any"])).describe("Only if stated or clearly implied by the steps (e.g. 'leave overnight')"),
  frequency: z.string().nullable().describe("e.g. 'daily', '2-3 times a week', verbatim"),
  results_timeline: z.string().nullable().describe("Results wording exactly as stated, e.g. 'New hair growth in 28 days*'"),
  clinical_claims: z.array(Text).describe("Claims described as clinically or dermatologically tested, verbatim"),
  consumer_study: z
    .array(z.object({ percent: z.number(), statement: Text }))
    .describe("Self-reported consumer survey results, e.g. 92% / 'saw less hair fall'"),
  standards: z.array(Text).describe("Badges such as vegan, cruelty-free, derma-tested, paraben-free, India FDA approved"),
  free_from: z.array(Text).describe("e.g. 'parabens', 'sulphates', 'fragrance', 'minoxidil'"),
  texture_finish: z.string().nullable().describe("e.g. 'non-greasy', 'matte finish', 'gel'"),
  cautions: z.array(Text).describe("Warnings, patch test advice, 'for external use only', advice to see a doctor"),
  faqs: z.array(z.object({ q: Text, a: Text })).describe("Every FAQ on the product page, verbatim"),
  pairs_mentioned: z.array(Text).describe("Product names the page itself suggests using with this one"),
  bundle_contains: z.array(Text).describe("Only for combos and kits: the names of the products inside, as listed. Otherwise []"),
  additional_info: z.object({
    marketer: z.string().nullable(),
    manufacturer: z.string().nullable(),
    shelf_life: z.string().nullable(),
    country_of_origin: z.string().nullable(),
  }),
});
export type ExtractedProduct = z.infer<typeof ExtractedProduct>;

export const Variant = z.object({
  size: Text,
  mrp_inr: z.number().nullable(),
  price_inr: z.number().nullable(),
  available: z.boolean(),
});

/** A complete record in data/products/<slug>.json = Shopify fields + extracted fields + bookkeeping. */
export const Product = ExtractedProduct.extend({
  slug: Text,
  category: Category,
  is_bundle: z.boolean(),
  shopify_type: z.string().nullable(),
  tags: z.array(z.string()),
  variants: z.array(Variant),
  rating: z.object({ average: z.number().nullable(), count: z.number().nullable() }),
  image_urls: z.array(z.string()).describe("Reference only. Not re-hosted in the app."),
  pairs_well_with: z.array(Text).describe("Slugs; resolved from pairs_mentioned + bundles"),
  do_not_mix_with: z.array(Text).describe("Slugs; only from the page or data/pairing-rules.json"),
  translations: z.record(z.string(), z.object({ name_hint: z.string() }).partial()),
  source_url: Text,
  scraped_at: Text,
  extraction: z.object({
    model: Text,
    at: Text,
    needs_review: z.array(z.string()).describe("Fields whose values could not be found verbatim in the page text"),
    reviewed: z.boolean().describe("Set to true by a human after checking against the page"),
  }),
});
export type Product = z.infer<typeof Product>;
