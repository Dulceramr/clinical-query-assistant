# Clinical Query Assistant

A tool that helps Clinical Research Associates (CRAs) find inconsistencies in clinical trial data and draft queries for sites.

> 🚧 Work in progress, built with test-driven development (TDD).
> All patient data in this project is **synthetic**. No real patient data is used.

## Validation rules

All rules, ranges and severity levels are documented in [docs/validation-rules.md](docs/validation-rules.md). Ranges are configurable per study.

## Run the tests

```bash
cd backend
pip install -r requirements.txt
pytest
```
