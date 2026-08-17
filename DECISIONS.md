# DECISIONS.md

## What I built and why

DealerPulse is built around one persona: a CEO/branch manager who opens the app for ten seconds and needs to know w-hat's healthy and what to act on. Overview comes first, drill-down second, action items are always visible rather than buried in a report.

Beyond the four required pieces (overview, drill down, actionable insight, time filtering, responsive design), I added:

- **Lead Aging List & Cold Lead Watchlist** — buckets active leads into 0-3d / 4-7d / 8-14d / 15+d since last contact, with a watchlist table for follow up or reassignment. The funnel shows *where* leads stall; this shows *which specific lead* to call today, treated as the primary actionable insight since it turns the dashboard into a to do list, not just a report.
- **Conversion Funnel Velocity & Lost Reason Impact** — stage by stage progression (New → Contacted → Test Drive → Negotiation → Order → Delivered) plus the dollar value lost at each drop off point, broken down by lost reason. Raw conversion percentages hide *where* and *how much*; this quantifies both.
- **Automated Anomaly Detection Engine** — statistical checks layered on top of static rule-based warnings, flagging delivery delay spikes, lost reason concentration by branch, and stale lead hotspots. Manually sifting 500+ leads for outliers doesn't scale.
- **Natural Language AI Assistant** — AI assistant that helps summarise data over the database, using Groq API, so an executive can ask "which branch is worst on delivery delays and why?" and get a structured, cited answer instead of navigating sub-menus.

## Key product decisions and tradeoffs

- **Deterministic rules + statistical anomaly scanner, not black-box ML.** Combined static thresholds with a dynamic std-dev scan so every alert traces back to source records. Loses some multivariate nuance a learned model might catch, but every number a manager sees is auditable.
- **Schema expansion for `Lead`/`SalesRep`** — added `customer_name`, `phone`, `expected_close_date`, `joined_date` to support full lead timelines and contact actions from the UI. Cost: migrations and backfill during import, worth it for the aging/watchlist feature to be actionable, not just informational.
- **Five-tab executive layout with breadcrumb drill-downs** (Overview & Leaderboard, Lead Aging & Alerts, Conversion Funnel, Anomaly Detection, AI Assistant) instead of a single long scroll. Needs client-side state coordination across tabs, but keeps each view focused and avoids full-page reloads.
- **Visual hierarchy over density.** KPIs and alerts above the fold, funnel/branch comparison next, rep/lead detail one click deeper — deliberately hiding complexity until asked for.
- **Responsive ** Layout reflows across desktop/tablet; tables and funnel stay usable without horizontal scroll.

## What I'd build next

- **Forecasting** — pace based projection of whether each branch hits its monthly target, next to actual vs target. Cut for time in favor of alerts/anomalies, which are actionable today rather than predictive.
- **Price-matching / financing partnerships tooling** — the data (below) makes a direct business case for this; next step is surfacing it as a recommended action, not just a stat.
- **Export/sharing** — a "send this branch's weekly summary" button to close the loop from insight to action.
- **Rep-level coaching view** — the schema already supports it (join dates, role, full status histories) and it's a natural extension a branch manager specifically would use.

## Interesting patterns in the data

- **Delivery delays average 18.3 days network-wide**, with *Fortuner* and *Innova Hycross* spiking past 21 days driven by logistics transit and factory allocation backlogs specifically, not a uniform delay across all models.
- **62 active leads have had zero contact or status update in 15+ days** — a meaningful chunk of the pipeline going cold silently, which is exactly what the aging watchlist is built to surface before it becomes a lost deal.
- **Over 40% of lost leads cite "Chose competitor brand" or "Financing not approved."** Both are addressable price matching and faster loan-processing partnerships rather than just "the customer changed their mind," which is why the alert layer leans on process/financing signals, not only win/loss counts.

