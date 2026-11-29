# CyberNotes

A cybersecurity learning platform — "declassified case files" theme.
Difficulty levels double as security clearance tiers (`PUBLIC` /
`RESTRICTED` / `CLASSIFIED`), articles are numbered case files (`CN-001`,
`CN-002`, ...) grouped under topic hubs.

Stack: Next.js 14 (App Router) + TypeScript + Tailwind + Supabase (Postgres)
+ Groq (AI article generation).

---

## 1. What's built so far

- **Public site** — home page, topic hubs, article pages, a static
  Glossary, and placeholder Learning Paths / Quizzes pages — all reading
  live from Supabase except Glossary (see §6).
- **Content model** — `topics`, `articles`, `tools`, `cves` tables. `tools`
  and `cves` have schema + query helpers but no front-end pages yet.
- **AI content pipeline** — pulls ~23 cybersecurity RSS feeds, drafts
  original (non-paraphrased) explainer articles via Groq, fact-checks each
  draft against its source, and queues anything uncertain for human review.
- **Admin review queue** (`/admin/review`) — approve, publish, or reject
  AI-generated drafts. Nothing the pipeline writes goes live without this
  step.

---

## 2. Setup from scratch

1. **Supabase project.** Create one at supabase.com if you don't have one.
2. **Run the schema**, in this order, in the Supabase SQL editor:
   - `supabase/schema.sql` — creates every table, enables Row Level
     Security, seeds 4 topics + 2 sample articles + 4 base RSS sources.
   - `supabase/add_sources.sql` — adds ~19 more verified-working RSS
     sources and disables one that doesn't work from cloud IPs (see §5).
3. **Env vars.** Copy `.env.example` to `.env.local` and fill in every
   value — **do not leave any commented out**, and don't duplicate a key
   further down the file (see §7, this exact mistake cost a lot of
   debugging time once already):
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` — Project Settings → API.
     Use the **`service_role`** secret key, NOT `anon` — mixing these up
     silently breaks admin/pipeline routes (RLS blocks everything except
     published articles, with no error).
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` — same
     page, the `anon` `public` key. This one's meant to be public.
   - `GROQ_API_KEY` — console.groq.com/keys.
   - `CRON_SECRET`, `ADMIN_SECRET` — any long random strings you generate
     yourself. Can be the same value for both in dev.
4. `npm install`
5. `npm run dev` — **watch the terminal output.** If port 3000 is already
   taken (see §7), Next.js silently moves to 3001 and prints that — if
   you miss it, every curl/PowerShell command against `:3000` will hit
   nothing or a stale process.
6. Visit `http://localhost:3000` — you should see the 2 seed articles.

---

## 3. Content model

Everything public reads from Supabase — no static content files.

- **`topics`** — slug, title, description, clearance, sort order.
- **`articles`** — every article, hand-written or AI-generated, in one
  table. `status`: `draft` → `in_review` → `approved` → `published` /
  `rejected`. `is_ai_generated` distinguishes pipeline output from
  hand-written pieces. **RLS enforces that the public site can only ever
  see `status = 'published'` rows** — not just app-level filtering.
- **`tools`** — schema for the tools directory from the original
  requirements doc (category, OS support, install/usage/commands, docs
  links, defensive-use notes). No front-end pages yet — `lib/db/tools.ts`
  has the query helpers, ready for that vertical slice.
- **`cves`** — CVE database schema (severity, CVSS, affected
  software/versions, CWE, technical explanation, defender-oriented attack
  scenario, detection, mitigation, references — note the references
  column is named `source_references` in the DB, `references` is a
  reserved SQL keyword). Same status: schema + `lib/db/cves.ts` ready, no
  pages yet.

Query helpers (`lib/db/*.ts`) read through `lib/supabasePublic.ts` (anon
key, RLS-scoped). Writes and anything gated (drafts, `raw_articles`,
`sources`) go through `lib/supabase.ts` (service role key, server-only).
Both clients are **lazy singletons** (see §7 — this matters).

---

## 4. AI content pipeline

```
sources (RSS) → fetch → dedupe → raw_articles → Groq generate → fact-check → articles (draft/in_review) → human review → published
```

- **`POST /api/pipeline/fetch`** (needs `Authorization: Bearer $CRON_SECRET`)
  — pulls every enabled RSS source, normalizes items, and upserts into
  `raw_articles` with `ignoreDuplicates` on `content_hash` (source URL +
  title, hashed). Dedup happens at insert time via the DB's unique
  constraint, not a pre-query — see §7 for why.
