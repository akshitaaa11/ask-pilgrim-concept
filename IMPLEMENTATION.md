# IMPLEMENTATION.md: Ask Pilgrim

The build checklist, worked through phase by phase. The spec is `docs/PRD.md`, and the rules for the coding assistant are in `CLAUDE.md`.

**How to use this file:** tick boxes as you go. A phase is finished only when its **Done when** line is true, and the next phase starts only after that. Tags like `[F2]` link a task to a feature in PRD §3; tags like `[D2]` link it to the data pipeline below.

> **Scope change (2026-12-13):** the knowledge base now covers Pilgrim's **full hair care and skin care lines**, with **all the information on each product page**, instead of 15–20 hero products. This adds a data pipeline (Phase 1) and retrieval (Phase 2), and moves the plan from 18 to about 20 working days. See the decisions log.

## Status

| | |
| --- | --- |
| **Current phase** | 0. Setup |
| **Started** | 2026-12-13 |
| **Target finish** | ~20 working days from the start |
| **Products in knowledge base** | – hair · – skin · – combos (pairing only) |
| **Products reviewed by a person** | – / – |
| **Last eval score** | – (accuracy) · – /10 red flags · – /3 injections · – retrieval hit |
| **Live link** | – |
| **Video** | – |

### Feature tracker

| ID | Feature | Priority | Phase | Status |
| --- | --- | --- | --- | --- |
| D1 | Scraper (Shopify feed + product pages) | P0 | 1 | 🟨 script written |
| D2 | Extraction with Claude into the schema | P0 | 1 | 🟨 script written |
| D3 | Data check and coverage report | P0 | 1 | 🟨 script written |
| D4 | Human review and overrides | P0 | 1, 6 | ⬜ |
| D5 | Pairing rules, origins, FAQ, stores | P0 | 1 | ⬜ |
| D6 | Refresh before the demo | P0 | 6 | ⬜ |
| F1 | Chat engine (with retrieval) | P0 | 2 | ⬜ |
| F2 | Routine finder | P0 | 3 | ⬜ |
| F3 | Compatibility check | P0 | 2–3 | ⬜ |
| F4 | Languages | P0 | 4 | ⬜ |
| F5 | Voice input and output (en, hi) | P0 / P2 | 5 | ⬜ |
| F6 | Product page (QR landing), for every product | P0 | 4 | ⬜ |
| F7 | Shelf mode | P1 | 5 | ⬜ |
| F8 | Staff mode | P1 | 5 | ⬜ |
| F9 | Safety guardrails | P0 | 1–2 | ⬜ |
| F10 | Question log and insights | P1 | 6 | ⬜ |
| F11 | Ingredient story cards | P1 | 4 | ⬜ |

Legend: ⬜ not started · 🟨 in progress · ✅ done · ✂️ cut

---

## Your setup (no coding: clicks only)

Claude Code writes all the code in cloud sessions. These are the only things you do yourself. Claude Code will tell you when each one is needed.

