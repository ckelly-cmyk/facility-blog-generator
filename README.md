# Nursing Home Facility Blog Generator (internal demo)

Finds nursing home facilities in a county rated at or below a chosen star
threshold, using the official [CMS Provider Data Catalog](https://data.cms.gov/provider-data)
(the same open dataset Medicare Care Compare is built from — no scraping, no
API key needed). For each facility it pulls the last 3–5 years of inspection
deficiencies and penalties from CMS, searches the public web for lawsuits and
media coverage (Claude's web_search tool — there's no court docket API
subscription yet), and drafts a reviewable blog post in Senior Justice's
voice, ending in the standard free-consultation CTA.

**This is a demo/testing-phase tool.** It does not publish anywhere — every
draft is meant to be reviewed by a human before it's used, and the app has no
database and no login (see "Known limitations" below).

## Setup

This code was written without a local Node.js/npm installation available in
that session, so it has **not** been run or compiled yet. Before first use:

```bash
cd facility-blog-generator
npm install
cp .env.local.example .env.local
npm run dev
```

`ANTHROPIC_API_KEY` in `.env.local` is **optional for the first iteration**.
Facility search and the "View full inspection report" button work with pure
CMS public data and need no key at all. Only "Research this facility" (web
search for legal actions/media) and "Generate draft" call Anthropic — add
`ANTHROPIC_API_KEY` when you're ready to turn those on.

Open http://localhost:3000. Try state `SC`, county `Charleston`, "2 stars and
below" — this combination was verified live against the CMS API while
building this and returns real facilities (e.g. a 1-star facility in Mount
Pleasant, SC).

Because nothing here has been run yet, do a quick sanity pass the first time:
run `npm run build` and fix any TypeScript errors it surfaces before relying
on the app (the CMS integration itself — dataset IDs and field names — was
verified live against data.cms.gov, so that part should work as written; the
Next.js/React scaffolding around it has not been compiled).

## Deploying to Vercel

Push this folder to its own repo (or a subdirectory Vercel is pointed at),
import it in Vercel, and set `ANTHROPIC_API_KEY` as an environment variable
in the project settings. No database, no other services required.

## Known limitations (by design, for this demo phase)

- **No persistence.** All research and drafts live in the browser
  (`localStorage`), not a server database. Refreshing keeps your work;
  clearing site data or switching browsers loses it.
- **No login/access control.** The app is left open on purpose for this demo.
  It ships with `noindex`/`robots.txt` so it won't get search-indexed, but
  that is not access control — anyone with the URL can open it.
- **Legal-action findings are not from a court docket.** There's no UniCourt
  (or similar) subscription yet, so lawsuit/legal-action leads come from
  Claude's web_search tool finding secondary reporting (news, law firm press
  pages, etc.), not the actual court record. Every legal-action finding is
  tagged "unverified" in the UI with a note to confirm it against the
  relevant county's official case search (e.g. South Carolina's Public Index)
  before using it in anything published. Swapping in a real docket API later
  is a one-file change — see `lib/docket-provider.ts`.
- **Nothing auto-publishes.** The "Copy as HTML" button produces a hand-off
  file (meta title/description, the article body, and a JSON-LD block) for
  whoever publishes it manually — there's no WordPress/CMS integration.

## Project structure

- `lib/cms.ts` — CMS Provider Data Catalog client (facility search + deficiencies + penalties). No Anthropic dependency.
- `lib/severity.ts` — plain-language labels for CMS's A-L deficiency scope/severity grid.
- `lib/public-links.ts` — deterministic ProPublica Nursing Home Inspect / Medicare Care Compare URLs, built from a facility's CCN.
- `lib/docket-provider.ts` — pluggable legal-action/media research interface; `WebSearchDocketProvider` is the current (web-search-based) implementation.
- `lib/anthropic.ts` — shared Anthropic client + the "structured output via a forced tool call" helper used by both the research and draft steps.
- `lib/prompts.ts` — Senior Justice's brand voice, the CTA copy, and the system prompts for both LLM steps.
- `app/api/facilities/search/route.ts` — facility discovery (CMS only, no LLM call).
- `app/api/facilities/[ccn]/inspection-report/route.ts` — the full CMS deficiency/penalty history + public reference links for one facility. **CMS only, no LLM call, no API key needed.**
- `app/api/facilities/[ccn]/research/route.ts` — web-search research (legal actions + media) for one facility, plus the same CMS findings. Needs `ANTHROPIC_API_KEY`; degrades gracefully (CMS data still returns) if that call fails.
- `app/api/facilities/[ccn]/draft/route.ts` — drafts the blog post from a research bundle. Needs `ANTHROPIC_API_KEY`.
- `app/page.tsx` + `components/` — the review UI.