- **`POST /api/pipeline/generate`** (same auth) — takes up to 5 pending
  `raw_articles`, has Groq write an original explainer (system prompt
  explicitly forbids paraphrasing, forbids exploit code/attack
  instructions, forces defender-oriented framing), then runs a **second**
  Groq pass that fact-checks the draft's specific claims against the
  source excerpt. Verified → `status: draft`. Anything with unsupported
  claims → `status: in_review`, with the specific flagged claims saved to
  `fact_check_notes`. **Treat `in_review` as "the system itself doesn't
  trust this" — read the notes before publishing, don't rubber-stamp it**
  (see §7 — this happened once already, with a genuinely hallucinated
  article that went live briefly).
- **Cron**: `vercel.json` runs both every 4 hours once deployed. On
  Vercel's free Hobby plan, cron is capped at once/day — if you're on
  that plan, the schedule silently won't run as configured; either
  upgrade or manually trigger via curl/PowerShell in the meantime.

**Manual trigger (local dev), PowerShell:**
```powershell
Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/pipeline/fetch" `
  -Headers @{ Authorization = "Bearer YOUR_CRON_SECRET" }

Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/pipeline/generate" `
  -Headers @{ Authorization = "Bearer YOUR_CRON_SECRET" }
```
(On Windows, prefer `Invoke-RestMethod` over `curl` — PowerShell's `curl`
alias doesn't handle `-X`/`-H`/`-d` the way real curl does. If you want
actual curl, call `curl.exe` explicitly.)

**Sources**: ~23 RSS feeds across news (Dark Reading, Krebs, The Hacker
News, SANS ISC...), national CERT advisories (CISA, NCSC UK), and vendor
vulnerability research (Google Project Zero, ZDI, Microsoft MSRC,
CrowdStrike...). Full list in `supabase/add_sources.sql`. BleepingComputer
is seeded but disabled — it returns HTTP 403 to cloud/datacenter IPs,
which is exactly where Vercel cron runs from.

**First-run note:** some feeds (CISA's especially) can return their full
historical archive rather than just recent items on the very first fetch.
5,000+ rows in `raw_articles` on run one is expected, not a bug — every
run after that only picks up genuinely new items, since everything from
run one is already hashed. Don't raise the `generate` batch limit to
"catch up" on a backlog like that — each article costs 2 Groq calls; work
through it gradually at the default rate instead.

---

## 5. Admin review (`/admin/review`)

Deliberately not in the header nav and marked `noindex` — not for regular
visitors. Gated by a shared secret (`ADMIN_SECRET`) typed into the page
and kept in `sessionStorage` for the tab. Fine for one operator; swap for
real auth (NextAuth / Supabase Auth) before adding more reviewers.

Shows every article with `status = draft` or `in_review`, with the full
body, primary sources, and (if present) fact-check notes. Three actions:
**Approve** (moves to `approved`, not live), **Approve + Publish** (live
immediately), **Reject**.

If the queue looks empty when you expect drafts, `/api/admin/articles`
now returns a `debug` block (project URL it's connected to, total article
count visible to that client, all statuses currently present) — the admin
page displays this automatically in the empty state. Check that before
assuming it's a code bug; see §7 for what it's usually actually caused by.

---

## 6. Known gaps / not yet built

- **Tools directory & CVE pages** (`/tools`, `/tools/[slug]`, `/cves`,
  `/cves/[slug]`) — schema + query helpers exist, no routes yet. Natural
  next vertical slice, same pattern as `/topics`/`/articles`.
- **Glossary** — static, hardcoded in `app/glossary/page.tsx`, not
  database-backed. Fine for a handful of terms; would need a
  `glossary_terms` table to scale.
- **Quizzes / Learning Paths** — placeholder pages only.
- **SEO/AdSense scaffolding** — sitemap, robots.txt, schema.org markup,
  legal pages (Privacy Policy, Terms, Editorial Policy, etc.). Not started.
- **`next@14.2.5` has a known security advisory** — worth bumping to a
  patched 14.x release before any real deployment.

---

## 7. Bugs hit and fixed (read this before re-debugging the same thing)

These were all real, and each one looked like something else at first —
worth knowing about in case any resurface after future changes.

1. **`next build` crashed on missing env vars, even for routes never
   called.** Both Supabase clients (`lib/supabase.ts`,
   `lib/supabasePublic.ts`) were created at module load time. Next.js
   imports every route module during build just to collect metadata, so
   any missing env var crashed the whole build before a single request
   happened. **Fixed**: both clients are now lazy — wrapped in a `Proxy`
   that only creates the real client (and checks env vars) on the first
   actual method call, at request time.

2. **Pages tried to prerender at build time, needing a live DB
   connection.** `/`, `/topics`, `/topics/[slug]`, `/articles/[slug]` used
   `revalidate = 300` (ISR), which means Next tries to render them once
   *during the build*. **Fixed**: switched to `dynamic = "force-dynamic"`
   — they render per-request instead, which also makes more sense for
   content that changes via a pipeline running every few hours.

3. **`references` is a reserved SQL keyword.** The original `cves` table
   definition used it as a bare column name → syntax error on the whole
   schema. **Fixed**: renamed to `source_references` in the DB (the
   `CVE.references` TypeScript field name is unchanged — only
   `lib/db/cves.ts`'s mapping function changed).

4. **RSS dedup broke at ~20+ sources: `414 Request-URI Too Large`.**
   `fetchSources.ts` originally pre-checked every fetched item against the
   DB with `.in("content_hash", [...hundreds of hashes])` — that builds a
   URL long enough that Cloudflare/PostgREST reject it outright. **Fixed**:
   removed the pre-check entirely; `storeRawArticles` now uses
   `upsert(rows, { onConflict: "content_hash", ignoreDuplicates: true })`,
   letting the DB's own unique constraint handle dedup at insert time —
   no URL-length ceiling, scales to any number of sources.

5. **Wrong Supabase key = silent partial failure, not an error.** If
   `SUPABASE_SERVICE_ROLE_KEY` is accidentally set to the `anon` key
   instead of `service_role`, nothing throws — Row Level Security just
   silently filters every query. Symptom: `status=published` queries work
   fine, `status=draft` or `in_review` queries return empty. No error
   message anywhere. If this happens again: decode the JWT (base64, the
   middle segment) and check `"role"` — should say `service_role`, not
   `anon`.

6. **Duplicate/commented-out `.env.local` entries.** At one point the file
   had `SUPABASE_SERVICE_ROLE_KEY` defined twice (once live, once inside a
   pasted duplicate block) and several other keys commented out with `#`
   while presumably-live values existed elsewhere. Practical fix used: nuke
   the file and rewrite it clean, one value per key, nothing commented,
   nothing duplicated.

