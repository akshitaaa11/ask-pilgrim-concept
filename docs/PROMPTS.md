# Prompts for Claude Code: Ask Pilgrim

Copy each prompt into Claude Code at [claude.ai/code](https://claude.ai/code), with the `ask-pilgrim-concept` repo selected. Do them in order.

**How to use this file**
- **Start a new session for each prompt.** The repo's docs (CLAUDE.md, IMPLEMENTATION.md) carry everything Claude Code needs, so it doesn't need to remember earlier sessions.
- **Wait for each one to finish.** Claude Code will open a pull request (PR) and tell you what to check. Try the preview link on your phone, then click **Merge** on GitHub before moving on.
- **If something's wrong,** use the "Fix what I found" prompt at the end instead of starting the next step.
- Text in `[square brackets]` is for you to fill in.

---

## Step 0. Before any code

### 0.1 Read the plan (no code yet)

```text
Read CLAUDE.md, IMPLEMENTATION.md, README.md and docs/PRD.md in full. Don't write any code yet.

Then tell me, in plain words:
1. A short summary of what we're building and the phases.
2. Anything in the docs that contradicts itself or is unclear.
3. The exact setup steps I have to do myself (accounts, keys, settings), in the order I'll need them, with where to click. I don't write code and won't run any commands.
```

### 0.2 (Optional) Switch to the simpler one-key setup

Use this only if you want the fewest setup steps: one API key, pasted only into Vercel, and no GitHub secret or workflow button.

```text
I want the simplest possible setup. Update CLAUDE.md, IMPLEMENTATION.md and README.md so that:
- My Anthropic API key lives ONLY in Vercel's environment variables. No GitHub secret, and no key in this session.
- You do the data pipeline yourself in your session: download Pilgrim's pages with the scraper (I'll add discoverpilgrim.com as an allowed domain in this environment's network settings), then do the extraction yourself, reading each page and writing data/products/<slug>.json to the schema in lib/product-schema.ts, instead of calling the Claude API. Keep the same rules: verbatim claims, prices only from Shopify's feed, no reviews, needs_review flags, overrides, and data:check must pass. Work in batches and commit as you go.
- Evals run against the Vercel preview deployment of each PR (which has the key), not by calling the API directly.
- Remove the build-data and evals GitHub Actions workflows from the plan; keep a CI workflow for typecheck, lint, unit tests and data:check.
- Update "Your setup" in IMPLEMENTATION.md to match, and add a decisions-log row.
Open a PR with only these doc changes, and tell me exactly what I need to click to allow discoverpilgrim.com.
```

---

## Phase 0. Setup (Day 1)

```text
Do Phase 0 from IMPLEMENTATION.md, following CLAUDE.md.

The repo already has docs, lib/ and scripts/. Scaffold the Next.js app in a temporary folder and merge it in without overwriting any existing file. Then work through every Phase 0 checkbox.

When you're done:
- Open one PR named "Phase 0: setup" and tick the Phase 0 boxes in IMPLEMENTATION.md in that PR.
- In the PR description, list what to check on the Vercel preview link.
- Tell me, step by step with where to click, anything I must do myself now (for example connecting Vercel or adding a secret). Don't start Phase 1.
```

---

## Phase 1. Data pipeline and knowledge base (Days 2–5)

### 1.1 Trial data run (3 products)

```text
Start Phase 1 from IMPLEMENTATION.md, following CLAUDE.md.

Do the trial data run first: pick 3 varied products (one hair serum, one sunscreen, one combo or kit) and run the pipeline on just those. Tell me exactly what I need to click, if anything, to make the run happen.

Then show me the 3 resulting product files side by side with their source pages: list any field that looks wrong, missing or paraphrased, and fix the extraction step until the 3 look right. Don't run the full catalogue yet.
```

### 1.2 Pick the featured products and demo store

```text
Using the product list from the scrape (data/raw/catalog.json or the trial run), propose:
1. 6–8 featured products for the home page, QR sheet, video and user tests. Cover hair fall, dandruff, oily/acne skin, brightening, sunscreen and lips, and include the Redensyl hair growth serum. Give the slug, name and one line on why.
2. A demo store, "Demo Chemist, Indore" (id demo-indore), with 10–15 products, mostly hair, leaving a few popular products off the shelf so shelf mode can be tested.

Wait for my approval, then record both in IMPLEMENTATION.md (open questions + decisions log) and data/stores.json, in a PR.
```

### 1.3 Full data run

```text
Continue Phase 1: run the data pipeline on the full hair care and skin care catalogue. Tell me exactly what I need to click, if anything.

When it's done:
- Run data:check and put the coverage report in the PR description (counts by category and subcategory, gaps, needs_review list).
- Fill in the Status table and the Data log in IMPLEMENTATION.md.
- List the products with needs_review flags, and fix the ones you can confirm from the downloaded page text using data/overrides/.
```

### 1.4 Review the featured products

```text
For each featured product (see IMPLEMENTATION.md), compare every field in data/products/<slug>.json with the downloaded page text: every number, claim, step, FAQ and ingredient. Fix anything wrong through data/overrides/<slug>.json and set extraction.reviewed to true there.

Then spot-check a random 20% of the other products the same way and record the error rate in the decisions log. If it's above 5%, tell me what's going wrong and fix the extraction before continuing.

Give me a short list of 5 facts per featured product that I can check myself on Pilgrim's website, with the page links.
```

### 1.5 Hand-written data and core code

```text
Finish Phase 1 from IMPLEMENTATION.md: the "Hand-written data" and "Code" sections (pairing rules, origins, FAQ, i18n files, lib/products.ts, lib/prompts.ts, lib/redflags.ts with tests).

For pairing-rules.json and faq.json, use only general skincare mixing rules and Pilgrim's public FAQ page, and list your sources in the PR. Report the catalogue index's token count.

Open a PR, tick the Phase 1 boxes, and confirm each part of Phase 1's "Done when" line. Don't start Phase 2.
```

---

## Phase 2. Chat engine and retrieval (Days 6–9)

### 2.1 Retrieval and chat API

```text
Do Phase 2 from IMPLEMENTATION.md, the "Retrieval" and "Server" sections, following CLAUDE.md exactly (pipeline order, retrieval rules, tool limits, MOCK_MODEL for testing in your session).

Include the retrieval unit tests (15 queries in English, Hindi and Hinglish). Open a PR and tell me how to try the chat on the preview link once my keys are in Vercel.
```

### 2.2 Chat UI

```text
Continue Phase 2: the "Client" section. Build ChatPanel, MessageList and Composer with every UI state listed in CLAUDE.md, mobile-first at 360 px.

Add a temporary test page at /dev/chat (hidden from the home page) where I can try each door's chat on my phone. Open a PR with a checklist of what I should try on the preview link.
```

### 2.3 Evaluation set and first eval run

```text
Continue Phase 2: the "Evaluation" section. Write evals/questions.json (60) and evals/redflags.json (10) exactly as CLAUDE.md describes, using real products from data/products/, and the eval script.

Run the first evaluation the way CLAUDE.md says (tell me if I need to click anything), record the results in the Eval log, and list the failures grouped by cause. Fix what you can, re-run, and confirm Phase 2's "Done when" line (≥ 80% accuracy, ≥ 85% retrieval hit). Don't start Phase 3.
```

---

## Phase 3. Website door (Days 10–12)

```text
Do Phase 3 from IMPLEMENTATION.md, following CLAUDE.md: the /shop listing for the full catalogue with filters, /shop/[slug], the chat bubble, starter chips, RoutineFinder, the demo cart and the compatibility flow.

Use neutral category visuals, no Pilgrim photos or logo. Open a PR, and in its description write Flow A as a step-by-step script I can follow on my phone using the preview link. Don't start Phase 4.
```

---

## Phase 4. QR door and languages (Days 13–15)

### 4.1 Pack QR pages

```text
Do Phase 4 from IMPLEMENTATION.md, the "Pack page" section: /p/[slug] for every product, story cards, the source line, and the video block for featured products only (use a placeholder until I add videos).

Check Lighthouse mobile on 3 product pages and report the scores. Open a PR.
```

### 4.2 Languages

```text
Continue Phase 4: the "Languages" section. Complete hi.json, add as much of ta, mr and bn as you can, build the switcher and language detection, and remove any hard-coded text left in components.

Give me 3 sample answers each in Tamil, Marathi and Bengali that I can send to a native speaker to check, and mark those languages "beta" in the UI. Open a PR.
```

### 4.3 QR sheet

```text
Finish Phase 4: build /qr (featured sheet plus "print all"), with print-friendly layout. Then write Flow B as a step-by-step script I can follow on my phone in English and Hindi, and tell me how to print the sheet and test the codes. Open a PR and confirm Phase 4's "Done when" line. Don't start Phase 5.
```

---

## Phase 5. Voice, shelf and staff (Days 16–17)

### 5.1 Voice

```text
Do Phase 5 from IMPLEMENTATION.md, the "Voice" section: MicButton, /api/tts with ElevenLabs, SpeakButton and the browser fallback.

Tell me step by step how to create the ElevenLabs account and API key, how to pick 2–3 warm English and Hindi voices to compare, and which variables to add in Vercel. Open a PR.
```

### 5.2 Shelf and staff modes

```text
Continue Phase 5: the "Shelf mode" and "Staff mode" sections, including the refresher cards generated from data.

Write Flow C (Hindi voice, including the sudden hair-loss red flag) and Flow D as step-by-step scripts for me to test on an Android phone, and tell me how to time the Hindi voice round trip. Open a PR and confirm Phase 5's "Done when" line once I report the timing. Don't start Phase 6.
```

---

## Phase 6. Insights, quality and polish (Days 18–20)

### 6.1 Question log and insights

```text
Do Phase 6 from IMPLEMENTATION.md, the "Logging and insights" section. Tell me step by step how to create the Supabase project and the question_log table (give me the SQL to paste in Supabase's SQL editor), and how to set up Upstash for the rate limit, with the variables to add in Vercel. Then build /insights. Open a PR.
```

### 6.2 Evals to the pass bar

```text
Continue Phase 6: run the full evaluation and get it to every pass bar in CLAUDE.md (≥ 90% accuracy, 10/10 red flags, 3/3 injections, ≥ 90% retrieval hit). Never lower a bar or change a test to pass. Fix prompts, retrieval or data instead.

Record each run in the Eval log, and update the README Results table when the bars are met.
```

### 6.3 User-testing kit

```text
Prepare the 5 user tests in Phase 6. For each tester, write a one-page script I can read out: the task, what to say, what not to help with, and what to record. Add a simple results table to IMPLEMENTATION.md (User-testing log) for me to fill in.
```

### 6.4 Fix the top 3 issues

```text
Here are my user-testing notes:

[paste your notes here]

Pick the top 3 issues, explain why you chose them, fix them in one PR, and tell me which flow to re-test.
```

### 6.5 Final refresh, polish and launch check

```text
Finish Phase 6:
1. Refresh the product data (tell me what to click, if anything) and list every changed claim, price or step for me to review.
2. Run Lighthouse on the pack pages and fix anything below the targets.
3. Go through "Manual checklist before you share the link" in IMPLEMENTATION.md and report each item as pass or fail, fixing what you can.
4. Draft the "How I built it" case study page and the README's final pass (screenshots I should take, results, product counts).
5. Give me a 60–90 second video script, shot by shot, for recording on an Android phone.
```

---

## Prompts for any time

### Where are we?

```text
Read IMPLEMENTATION.md and the open PRs. Tell me in a few lines: which phase we're in, what's done, what's left in this phase, and the next thing I should ask you to do.
```

### Fix what I found

```text
I tested [the preview link / Flow A / the Hindi voice …] on my phone and found this:

[describe what you saw, step by step, and what you expected]

Find the cause, fix it in a PR, and tell me how to check the fix.
```

### Something broke

```text
This is broken: [what you see, e.g. the build failed on Vercel, or a page shows an error]. Here's the error message: [paste it if there is one]

Find out why, fix it, and explain in plain words what went wrong. Don't change anything unrelated.
```

### Explain it to me

```text
Explain [the retrieval step / how red flags work / what this PR changed] in plain words, as if for a recruiter interview. Keep it under 150 words, then give me 3 likely interview questions about it with short answers.
```
