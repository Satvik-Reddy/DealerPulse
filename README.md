# DealerPulse

Real-time dealership performance dashboard. Django + DRF + PostgreSQL backend,
Next.js (App Router) + TypeScript + Tailwind + Recharts frontend.

```
dealerpulse/
├── backend/     Django API (branches, reps, leads, targets, deliveries, insights)
└── frontend/    Next.js dashboard (overview → branch → rep drill-down)
```

## What's already wired up

- **Data model** for branches, sales reps, leads (with full status-history
  events), monthly targets, and deliveries.
- **Import command** (`import_data`) to load `dealership_data.json` into Postgres.
- **API**: `/api/overview/`, `/api/insights/`, `/api/branches/<id>/detail/`,
  `/api/reps/<id>/detail/`, plus standard REST endpoints for each model.
- **Frontend**: an overview page (KPIs, funnel chart, branch table, insight
  feed, time-range filter) that drills into branch and rep detail pages.
- **Insights engine** (rule-based, in `core/views.py::insights`): flags leads
  with no status update in 7+ days, and branches pacing more than 20% behind
  their monthly unit target.

This is a *starting point*, not the finished submission — the assignment
explicitly rewards product judgment (which metrics matter, what story the
dashboard tells), so treat the insights logic, chart choices, and page
layouts as things to rework, not just fill in.

## 1. Backend setup

```bash
cd backend
python -m venv venv && source venv/bin/activate   # or .\venv\Scripts\activate on Windows
pip install -r requirements.txt

cp .env.example .env
# Either run the docker-compose Postgres below, or point DATABASE_URL at your own.

# from the repo root:
docker compose up -d db

python manage.py migrate
python manage.py createsuperuser   # optional, for /admin/
```

### Importing the real dataset

The import command was written from the *shape described in the assignment
brief*, not the actual `dealership_data.json` — open the file, compare its
top-level keys and field names against the docstring at the top of
`core/management/commands/import_data.py`, and adjust the `_get(...)` key
lists if anything doesn't match (this is usually a 10-minute pass).

```bash
python manage.py import_data /path/to/dealership_data.json
python manage.py runserver
```

API now live at `http://localhost:8000/api/overview/`.

## 2. Frontend setup

```bash
cd frontend
npm install
cp .env.local.example .env.local   # NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api
npm run dev
```

Dashboard live at `http://localhost:3000`.

## 3. Deploying

The brief asks for a Vercel deployment. Vercel is a great fit for the
**Next.js frontend** but doesn't run a persistent Django/Postgres process,
so the common pattern (and what's assumed here) is:

- **Frontend → Vercel.** Import `frontend/` as the project root, set
  `NEXT_PUBLIC_API_BASE_URL` to your deployed API URL.
- **Backend + Postgres → Render / Railway / Fly.io.** All three have a
  one-click "Deploy from Dockerfile" flow that picks up `backend/Dockerfile`
  and provision a Postgres instance you can point `DATABASE_URL` at. Set
  `DJANGO_ALLOWED_HOSTS` and `CORS_ALLOWED_ORIGINS` to your Vercel domain.

Mention this split explicitly in your `DECISIONS.md` — it's a legitimate
architecture call, not a corner cut, but it's worth naming so the reviewer
doesn't wonder why there's a second deployment target.

If you'd rather keep everything inside Vercel's ecosystem, the alternative
is to drop Django and reimplement the API as Next.js Route Handlers reading
from Vercel Postgres — a bigger rewrite, listed below as an option, not
scaffolded here since you asked specifically for Django.

## 4. Suggested next steps

- Swap the rule-based insights for something that also looks at trend, not
  just current snapshot (e.g. a branch whose stale-lead count is *rising*).
- Add a forecast (simple linear pace projection is enough) to the branch
  detail page.
- Empty/loading states are minimal right now — the assignment scores UX
  polish, so budget real time here.
- `DECISIONS.md` in the repo root is a stub — fill it in as you make calls.
