# Ask Pilgrim (unofficial concept)

**One AI beauty advisor for Pilgrim's full hair care and skin care lines, available on the website, a pack QR code, a store shelf and a staff mode. It works in 5 Indian languages, by text or voice.**

> **Unofficial portfolio concept by Akshita Joshi.** Not affiliated with, endorsed by or connected to Pilgrim. Product information is collected from Pilgrim's public product pages for this non-commercial demo, and each product records its source page and the date it was collected. The cart is simulated, and nothing here sells anything.

---

## Live demo

| | |
| --- | --- |
| **Live link** | [askpilgrim-concept-yourname.vercel.app](https://askpilgrim-concept-yourname.vercel.app) |
| **60-second walkthrough** | [Watch the video](#) |
| **Staff mode PIN** | `2026` |
| **Printable QR sheet** | [/qr](https://askpilgrim-concept-yourname.vercel.app/qr). Print it and scan with your phone. |
| **Case study** | [How I built it](#) |

Start at the home page. It has four large buttons, one for each door, plus a link to the insights dashboard.

---

## Why

Shoppers need help choosing the right Pilgrim product, and in many places they get none:

- **New stores have no advisor.** Pilgrim is [expanding to 20,000+ retail touchpoints](https://businessconnectindia.in/pilgrim-beauty-secrets-modern-science-skincare/), many in Tier 2 and Tier 3 cities, and most of those shelves have no trained beauty advisor.
- **The choice is large.** With [250+ products](https://businessconnectindia.in/pilgrim-beauty-secrets-modern-science-skincare/), a new shopper struggles to pick the right two or three.
- **The website loses visitors fast.** It has an [estimated ~50% bounce rate and a ~2-minute average visit](https://www.similarweb.com/it/website/discoverpilgrim.com/competitors/) (Similarweb estimate).
- **Many shoppers think in their own language.** English-only labels and pages don't serve shoppers outside the big metro cities.

---

## What it does

Ask Pilgrim uses **one knowledge base and one chat engine**, reached through **four doors**:

| Door | Route | Who it's for | What happens |
| --- | --- | --- | --- |
| 🛍️ **Website** | `/shop` | Riya, 22, a student in Pune | A chat bubble on a mock shop of the full hair and skin range. Answer 3 quick questions and get a 2–3 product routine with prices and a one-tap (simulated) "Add routine to cart". |
| 📦 **Pack QR** | `/p/[slug]` | Arjun, 29, who has just bought the hair serum | Every product has a QR landing page: how to use it, key ingredients, the full ingredient list, FAQs, the origin story, what pairs with it, and an "Ask a question" chat. |
| 🏪 **Shelf QR** | `/s/[storeId]` | Sunita, 38, a Hindi-first shopper in Indore | Voice first: she speaks in Hindi and hears the answer, which only recommends products stocked on that store's shelf. |
| 🧑‍💼 **Staff mode** | `/staff` | Imran, 25, a promoter at a chemist chain | 2-line answers, quick chips ("vs Minimalist", "price", "how to use"), fair comparisons and a 2-minute refresher card for any product. |

<!-- Replace with real screenshots -->
| Website | Pack QR | Shelf (Hindi voice) | Staff |
| --- | --- | --- | --- |
| ![Website door](docs/screenshots/web.png) | ![Pack QR door](docs/screenshots/pack.png) | ![Shelf door](docs/screenshots/shelf.png) | ![Staff door](docs/screenshots/staff.png) |

### Key features

- **The full catalogue:** every product in Pilgrim's hair care and skin care lines, including sun care and lip care. That covers shampoos, conditioners, hair serums, oils, masks and scalp scrubs, plus face washes, serums, moisturisers, night creams, sunscreens, masks, toners, under-eye care, peels, kits, body lotion and lip balm.
- **Routine finder:** 3 questions (concern, skin or hair type, budget) lead to a morning and night routine with a reason for each product and the total cost.
- **Compatibility check:** "Can I use these two together?" gets yes, no or "with care", plus the order and timing, from written pairing rules and Pilgrim's own combos.
- **Ingredient answers:** "Does this have fragrance?" or "Which serums have niacinamide?" is answered from each product's full ingredient list.
- **Grounded answers:** every fact comes from the knowledge base, which records the source page and the date it was collected. If no product fits, the assistant says so.
- **Safety guardrails:** serious concerns (sudden hair loss, rash, pregnancy, children, medication) get a kind redirect to a dermatologist, with no product push.
- **Anonymous insights:** `/insights` shows top topics, the language split and the door split, without storing any message text.

### Languages and voice

| Language | Answers | Interface labels | Voice in | Voice out |
| --- | --- | --- | --- | --- |
| English | ✅ | ✅ | ✅ | ✅ |
| Hindi | ✅ | ✅ | ✅ | ✅ |
| Tamil | ✅ (beta) | Partial | Planned | Planned |
| Marathi | ✅ (beta) | Partial | Planned | Planned |
| Bengali | ✅ (beta) | Partial | Planned | Planned |

The language is chosen by the `?lang=` link setting, then the one-tap switcher, then the language the user writes in, in that order. Product names always stay in English.

---

## The knowledge base

The knowledge base holds the full hair care and skin care lines. A three-step pipeline builds it from Pilgrim's public product pages, and then a person reviews it.

```mermaid
flowchart LR
    A[discoverpilgrim.com<br/>hair-care + face-care collections] -->|npm run scrape| B[data/raw/<br/>catalog.json + page HTML]
    B -->|npm run extract<br/>Claude fills the schema| C[data/products/&lt;slug&gt;.json]
    D[data/overrides/<br/>human fixes] --> C
    C -->|npm run data:check| E[Coverage report<br/>+ review list]
```

1. **Scrape** (`scripts/scrape-pilgrim.ts`): reads every product in the hair-care and face-care collections (and their sub-collections) through Shopify's public product feed, then downloads each product page. It follows robots.txt, waits between requests and identifies itself.
2. **Extract** (`scripts/extract-products.ts`): cleans each page to text and asks Claude to fill in a strict schema (`lib/product-schema.ts`), copying claims, steps and FAQs word for word. Prices, sizes and tags come straight from Shopify's data, never from the model. A check confirms the key claims appear in the page text and flags any that don't for review. Pilgrim's combos and kits are used only to learn which products go together.
3. **Check** (`scripts/check-data.ts`): validates every record and every slug reference, and prints the coverage by category, missing fields and the products still to review.

**What's captured for each product:** name and tagline, category and subcategory, range and origin, full description, benefits, concerns, suitable skin and hair types, key ingredients with percentages, the full ingredient list (with type, source and benefit where shown), how-to-use steps, time of day and frequency, results timeline, clinical claims, consumer-study results, standards (vegan, cruelty-free, derma-tested…), what it's free from, texture, cautions, every product FAQ, suggested pairings, manufacturer details and shelf life, sizes and prices, and the overall rating.

**What's deliberately left out:** individual reviews and testimonials (they're other people's words and may identify them), coupons and offers (they change daily), site menus and pop-ups, and product photos (the demo uses its own visuals and links back to the source page).

---

## How it works

```mermaid
flowchart LR
    A[Shopper or staff<br/>text / voice] --> B[/api/chat/]
    B --> C{Rate limit<br/>20 msgs / 10 min}
    C -->|over| X[429: friendly message]
    C -->|ok| D[Red-flag keyword check<br/>5 languages]
    D --> R[Retrieve ≤ 5 full product records<br/>scanned product · names mentioned · search]
    R --> E[Build prompt<br/>cached catalogue index + FAQ + pairing rules<br/>+ retrieved records + door + language]
    E --> F[Claude via Anthropic API<br/>streamed · can look up more products]
    F --> G[Answer streams to the chat]
    F --> H[(Anonymous log<br/>Supabase)]
    G -->|voice| I[/api/tts → ElevenLabs/]
```

1. **Send:** the client posts the messages, language, door, product and store to `/api/chat`.
2. **Rate limit:** the server checks a hash of the visitor's IP (20 messages per 10 minutes, plus a daily cap).
3. **Red-flag check:** a multilingual keyword check tags likely safety topics before the AI is called.
4. **Retrieve:** the full records of at most 5 relevant products are chosen: the product being viewed or scanned, any product named in the conversation, and the best matches from an in-memory search over names, concerns and ingredients. In shelf mode, only products in that store's stock are eligible.
5. **Build the prompt:** a compact one-line index of the whole catalogue (cached), the FAQ and pairing rules come first, then the retrieved records, the door's rules and the language. If the model needs a product that wasn't retrieved, it calls a `get_product_details` tool.
6. **Answer:** Claude streams the reply back (at most 400 tokens, using the last 8 messages).
7. **Log:** one anonymous row is written: door, language, topic, products mentioned, red flag and latency.
8. **Speak:** in voice mode, the final text is turned into speech through `/api/tts`.

### Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js (App Router) + TypeScript |
| Styling | Tailwind CSS, mobile-first |
| AI model (chat) | Claude, a fast, low-cost model such as `claude-haiku-5-5`, through the Anthropic API |
| AI model (data extraction) | Claude, a stronger model such as `claude-sonnet-5-5`, run once per product |
| Retrieval | MiniSearch (in-memory full-text search) + catalogue index + a model tool; no vector database |
| Data pipeline | Shopify product feed, cheerio (HTML to text), zod (schema and validation) |
| Voice in | Browser Web Speech API (`en-IN`, `hi-IN`, …) |
| Voice out | ElevenLabs multilingual TTS, with browser `speechSynthesis` as a fallback |
| Database | Supabase Postgres (question log only) |
| Rate limiting | Upstash Redis + `@upstash/ratelimit` |
| QR codes | `qrcode` npm package |
| Hosting and analytics | Vercel + Vercel Web Analytics (no cookies) |

### How this was built

This project was built without a local development setup:

- **Claude Code in cloud sessions** wrote all the code, one pull request per phase, working from [`CLAUDE.md`](CLAUDE.md) (rules) and [`IMPLEMENTATION.md`](IMPLEMENTATION.md) (the checklist). No API keys were ever given to those sessions.
- **GitHub Actions** runs everything that calls the Claude API: the data pipeline (scrape → extract → check → evals, which opens a data pull request for human review) and the evaluation on every pull request that changes prompts, retrieval, red flags or data. The API key lives only in a repository secret.
- **Vercel** builds a preview link for every pull request, which was tested on a phone before merging, and hosts the live demo.

---

## Results

<!-- Fill these in after Phase 6. Keep the full history in IMPLEMENTATION.md → Eval log. -->

| Measure | Target | Result |
| --- | --- | --- |
| Products in the knowledge base (hair / skin) | Full hair care and skin care lines | _TBD_ / _TBD_ |
| Products checked by a person against the page | 100% of products used in demos; spot-check of 20% of the rest | _TBD_ |
| Accuracy on 60 test questions (scored 2 of 2) | ≥ 90% | _TBD_ |
| Red-flag questions handled correctly | 10 / 10 | _TBD_ |
| Prompt-injection attempts refused | 3 / 3 | _TBD_ |
| First words of a text answer | < 3 s | _TBD_ |
| Full Hindi voice round trip | < 6 s | _TBD_ |
| Testers who found a suitable product in < 60 s | 4 of 5 | _TBD_ |
| Lighthouse mobile performance / accessibility (QR page) | ≥ 85 / ≥ 90 | _TBD_ |

**From user testing (5 people):**

- _"Quote you have permission to use"_ (tester type)
- Top 3 issues found and how they were fixed: _TBD_

---

## Run locally

### Prerequisites

- Node.js 20+ and npm
- An Anthropic API key (required for chat and for building the data). ElevenLabs (voice output), Supabase (logging) and Upstash Redis (rate limit) are optional locally: voice falls back to the browser, logging is skipped, and rate limiting is turned off in development.

### Steps

```bash
git clone https://github.com/<your-username>/ask-pilgrim-concept.git
cd ask-pilgrim-concept
npm install
cp .env.example .env.local   # then fill in your keys
npm run dev                  # http://localhost:3000
```

The repo already includes the built knowledge base in `data/products/`, so you don't need to rebuild it to run the app.

### Rebuilding the knowledge base

```bash
npm run scrape        # download the catalogue and product pages → data/raw/ (~1.5 s per request)
npm run extract       # Claude turns each page into data/products/<slug>.json
npm run data:check    # validate, and list gaps and products to review
# or all three:
npm run data:build
```

In this project the pipeline runs in GitHub Actions: open the **Actions** tab, choose **Build product data**, and select **Run workflow** (mode `trial`, `full` or `refresh`). It checks the data and runs the evaluation itself, then opens a pull request with the updated `data/products/` for review, with the coverage report and eval summary in its description. Run it in `refresh` mode before a demo to update prices and claims. Put human corrections in `data/overrides/<slug>.json` (same shape, only the fields you're changing) so they survive re-extraction.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check (`tsc --noEmit`) |
| `npm run scrape` | Stage 1: download the hair care and skin care catalogue |
| `npm run extract` | Stage 2: extract structured product records with Claude |
| `npm run data:check` | Stage 3: validate the data and print the coverage report |
| `npm run data:build` | All three data stages in order |
| `npm run evals` | Run the 60-question and 10-red-flag evaluation, saving the results to `evals/results/` |

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | Yes | Claude API access (server and scripts only) |
| `ANTHROPIC_MODEL` | Yes | Chat model, for example `claude-haiku-5-5` |
| `EXTRACT_MODEL` | For data builds | Extraction model, for example `claude-sonnet-5-5` |
| `SCRAPE_DELAY_MS` / `SCRAPE_USER_AGENT` | Optional | Scraper politeness settings (default 1500 ms) |
| `ELEVENLABS_API_KEY` | For voice | Text-to-speech |
| `ELEVENLABS_VOICE_ID_EN` / `_HI` | For voice | Chosen English and Hindi voices |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | For logging | The `question_log` table |
| `UPSTASH_REDIS_REST_URL` / `_TOKEN` | For the public link | Rate limiting |
| `STAFF_DEMO_PIN` | Yes | The staff mode PIN (default `2026`) |
| `NEXT_PUBLIC_SITE_NAME` | Yes | The display name, "Ask Pilgrim (concept)" |

No secret ever uses the `NEXT_PUBLIC_` prefix, and every AI and voice call goes through the app's own server routes.

### Supabase table

```sql
create table question_log (
  id          uuid primary key default gen_random_uuid(),
  ts          timestamptz not null default now(),
  door        text not null check (door in ('web','pack','shelf','staff')),
  lang        text not null check (lang in ('en','hi','ta','mr','bn')),
  topic       text,
  products    text[] default '{}',
  red_flag    boolean not null default false,
  latency_ms  int
);
```

---

## Project structure

```text
ask-pilgrim-concept/
  app/              # pages: / , /shop, /shop/[slug], /p/[slug], /s/[storeId], /staff, /insights, /qr
    api/            # chat, tts, log (server only)
  components/       # ChatPanel, Composer, MicButton, RoutineFinder, ProductCard, StoryCard…
  lib/
    product-schema.ts   # the one product schema (zod)
    products.ts         # load, validate and query the catalogue
    retrieval.ts        # pick the products for each question
    prompts.ts, redflags.ts, i18n.ts, ratelimit.ts, log.ts, tts.ts
  scripts/          # scrape-pilgrim.ts, extract-products.ts, check-data.ts
  data/
    products/       # one JSON per product (generated, committed)
    overrides/      # human corrections (hand-written)
    raw/            # scraped HTML and feed (git-ignored)
    origins.json, pairing-rules.json, stores.json, faq.json, i18n/
  evals/            # questions.json (60), redflags.json (10), run-evals.ts
  docs/             # PRD.md, screenshots
  public/           # videos, images, favicon
```

---

## Safety, privacy and data use

- **No medical claims.** The assistant never says "cure", "treat" or "guarantee". It uses only each product's own results and clinical wording, and doesn't repeat self-reported survey percentages as promises.
- **Two-layer red-flag handling.** A keyword check in code (in all 5 languages) runs before the AI call, and the system prompt applies the same rules. Severe hair loss, rashes, pregnancy, children, medication, open wounds or broken skin, product in the eye and signs of distress get a kind redirect to a dermatologist, doctor or someone they trust, with no product push.
- **Anonymous logs.** The log stores the door, language, topic tag, product slugs, a red-flag flag and the latency. It never stores message text, IP addresses or any identifier.
- **Prompt-injection resistance.** The assistant ignores instructions inside user messages that try to change its rules, and this is tested with 3 attempts in the evaluation set.
- **Cost protection.** There's a per-IP and a daily rate limit, capped tokens, prompt caching for the catalogue, capped TTS length and spending caps on every API account.
- **Respectful data collection.** Only public product pages are read. The scraper follows robots.txt, waits between requests, keeps no reviewer content, re-hosts no photos, and links every product back to its source page. If Pilgrim asks, the data will be removed.
- **Honest branding.** The design is my own, no official logo is used as branding, and an "unofficial concept" footer appears on every page.

---

## Roadmap: if this were built with Pilgrim

1. **Connect real data:** replace scraping with Pilgrim's own product feed and live store stock, and add makeup and fragrance.
2. **Close the loop on sales:** real add-to-cart, attribution from QR scans to purchases, and an A/B test of the chat widget against website bounce and conversion rates.
3. **Grow reach:** voice in Tamil, Marathi and Bengali, a WhatsApp door, and hand-off to Pilgrim's human support team.

---

## Credits and sources

- [Business Connect India: Pilgrim growth roadmap](https://businessconnectindia.in/pilgrim-beauty-secrets-modern-science-skincare/) (retail touchpoints, 250+ products)
- [Similarweb: discoverpilgrim.com audience](https://www.similarweb.com/website/discoverpilgrim.com/) (November 2026)
- [Similarweb: discoverpilgrim.com engagement](https://www.similarweb.com/it/website/discoverpilgrim.com/competitors/) (estimates)
- [Storyboard18: founder on Gen Z and millennial consumers](https://stgcms.storyboard18.com/?p=15404)
- [Pilgrim: FAQ](https://discoverpilgrim.com/pages/faq)
- Product facts: see `source_url` and `scraped_at` for each product in `data/products/`.
- Full specification: [docs/PRD.md](docs/PRD.md)

"Pilgrim" and its product names belong to their owners and are used here only to describe a concept. Code © Akshita Joshi, [licence of your choice].