7. **Stale `npm run dev` process on Windows serving old env vars
   forever.** Because the Supabase clients are singletons (see #1), an
   *old* `npm run dev` process that already created its client with a
   *wrong* key keeps using that wrong client for its entire lifetime —
   editing `.env.local` and starting a *new* terminal does nothing if the
   old process is still alive and still bound to port 3000 (or if the new
   one got silently moved to 3001 and you're still curling 3000). Fix used:
   `Get-Process node | Stop-Process -Force`, confirm the port is free
   (`Get-NetTCPConnection -LocalPort 3000`), then start fresh and actually
   read the "Local: http://localhost:XXXX" line it prints.

8. **A hallucinated article went live via a manual SQL publish.** One
   AI-generated draft was fact-checked and correctly flagged `in_review`
   — Groq had invented specific technical details (exploitation
   techniques, mitigation steps) not present in the source. It got
   force-published via a direct SQL `update` without reading
   `fact_check_notes` first. Pulled back afterward. **Lesson, not a code
   bug**: `in_review` status is a real signal from the system, not
   friction to route around — read the notes before publishing anything
   in that state.

---

## 8. Next steps (pick one)

1. `/tools` + `/tools/[slug]`, `/cves` + `/cves/[slug]` — schema's ready.
2. Glossary → database-backed (`glossary_terms` table) if you want more
   than a handful of hardcoded terms.
3. Quizzes — placeholder page exists; a client component with `useState`
   per question is enough for v1, no backend needed.
4. SEO/AdSense scaffolding (sitemap, robots.txt, schema.org, legal pages).
5. Deploy to Vercel — set every env var from `.env.example` in the
   project settings, confirm your cron plan tier (§4), and consider
   bumping `next` off 14.2.5 first (§6).
