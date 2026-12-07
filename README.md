# Clinical Query Assistant

A tool that helps Clinical Research Associates (CRAs) find inconsistencies in clinical trial data and draft queries for sites.

> 🚧 Work in progress, built with test-driven development (TDD).
> All patient data in this project is **synthetic**. No real patient data is used.

## Validation rules

All rules, ranges, severity levels and the CSV export format are documented in [docs/validation-rules.md](docs/validation-rules.md). Ranges are configurable per study.

## Requirements

- **Python 3.10+**
- **Node.js 22.22+ or 24.15+** (the test tools need it; check with `node -v`)

## Run the backend

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Then open **http://localhost:8000/docs** to try the API from your browser.

| Endpoint | What it does |
|---|---|
| `GET /api/health` | Checks that the API is running |
| `POST /api/validate` | Upload a CSV file (max 1 MB) and get every issue found |
| `GET /api/demo` | Results for the built-in synthetic demo file |
| `POST /api/draft-queries` | AI drafts a data quality summary and one query per patient with issues |

### Turn on the AI feature (optional)

The app works without AI. To enable **Draft queries with AI**, create an API key in the [Claude Console](https://console.anthropic.com), **set a monthly spend limit there**, and start the backend with it:

```bash
export ANTHROPIC_API_KEY="your-key"           # never commit this key
export CLAUDE_MODEL="claude-haiku-5-5"        # optional, default: claude-opus-5-5
uvicorn app.main:app --reload
```

- The key stays on the backend. The browser never sees it.
- Only patients with issues are sent (max 30 per request), and nothing is sent if every patient is clean.
- AI output is a **draft**: a person must review every query before sending it to a site.
- Data is sent to Anthropic's API, so use synthetic data only.

## Run the frontend

In a second terminal (the backend must be running):

```bash
cd frontend
npm install
npm run dev
```

Then open **http://localhost:5173** and click **Try with sample data**.

## Run the tests

```bash
cd backend && pytest          # backend: pytest
cd frontend && npm test       # frontend: Vitest + React Testing Library
```

## Tech stack

- **Backend:** Python, FastAPI, pandas, pytest
- **AI:** Claude API (Anthropic Python SDK) with structured JSON output
- **Frontend:** React, Vite, Tailwind CSS, Vitest, React Testing Library
