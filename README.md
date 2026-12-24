# Core Web Vitals Dashboard

A Core Web Vitals audit dashboard for eCommerce sites, built page-template by
page-template. Point it at a site, let it discover the site's URL structure
(home / category / product / cart / other), and it pulls both real-user field
data (Google CrUX) and simulated lab data (PageSpeed Insights / Lighthouse) for
a representative sample of each template - then rolls that up into one page
per site: what's good, what needs attention, and a ranked list of fixes.

This is a personal/portfolio project, not a production SaaS. See
[Known limitations & roadmap](#known-limitations--roadmap) before pointing it
at anything you depend on.

## What it does

- **Discovers a site's structure** by crawling its sitemap(s) and classifying
  URLs into templates (home, category, product, cart, other), then samples a
  bounded number of URLs per template so audits stay fast even on large sites.
- **Pulls real-user data** from the Chrome UX Report (CrUX) API - both a
  current snapshot and up to 40 weeks of weekly history - for every metric
  Google collects at the origin and per-URL level.
- **Runs lab audits** via the PageSpeed Insights API (which runs Lighthouse on
  Google's servers) for pages CrUX doesn't have enough real-user traffic for,
  or wherever you want a fresh simulated measurement.
- **Combines the two**: real-user data first, lab data as a fallback, per
  metric, per page - so a low-traffic cart page still shows *something*
  instead of a wall of "no data."
- **Rolls up fixes** across all audited pages into one ranked list per site,
  so you're not reading the same "reduce unused JavaScript" finding 24 times.
- **One page per site.** Earlier versions of this project spread data across
  a site-overview page plus a separate page per template plus a separate page
  per URL. It's now consolidated: discover once, see everything (heatmap,
  history, fixes, page-level drill-down) on one page.

## Metrics tracked

Google tracks seven metrics across two official "Core Web Vitals" and five
supplementary/diagnostic ones. This dashboard tracks all seven and labels
which is which everywhere a metric appears (hover any metric name in the UI
for a tooltip with its definition and "good" threshold).

| Metric | Full name | Core Web Vital? | Real-user (CrUX) | Lab (PSI/Lighthouse) | Good threshold |
|---|---|---|---|---|---|
| **LCP** | Largest Contentful Paint | Yes | Yes | Yes | ≤ 2.5s |
| **INP** | Interaction to Next Paint | Yes | Yes | Rare (needs a real interaction during the lab run) | ≤ 200ms |
| **CLS** | Cumulative Layout Shift | Yes | Yes | Yes | ≤ 0.10 |
| **TBT** | Total Blocking Time | No | No | Yes - Lighthouse's lab stand-in for INP | ≤ 200ms |
| **FCP** | First Contentful Paint | No | Yes | Yes | ≤ 1.8s |
| **TTFB** | Time to First Byte | No | Yes | Yes | ≤ 800ms |
| **SI** | Speed Index | No | No - lab only | Yes | ≤ 3.4s |

Real-user and lab numbers can and do disagree - CrUX reflects actual visitor
devices and networks over the past 28 days, while a lab run is one simulated
pass under fixed conditions. The dashboard shows both side by side rather than
picking one as "the truth."

## Architecture

- **Next.js App Router** (TypeScript), server components for data fetching,
  client components where interactivity is needed (toggles, the audit
  trigger, hover tooltips, charts).
- **Recharts** for the history line charts, wrapped in a hydration-safe
  `useHydrated()` gate (`src/lib/use-hydrated.ts`) since `ResponsiveContainer`
  needs `ResizeObserver`, which doesn't exist during server rendering.
- **CSS Modules** with a design-token system (`src/app/globals.css`) for
  light/dark theming. The status colors (good/needs-improvement/poor) are
  synced to Google's own Lighthouse/PSI gauge colors, not an invented palette,
  so a rating here reads the same as it would in PSI or Search Console.
- **Local JSON file storage** (`src/lib/storage/json-store.ts`) behind a small
  `ResultStore` interface - see [Known limitations](#known-limitations--roadmap),
  this is the project's biggest structural gap.
- **Google APIs**: [CrUX](https://developer.chrome.com/docs/crux/api) (record
  + history queries) and [PageSpeed Insights](https://developers.google.com/speed/docs/insights/v5/get-started)
  (which runs Lighthouse). Both need a single `GOOGLE_API_KEY`.

### Data flow

1. **Discovery** (`src/lib/discovery/`): fetch `sitemap.xml` /
   `sitemap_index.xml` (following one hop of `<meta http-equiv="refresh">`
   redirects - some sites use that instead of a real sitemap or HTTP
   redirect), classify every URL by template, and take a bounded sample per
   template so later steps don't have to touch thousands of URLs.
2. **CrUX record + history** (`src/lib/google/crux.ts`,
   `crux-history.ts`): queried per origin and per sampled URL, for both mobile
   and desktop. Low-traffic or noindex pages legitimately have no CrUX data -
   that's handled as a normal state, not an error.
3. **PageSpeed Insights audit** (`src/lib/google/pagespeed.ts`): run on demand
   from the dashboard (the "Run audits" button), not automatically - each
   call takes Google's servers 30-60 seconds, so bulk audits run with bounded
   concurrency (4 at a time) and show live progress.
4. **Combine + aggregate** (`src/lib/dashboard/combined-metric.ts`,
   `aggregate.ts`): per page, real-user value wins per metric if present,
   lab value is the fallback. Per template, the same combine runs against
   averaged CrUX/lab inputs across that template's sampled pages.
5. **Fix rollup** (`src/lib/fixes/`): every audited page's failed Lighthouse
   audits get gathered and ranked site-wide by total estimated impact, instead
   of listing the same finding once per page.

## Project structure

```
src/
  app/
    sites/[domain]/page.tsx       the one consolidated per-site dashboard page
    api/                          route handlers: discover, crux, crux-history,
                                   audit, page-detail, fix-rollup, site-config
  components/                     SiteOverview (heatmap + list/detail explorer),
                                   HistoryChart, HistoryTable, MetricBadge,
                                   MetricLabel (tooltips), Bullet, ShareBar, ...
  lib/
    cwv/                          metric IDs, thresholds, rating, formatting,
                                   tooltip copy
    google/                       CrUX + PageSpeed Insights API clients
    discovery/                    sitemap crawling, URL classification, sampling
    dashboard/                    combine real-user + lab data, aggregate,
                                   per-page status
    fixes/                        Lighthouse failed-audit -> ranked fix rollup
    storage/                      ResultStore interface + local JSON file impl
data/                              local JSON storage (gitignored) - see below
```

## Setup

```bash
npm install
cp .env.example .env.local   # add your GOOGLE_API_KEY
npm run dev
```

You need a Google API key with the **Chrome UX Report API** and **PageSpeed
Insights API** enabled ([Google Cloud Console](https://console.cloud.google.com/)).
Both APIs have daily quotas on the free tier - auditing a very large site in
one sitting can burn through them (see limitations below).

Other scripts:

```bash
npm run build   # production build
npm run lint    # eslint
npm run test    # vitest (rollup, aggregation, combine logic, discovery, thresholds,
                #         CrUX/PSI API response parsing)
```

## Try it

Add `google.com` to see it end to end without needing a test account -
it's about as universally reachable a domain as exists, and it seeds almost
immediately since Google has enormous CrUX coverage.

Real output from this project's own dev environment (mobile, home page):

| | Real-user (CrUX) | Lab (PageSpeed Insights) |
|---|---|---|
| LCP | 1.1s - Good | 1.7s |
| INP | 199ms - Good | n/a - lab runs rarely report a real INP |
| CLS | 0.00 - Good | 0.01 |
| FCP | 612ms - Good | 1.1s |
| TTFB | 235ms - Good | 91ms |

Lighthouse performance score: 99/100. Since google.com's sitemap is
essentially a single page, discovery classifies almost everything as "other"
rather than spreading across category/product/cart - a real eCommerce site
(the actual intended use case) looks a lot more interesting template-wise.

## Known limitations & roadmap

Ranked roughly by how much they'd matter if this stopped being a local
portfolio project and started being something people depended on.

1. **No real database - and no persistence at all once deployed.**
   `JsonFileStore` writes every result (CrUX snapshots, PSI audits, discovery
   samples, fix rollups) to flat JSON files under `./data`. That's fine for
   local development, but Vercel's (and most serverless platforms')
   production filesystem is read-only outside `/tmp` and not shared across
   invocations - deployed as-is, every "Run audit" click would appear to
   succeed and then vanish. A hosted store (Postgres, SQLite on a persistent
   volume, etc.) needs to swap in behind the existing `ResultStore` interface
   before this is anything more than a localhost tool.

2. **Lab audit history can't exist until there's a database.** This is the
   concrete reason #1 matters, not just an abstract concern: the "Real-user
   history" charts on the site page only exist because CrUX's own API
   retains 40 weeks of history server-side on Google's end - the dashboard is
   just displaying what Google already stored, not storing it itself. Every
   PageSpeed Insights audit, by contrast, is saved to a *single* key
   (`{strategy}:{url}`) that gets overwritten on the next run
   (`src/app/api/audit/route.ts`). There is no lab-metric trend anywhere in
   this app - no way to see whether TBT or Speed Index got better or worse
   after a deploy, because the previous run's number is gone the moment a new
   one lands. Fixing this means an append-only `audits` table (url, strategy,
   timestamp, all seven metrics) instead of an overwrite-by-key store, which
   in turn needs a real database, not JSON files on disk.

3. **Lab runs are single samples by default, with an opt-in fix.** Lighthouse
   results vary run-to-run from ordinary network/server jitter. The "Run
   audits" button now has a "run each page 3x and use the median" checkbox
   (`runPageSpeedAuditMedian` in `src/lib/google/pagespeed.ts`) for when you
   want a more reliable number instead of a possible outlier - it's opt-in
   and off by default because it triples both the PSI calls and the wall-clock
   time per page, and audit speed was already a specific complaint earlier in
   this project's life. There's still no confidence range shown, just the
   median run.

4. **No auth, no scheduling.** Anyone who can reach the dev server can trigger
   audits (spending your Google API quota) or read all stored data; and
   nothing refreshes on its own - every CrUX pull and PSI audit is a manual
   button click. Both are reasonable for a localhost tool, less so for
   anything shared.

Resolved this session, kept here for the record:

- ~~No Google API quota awareness~~ - the bulk "Run audits" button now shows
  how many CrUX + PSI calls a batch will make once it crosses 15 pages.
- ~~Two parallel UIs for template-level data~~ - the legacy
  `/sites/[domain]/[template]` routes and their now-orphaned components
  (`PageListItem`, `TemplateLinks`) were deleted; `SiteOverview` is the only
  per-site view now.
- ~~Thin automated test coverage~~ - added tests for the real-user/lab combine
  logic (`combined-metric.ts`), aggregation, and all three Google API response
  parsers (24 new tests). Components still have no automated tests.

## Design notes

- Status colors (good/needs-improvement/poor) match Google's actual
  Lighthouse/PSI gauge colors (`#0cce6b` / `#ffa400` / `#ff4e42`) rather than
  an invented palette, and are consistent across every component - heatmap
  cells, badges, bullet-graph zones, card status text.
- The "heatmap" (`SiteOverview`) and "list + detail" page explorer are
  deliberately drawn from different dashboard layout patterns rather than
  reusing one component for everything, since templates-by-metric and
  page-by-page browsing are different shapes of question.
- Metric names are hoverable/focusable everywhere they appear
  (`MetricLabel`) - a zero-JS, CSS-only tooltip (pure `:hover`/`:focus`, no
  click handler) showing the metric's full name, a one-line explanation, and
  its "good" threshold.

## License

[MIT](LICENSE)
