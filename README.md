# Clinical Query Assistant

A tool that helps Clinical Research Associates (CRAs) find inconsistencies in clinical trial data and draft queries for sites.

> 🚧 Work in progress, built with test-driven development (TDD).
> All patient data in this project is **synthetic**. No real patient data is used.

## Validation rules

All rules, ranges and severity levels are documented in [docs/validation-rules.md](docs/validation-rules.md). Ranges are configurable per study.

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

## Run the tests

```bash
cd backend
pytest
```