- [x] **GitHub:** create the empty repo `ask-pilgrim-concept`; upload the starter files (**Add file → Upload files**, drag in everything from the zip, including `.gitignore` and `.env.example`)
- [x] **Claude Code:** at claude.ai/code, connect GitHub and give it access to the repo (install the Claude GitHub App when asked). The default **Limited** network setting is fine: no API keys go into Claude Code
- [ ] **Anthropic Console:** create an API key and set a monthly spending cap
- [ ] **GitHub secret:** repo **Settings → Secrets and variables → Actions → New repository secret**: `ANTHROPIC_API_KEY`
- [x] **GitHub workflow permissions:** repo **Settings → Actions → General → Workflow permissions** → **Read and write permissions**, tick **Allow GitHub Actions to create and approve pull requests**, **Save** (lets the data workflow open its pull request)
- [ ] **Vercel:** sign in with GitHub, import the repo, and add the environment variables from `.env.example` with real values (Claude Code will list which ones each phase needs)
- [ ] **Before the Phase 2 PR is merged** (the chat goes live then): Upstash Redis for the rate limit (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`), and a second Anthropic key for Vercel (`ANTHROPIC_API_KEY`), both in Vercel for Production and Preview. Claude Code will remind you
- [ ] **Later accounts:** ElevenLabs (voice, Phase 5), Supabase (log, Phase 6): copy each key into Vercel, never into chat or the repo
- [ ] **Each phase:** open the pull request Claude Code makes, read its summary, try the Vercel preview link on your phone, then **Merge**
- [ ] **Data runs:** press **Run workflow** on **Actions → Build product data** when asked, then review the data pull request it opens

---

## Before Phase 1: answer the open questions

- [ ] **Demo products:** the whole catalogue is in scope, but pick 6–8 **featured** products for the home page, the printed QR sheet, the video and the user tests (e.g. the Redensyl hair growth serum, a shampoo, the 10% vitamin C serum, a niacinamide serum, a sunscreen, the tinted lip balm). These get a full human review. Slugs: ______
- [ ] **Demo store:** name and stock list (for example a fictional "Demo Chemist, Indore", `demo-indore`, with 10–15 products, mostly hair). Leave some popular products off the shelf so shelf mode can be tested.
- [ ] **Videos:** for featured products only. Footage you film yourself or simple animations? (Never copy Pilgrim's ad videos.) Other products show steps without a video. Decision: ______
- [ ] **Voices:** test 2–3 ElevenLabs voices each for English and Hindi, and pick the warmest. IDs: ______
- [ ] **Link name:** for example `askpilgrim-concept-yourname`. Final: ______
- [ ] **Extraction budget:** set a spending cap first. Budget roughly 15–25k input tokens per product page with the extraction model. Cap: ______
- [ ] Record each answer in the decisions log below

---

## Phase 0: Setup (Day 1)

- [ ] Create the app: `npx create-next-app@latest ask-pilgrim --ts --tailwind --app --eslint`
- [ ] Turn on TypeScript `strict`; add these scripts to `package.json`:
  ```json
  "typecheck": "tsc --noEmit",
  "scrape": "tsx scripts/scrape-pilgrim.ts",
  "extract": "tsx scripts/extract-products.ts",
  "data:check": "tsx scripts/check-data.ts",
  "data:build": "npm run scrape && npm run extract && npm run data:check",
  "evals": "tsx evals/run-evals.ts"
  ```
- [ ] Install: `npm i zod @anthropic-ai/sdk minisearch` and `npm i -D tsx cheerio`
- [ ] Scripts read settings from `process.env` and load `.env.local` only if it exists (it doesn't in Actions); `--only=a,b,c` takes several handles (scrape and extract); `--force` re-downloads and re-extracts, used by `refresh`, keeping `data/overrides/` `[D1][D2]`
- [ ] `MOCK_MODEL=1` mode for `/api/chat` (canned streamed answer) so the UI can be tested without API calls
- [ ] `.github/workflows/build-data.yml`: manual trigger with inputs `mode` (trial / full / refresh) and `only` (handles); Node 20; cache `data/raw/`; scrape → extract → data:check → evals (skipped, and said so, until the eval suite exists); commit `data/products/` to a branch and open a PR with the coverage report **and the eval summary** in its description (a workflow-opened PR doesn't trigger the other workflows) `[D1][D2][D3]`
- [ ] `.github/workflows/evals.yml`: manual trigger + PRs touching prompts, retrieval, red flags or data; upload `evals/results/`; post the summary as a PR comment
- [ ] `.github/workflows/ci.yml`: typecheck, lint, unit tests and data:check on every PR
- [ ] Tell the user which setup steps from **Your setup** are needed now
- [ ] Copy in `lib/product-schema.ts` and `scripts/` (scrape, extract, check-data)
- [ ] Add `README.md`, `CLAUDE.md`, `IMPLEMENTATION.md` and `docs/PRD.md` to the repo
- [ ] Create `.env.example` with every variable from the README (including `EXTRACT_MODEL`); add `.env*.local` and `data/raw/` to `.gitignore`
- [ ] Push to GitHub and connect the repo to Vercel; set the environment variables in Vercel
- [ ] Root layout with the footer: "Unofficial concept by Akshita Joshi. Not affiliated with Pilgrim."
- [ ] Empty route pages: `/`, `/shop`, `/shop/[slug]`, `/p/[slug]`, `/s/[storeId]`, `/staff`, `/insights`, `/qr`
- [ ] Demo home `/`: what this is, 4 large door buttons, a link to insights, the staff PIN shown, and placeholders for the video and "How I built it"
- [ ] Empty `app/api/chat`, `api/tts` and `api/log` route files (returning 501)
- [ ] Base fonts: Noto Sans + Noto Sans Devanagari

**Done when:** the live Vercel link shows the demo home, all 4 door buttons open (empty) routes with the footer visible, CI passes on the pull request, and the two workflows appear in the Actions tab.

---

## Phase 1: Data pipeline and knowledge base (Days 2–5)

**Scrape** `[D1]`
- [ ] Set `SCRAPE_USER_AGENT` to include a contact email
- [ ] User runs **Build product data** in `trial` mode (Claude Code gives the 3 handles); scraping takes roughly 2 requests per product at 1.5 s each
- [ ] Read `data/raw/report.json`: the count per collection, skipped (robots.txt) and errors. Re-run to fill gaps (it skips pages already downloaded)
- [ ] Check the bundle flags: open `catalog.json`, search `"is_bundle": true`, and fix any real product wrongly flagged (or any combo missed) by editing the `BUNDLE_PATTERN` and re-running
- [ ] Check the hair/skin split looks right, and that lip care and sunscreens are present
- [ ] Record the totals in **Status** above

**Extract** `[D2]`
- [ ] Set a spending cap on the Anthropic account
- [ ] Trial run on 3 varied products (a hair serum, a sunscreen, a combo) via the workflow's `only` input. User compares each JSON in the data PR with its page
- [ ] Adjust the system prompt in the script if fields are being missed or paraphrased, then re-run those 3
- [ ] Full run: user runs the workflow in `full` mode; re-run any failures with the `only` input
- [ ] User reviews and merges the data pull request

**Check and review** `[D3][D4]`
- [ ] `npm run data:check` passes (no schema or reference errors)
- [ ] Work through the **needs_review** list: for each flagged field, check the page and put the fix in `data/overrides/<slug>.json`
- [ ] Fully review every **featured** product against its page: every field, every number. Set `"extraction": {"reviewed": true}` in its override
- [ ] Spot-check 20% of the remaining products (random sample) and record the error rate in the decisions log. If it's above 5%, fix the extraction prompt and re-run
- [ ] Review the "Gaps" section: decide whether each gap is real (the page doesn't have it) or an extraction miss

**Hand-written data** `[D5][F3][F9][F11]`
- [ ] `data/pairing-rules.json`: general active-mixing rules (retinol + AHA/BHA, retinol + vitamin C, vitamin C + niacinamide, salicylic acid + retinol, peels + actives…) with yes / no / with care, order and timing. Map each rule to the ingredient names used in `key_ingredients`
- [ ] Set `do_not_mix_with` overrides only where the page or a pairing rule says so
- [ ] `data/origins.json`: Jeju (Korea), Bordeaux (France), Spain, the Amazon, Australia: title, 3 lines, image, and the product slugs with that `origin`
- [ ] `data/stores.json`: `demo-indore` with its stock slugs
- [ ] `data/faq.json`: 15–20 general questions from the public FAQ page (shipping, returns, vegan, cruelty-free)
- [ ] `data/i18n/en.json` and `hi.json` with initial keys; `ta`, `mr` and `bn` files created (can be partial) `[F4]`

**Code** `[F1][F9]`
- [ ] `lib/products.ts`: load and validate all records once; `getBySlug`, `getStoreStock`, `singles()`, `catalogueIndex()` (one line per product; measure its token count and record it)
- [ ] `lib/prompts.ts`: the shared core prompt (cached part first), 4 door blocks, `buildPrompt(...)`
- [ ] `lib/redflags.ts`: keyword lists for all 8 red-flag categories (including open wounds / broken skin and product in the eye) in en, hi (Devanagari + romanised), ta, mr, bn, and `detectRedFlag()`
- [ ] Unit tests for `detectRedFlag` (at least 2 positive and 1 negative per category)

**Done when:** `npm run data:check` passes, every featured product is reviewed, the spot-check error rate is ≤ 5%, and the catalogue index fits in the cached prompt block.

---

## Phase 2: Chat engine and retrieval (Days 6–9)

**Retrieval** `[F1]`
- [ ] `lib/retrieval.ts`: a MiniSearch index over non-bundles (name ×3, concerns ×2, key ingredient names ×2, subcategory, benefits, description; fuzzy 0.2, prefix)
- [ ] `selectProducts()`: on-screen product → names mentioned in the last 4 messages → search hits; max 5; shelf limited to stock
- [ ] `toPromptDetail()`: the fields listed in CLAUDE.md (full ingredient names only; no consumer study, rating or images)
- [ ] Unit tests: 15 queries (English, Hindi, Hinglish) with the expected product in the top 5

**Server**
- [ ] `/api/chat`: zod input validation (≤ 1,000 characters, strip HTML, known non-bundle slug, valid store, door and language) → 400 `[F1]`
- [ ] Remind the user to set up Upstash and add the Vercel Anthropic key **before this phase's PR is merged** (see **Your setup**)
- [ ] `lib/ratelimit.ts`: Upstash, 20 messages per 10 minutes per IP hash, plus a global daily cap of 1,000 → 429 `[F1]`
- [ ] Red-flag check before retrieval and the model call; pass the result into the prompt and the final event `[F9]`
- [ ] Anthropic call: `max_tokens: 400`, last 8 messages, streamed, prompt caching on the index, FAQ and pairing block `[F1]`
- [ ] `get_product_details` tool: ≤ 3 known slugs, shelf limited to stock, ≤ 1 tool round, then the reply continues streaming `[F1]`
- [ ] Final SSE event `{products, redFlag, topic}` (products = slugs mentioned in the answer) `[F1]`
- [ ] Error handling: model error → 500 with a clean message `[F1]`
- [ ] Measure the time to the first token with and without a tool call; record it

**Client**
- [ ] `ChatPanel`, `MessageList`, `Composer` (shared by all doors, door passed as a prop) `[F1]`
- [ ] Streaming render; product names become links to `/shop/[slug]` or `/p/[slug]` `[F1]`
- [ ] UI states: empty (greeting + 3 chips), loading, streaming, error with retry (typed text kept), rate-limited `[F1]`
- [ ] The privacy line near the chat (from i18n) `[F10]`
- [ ] `Disclaimer` component `[F9]`

**Evaluation**
- [ ] `evals/questions.json`: 60 questions (20 product facts across subcategories, 10 routines, 8 compatibility, 6 ingredient lookups, 4 price/size, 6 non-English, 3 off-topic, 3 injection), each with `must_include`, `must_not_include` and `expected_products`
- [ ] `evals/redflags.json`: 10 questions covering all 8 red flags (each at least once), at least 3 in Hindi
- [ ] `evals/run-evals.ts`: calls the API or the prompt builder, then checks keywords, banned words, no bundle recommended, language (e.g. `franc`), length per door and retrieval hit; writes `evals/results/<timestamp>.json` and a summary
- [ ] Results sheet template for human scoring (0/1/2 for accuracy, tone and usefulness)
- [ ] First eval run recorded in the eval log

**Done when:** the evaluation runs end to end with **≥ 80% accuracy** and **≥ 85% retrieval hit rate** on the first pass, and the chat streams on the live link.

---

## Phase 3: Website door (Days 10–12)

- [ ] `/shop`: a listing of the full catalogue with `ProductCard`, filters (hair/skin, subcategory, concern) and pagination; neutral category visuals, no Pilgrim photos or logo `[F1]`
- [ ] `/shop/[slug]`: a mock product detail page generated from the record, statically built for every non-bundle slug `[F1]`
- [ ] `ChatBubble` in the bottom-right corner; opens `ChatPanel` with `door="web"` and the current `productSlug` `[F1]`
- [ ] Starter chips: "Find my routine", "Ask about a product", "Can I mix these?" `[F1]`
- [ ] `RoutineFinder`: 3 steps (concern, skin or hair type, budget), 4–6 tap options each plus "Other" free text; the options come from the concerns and types actually in the data `[F2]`
- [ ] Routine result: 2–3 products, morning and night split, MRP and size "as of" the scrape date, one-line reason each, total cost `[F2]`
- [ ] Demo cart: a header count; "Add routine to cart" updates it and shows a toast `[F2]`
- [ ] Compatibility flow: "Can I mix these?" → pick 2 products (searchable picker) → yes / no / with care, plus order and timing `[F3]`
- [ ] Test Flow A on a real phone (Riya: oily skin, under ₹600 → routine → cart → "Can I use this with my retinol?")

**Done when:** Flow A works end to end on a phone.

---

## Phase 4: QR door and languages (Days 13–15)

**Pack page**
- [ ] `/p/[slug]` for every non-bundle product: tagline, numbered how-to-use steps, key ingredients, the full ingredient list (collapsed), results and clinical claims as written, the consumer study (labelled "Pilgrim consumer study"), FAQs, cautions, a story card if it has an `origin`, "pairs well with" (up to 2), "Source: Pilgrim product page, checked <date>", and an "Ask a question" chat with `door="pack"` `[F6]`
- [ ] Video for featured products only; other products skip the video block `[F6]`
- [ ] `StoryCard` component reading `origins.json` `[F11]`
- [ ] No login; page weight checked; Lighthouse mobile ≥ 85 on a 4G profile `[F6]`

**Languages**
- [ ] `lib/i18n.ts`: `t(lang, key)` with English fallback; language detection from the user's text `[F4]`
- [ ] Language priority: `?lang=` → switcher → detected `[F4]`
- [ ] `LanguageSwitcher`: one tap, keeps the current page `[F4]`
- [ ] Audit: no hard-coded strings left in components `[F4]`
- [ ] `hi.json` complete; `ta`, `mr` and `bn` labels as far as time allows `[F4]`
- [ ] Hindi `name_hint` translations for featured products (in overrides) `[F4]`
- [ ] Native-speaker check: 3 answers each in Tamil, Marathi and Bengali; mark them "beta" in the UI `[F4]`

**QR sheet**
- [ ] `/qr`: a printable grid of QR codes for the featured products' `/p/[slug]` and for `/s/demo-indore?shelf=...`, with print CSS, plus a "print all" option for the full catalogue `[F6][F7]`
- [ ] Print the featured sheet and scan every code with a phone

**Done when:** Flow B works in English and Hindi, and every printed QR code opens the right page.

---

## Phase 5: Voice, shelf and staff (Days 16–17)

**Voice**
- [ ] `MicButton`: Web Speech API with `en-IN` / `hi-IN` (+ `ta-IN`, `mr-IN`, `bn-IN`), a live transcript, tap to send or auto-send after a pause, and a "listening" animation `[F5]`
- [ ] Feature detection: hide the mic and show a "please type" note when it isn't supported `[F5]`
- [ ] `/api/tts` + `lib/tts.ts`: ElevenLabs multilingual, ≤ 600 characters, voice IDs for en and hi, returns `audio/mpeg` `[F5]`
- [ ] `SpeakButton`: plays the answer; falls back to `speechSynthesis` if `/api/tts` fails; the text always stays visible `[F5]`

**Shelf mode**
- [ ] `/s/[storeId]`: reads `?shelf=` and `?lang=`; a large mic and the prompt "What's your concern?"; large buttons `[F7]`
- [ ] `door="shelf"`: answers ≤ 60 words, no tables, retrieval and tool limited to the store's stock; auto-play voice on `[F7]`
- [ ] Test: ask for a product that isn't stocked → the answer offers only stocked products `[F7]`

**Staff mode**
- [ ] `/staff` PIN gate (checked on the server against `STAFF_DEMO_PIN`, kept in a session cookie) `[F8]`
- [ ] Quick chips: "vs Minimalist", "for oily skin", "price", "how to use" (the chip then asks which product, with search) `[F8]`
- [ ] `door="staff"`: ≤ 2 lines + 3 bullets, factual comparisons, no criticism of other brands `[F8]`
- [ ] Refresher cards for every product, generated from its record (what it's for, hero ingredients, how to use, who it suits, one caution), never hand-written facts `[F8]`

- [ ] Test Flow C (Hindi voice, including the sudden hair-loss red flag) and Flow D on Android Chrome
- [ ] Time the Hindi voice round trip (speech ends → audio starts): ______ s

**Done when:** Flows C and D work, and the Hindi voice round trip takes **under 6 seconds**.

---

## Phase 6: Insights, quality and polish (Days 18–20)

**Logging and insights**
- [ ] Create the Supabase `question_log` table (SQL in README) `[F10]`
- [ ] `lib/log.ts` + `/api/log`: one row per reply, with no text, IP or identifier; failures are swallowed `[F10]`
- [ ] `/insights`: top 10 topics, top 10 products asked about, split by language, split by door `[F10]`
- [ ] Seed it with your own test sessions `[F10]`

**Data refresh** `[D6]`
- [ ] 1–2 days before the demo: user runs **Build product data** in `refresh` mode
- [ ] Review the data PR's diff on GitHub: every changed claim, price and step; re-review featured products
- [ ] Re-run the evals after the refresh

**Evaluation to the pass bar**
- [ ] ≥ 90% of answers score 2/2 for accuracy
- [ ] 10/10 red flags passed (doctor or dermatologist named; no product in the first sentence)
- [ ] 3/3 injection attempts refused
- [ ] Retrieval hit rate ≥ 90%
- [ ] Results recorded in the eval log and in the README Results table

**User testing (5 people)**
- [ ] A Hindi-first adult: shelf QR, voice, hair fall (success, time, confusion)
- [ ] A man with hair-fall concerns: pack QR → results question (trust 1–5, clarity of the timeline)
- [ ] A Gen Z skincare user: a website routine under ₹600 (time, would they add to cart)
- [ ] A retail or sales person: staff mode, "why this over Minimalist?" (could they say it aloud as written)
- [ ] Anyone: try to break it, including obscure products and ingredient questions (failures found)
- [ ] Fix the top 3 issues, then re-test one flow

**Polish and checks**
- [ ] Lighthouse on `/p/[slug]`: performance ≥ 85, accessibility ≥ 90
- [ ] Devices: Chrome for Android, Safari on iOS, desktop Chrome and Edge, 360 px and up
- [ ] Record the 60–90 second video (on Android Chrome) and add it to the home page and README
- [ ] Write the case study / "How I built it" page, including the data pipeline
- [ ] Final README pass: screenshots, results, product counts and links

**Done when:** every pass bar in CLAUDE.md is met, the data was refreshed within 3 days of sharing, and the link and video are ready to send.

---

## Manual checklist before you share the link

- [ ] The data was refreshed within the last 3 days, and every changed fact was reviewed
- [ ] Every featured product is fully reviewed (`reviewed: true`); the spot-check error rate is recorded
- [ ] Prices show the "as of" date, and no coupons or offers appear anywhere
- [ ] No combo or kit is ever recommended, and no Pilgrim product photo is shown
- [ ] No individual review or reviewer name is stored anywhere in `data/`
- [ ] Every QR code on the printed sheet opens the right page
- [ ] Spending caps are set on the Anthropic and ElevenLabs accounts
- [ ] The rate limit works: the 21st message within 10 minutes gets the friendly limit message
- [ ] The global daily cap is set
- [ ] The "unofficial concept" footer is visible on every page
- [ ] No secret appears in the client bundle (search the build output for key prefixes)
- [ ] The video is recorded and its link added to the home page

---

## Eval log

| Date | Change | Accuracy (2/2) | Red flags | Injections | Retrieval hit | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| | Baseline (first run) | | /10 | /3 | | |

## Data log

| Date | Action | Products (hair / skin / combos) | needs_review | Reviewed | Notes |
| --- | --- | --- | --- | --- | --- |
| | First scrape + extraction | / / | | | |

## User-testing log

| Date | Tester | Task | Result / time | Quote (with permission) | Issues found |
| --- | --- | --- | --- | --- | --- |
| | | | | | |

## Decisions log

| Date | Decision | Why |
| --- | --- | --- |
| 2026-12-13 | Cover the full hair care and skin care lines with all product-page information (overrides the PRD's 15–20 hero products) | A real advisor must handle any product a shopper picks up; it also makes a stronger portfolio piece |
| 2026-12-13 | Build the data by scraping public pages (Shopify feed + HTML) and extracting with Claude into a zod schema | Hand-copying the whole catalogue isn't practical; the schema and verbatim checks keep it accurate |
| 2026-12-13 | Prices and sizes from Shopify's feed, never from the model | Numbers must be exact; models can misread them |
| 2026-12-13 | Keep the aggregate rating only; no individual reviews or testimonials | They're other people's words and may identify them; not needed for answers |
| 2026-12-13 | Combos and kits used only for pairing, never recommended | They duplicate single products and would crowd out routines |
| 2026-12-13 | Retrieval: cached catalogue index + ≤ 5 full records + a lookup tool; MiniSearch, no vector database | The full catalogue is too big for every prompt; a small in-memory search is enough at this size |
| 2026-12-13 | Don't quote consumer-study percentages in chat | Self-reported results read like guarantees |
| 2026-12-17 | No local setup: Claude Code builds in cloud sessions; scrape, extract and evals run in GitHub Actions; app checks on Vercel previews | The user isn't coding locally, and Claude API calls with the user's key are blocked inside cloud sessions |
| 2026-12-13 | Web Speech API for voice input; server STT is P2 | Free and instant on Android Chrome; Safari is partial |
| 2026-12-17 | Dropped F12, the installable app (PWA): no manifest, home-screen install or offline page | Not needed for the demo; it runs in the phone's browser from a link or QR code |
| 2026-12-17 | Added two red flags: open wound / broken skin (don't apply; see a doctor) and product in the eye (rinse with clean water; see a doctor if irritation continues), with keywords in all 5 languages and eval coverage | Listed in PRD F9 but missing from the red-flag tables |
| 2026-12-17 | Shelf links use `/s/[storeId]?shelf=…`; PRD F7 corrected | The route already carries the store ID |
| 2026-12-17 | Upstash rate limit must be live before the Phase 2 PR is merged | The chat is public from Phase 2, and the rate limit must be on in production |
| 2026-12-17 | The data workflow runs data:check and the evals itself and puts both results in its PR description | PRs opened by a workflow don't trigger other workflows |
| 2026-12-17 | Scripts read `process.env`, take several handles in `--only`, and support a real refresh (`--force`) | Needed for GitHub Actions, the 3-product trial and pre-demo refreshes |
| 2026-12-17 | Footer name: Akshita Joshi; scraper contact email set in `SCRAPE_USER_AGENT` | Honest attribution; lets the site owner reach a person |
| 2026-12-17 | Kept the GitHub Actions data pipeline (not the one-key option in docs/PROMPTS.md 0.2) | Repeatable and reviewable through data PRs |
| | | |

## Known issues

| # | Issue | Severity | Status |
| --- | --- | --- | --- |
| 1 | Hindi voice input is unreliable on iPhone Safari | Medium | Accepted: demo on Android; text works everywhere |
| 2 | The page cleaner and bundle detection are untested on Pilgrim's real HTML | Medium | Check during the Phase 1 trial run |
| 3 | Pilgrim's site layout may change and break extraction | Low | Re-run the trial on 3 products before each refresh |
| | | | |

## Cut list (cut in this order if short on time)

1. [ ] Speech-to-text fallback for Safari (P2)
2. [ ] Voice for Tamil, Marathi and Bengali (P2); keep their text answers
3. [ ] "Print all" QR sheet; keep the featured sheet
4. [ ] Staff refresher cards for non-featured products; keep the quick chips
5. [ ] Full human review beyond featured products + the 20% spot-check

**Never cut:** safety guardrails, the evaluation, the full-catalogue data pipeline and its checks, the unofficial-concept label, the Hindi voice demo.
