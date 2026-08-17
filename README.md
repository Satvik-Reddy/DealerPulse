# DealerPulse

DealerPulse is a real-time executive intelligence dashboard and AI assistant designed for automotive dealership networks to monitor lead conversions, delivery delays, and sales consultant performance. It features a Next.js frontend with modern luxury aesthetics and a Django backend powered by a Groq LLM-driven generative analytics engine.

## 🌟 Key Features

- **Executive KPI Dashboard**: Real-time monitoring of lead volumes, delivery delays, conversion rates, and revenue across all active dealership branches.
- **Automated Anomaly Detection**: Proactively flags operational bottlenecks such as delivery delay spikes by specific vehicle models and unusual lost lead patterns.
- **Lead Aging Matrix**: Tracks pipeline health by categorizing leads into actionable buckets (0-3 days, 4-7 days, 8-14 days, and severely cold 15+ days).
- **Floating AI Assistant (RAG)**: A deeply integrated generative AI chat assistant powered by Groq and Gemini. It can instantly answer complex queries about sales reps, branch performance, vehicle demand, and summarize semantic customer feedback notes.
- **Consultant Leaderboards**: Tracks and ranks individual sales representatives by conversion yield and delivery volume.

## 🛠 Tech Stack

**Frontend**
- Next.js (App Router)
- React & TypeScript
- Tailwind CSS (with luxury styling configuration)
- Recharts for data visualization

**Backend**
- Python / Django 5.0
- Django REST Framework (DRF)
- Groq API (Llama 3) for high-speed generative text completions
- SQLite / PostgreSQL

## 🚀 Getting Started

### Prerequisites
- Node.js (v18+)
- Python (3.10+)

### 1. Backend Setup (Django)

Open a terminal and navigate to the `backend` directory:

```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows use: venv\Scripts\activate
pip install -r requirements.txt
```

Create a `.env` file in the `backend` directory with your API keys and configuration:
```env
DJANGO_SECRET_KEY=your-dev-secret-key-change-me
DJANGO_DEBUG=True
DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1
CORS_ALLOWED_ORIGINS=http://localhost:3000
DATABASE_URL=postgres://user:password@hostname:5432/dbname  # Optional: defaults to SQLite if omitted
GROQ_API_KEY=gsk_your_groq_api_key_here
GEMINI_API_KEY=AIzaSy_your_gemini_api_key_here
```

Run database migrations, load the initial seed data, and generate AI embeddings:
```bash
python manage.py migrate
python manage.py import_data core/data/dealership_data.json
python manage.py build_embeddings
```

Start the backend server:
```bash
python manage.py runserver
```

### 2. Frontend Setup (Next.js)

Open a **new** terminal window and navigate to the `frontend` directory:

```bash
cd frontend
npm install
```

Start the frontend development server:
```bash
npm run dev
```

The application will now be running at [http://localhost:3000](http://localhost:3000).

## 📁 Project Structure

```
dealerpulse-starter/
├── backend/
│   ├── core/                  # Django app containing models, views, and data scripts
│   ├── dealerpulse/           # Django project configuration (settings, urls)
│   ├── db.sqlite3             # Local database
│   └── requirements.txt       # Python dependencies
└── frontend/
    ├── app/                   # Next.js pages and layouts
    ├── components/            # React UI components (Dashboard, AI Assistant, etc.)
    ├── lib/                   # API utilities and helpers
    └── tailwind.config.ts     # Styling configuration
```

## 🔌 Core API Endpoints

- `GET /api/overview/` - High-level KPIs and funnel metrics.
- `GET /api/branches/` - Dealership branch list and performance summaries.
- `GET /api/anomalies/` - System-generated operational anomaly alerts.
- `GET /api/lead-aging/` - Pipeline health buckets and cold lead watchlists.
- `POST /api/ai-chat/` - Hybrid RAG endpoint routing between semantic vector search and deterministic analytical queries.
