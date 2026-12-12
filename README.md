# Clinical Query Assistant

[![Tests and deploy](https://github.com/Dulceramr/clinical-query-assistant/actions/workflows/ci.yml/badge.svg)](https://github.com/Dulceramr/clinical-query-assistant/actions/workflows/ci.yml)

**Find the inconsistencies in clinical trial data and query the site in minutes, not hours.**

A web app for Clinical Research Associates (CRAs): it checks a patient dataset against the study rules, shows every issue point by point, and prepares what the CRA sends next: a query for each field in the EDC, a follow-up email for the site and, when needed, an escalation to the medical monitor.

### [▶ Try the online demo](https://dulceramr.github.io/clinical-query-assistant/)

No sign-up and no install: click **Try with sample data**. All data in this project is **synthetic**.

![The start page: a big title, and one colored card per feature](docs/images/hero.png)

## The problem it solves

After a monitoring visit or a data review, a CRA has to find every missing value, impossible date and out-of-range vital sign, then write a clear, neutral query for each one, and follow up with the site by email. Done by hand in a spreadsheet, that is slow and easy to get wrong. This app does the checking instantly and drafts the follow-up, so the CRA can spend the time on judgment instead of copy and paste.

## What it does

**1. Checks the data and explains each issue.** Upload a CSV (or use the sample). Every patient gets a status (clean, review or critical), and every issue is shown point by point with the value, a plain explanation, the ranges used and a recommended action.

![Patient table with filters and the detail of patient P007](docs/images/review.png)

**2. Prepares the queries.** A card for each patient to query. Each issue has a **Copy EDC query** button with a short, neutral query for that field: it states the fact and asks to check the source, never suggesting the answer. AI can also draft a query, but only when the CRA asks, one patient at a time.

![Patient cards with issues, ranges and the EDC query text](docs/images/worklist.png)

**3. Writes the emails.** A follow-up for the site and, only when there are critical values, an escalation to the medical monitor, in a "new message" window with To, Cc, subject and body ready to copy. Saved contacts and groups, and the CRA's own signature, fill in the rest.

![Email window with recipients from a contact group](docs/images/emails.png)

**4. Exports a query log.** One CSV with every issue and every AI draft, safe to open in Excel.

## Design decisions

- **Rules first, AI on demand.** The validation, the explanations, the EDC queries and the emails come from tested rules and templates: instant, free and always the same. AI is used only to draft wording, only when asked, and every draft is reviewed by the CRA.
- **Privacy by design.** Patients appear by subject ID only. Contacts and the signature stay in the browser and are never sent to the server or to the AI. The public server has access codes and daily limits for AI.
- **No login, on purpose.** The data is synthetic and nothing personal is stored on the server, so an account would only add friction for a demo. To use the same contacts on a phone, **Move to another device** sends them as a file (AirDrop, email). A production version would use the sponsor's single sign-on and an audit trail (21 CFR Part 11).
- **Built for the real workflow.** One query per EDC field; values outside normal but not critical go to medical review instead of the site; blood pressure that looks swapped is treated as a data entry error, not a clinical finding.
- **Accessible.** Status is shown with color, icon and words; every color pair passes WCAG AA; semantic HTML and labels for keyboard and screen reader users; animations respect "reduce motion".

## How it was built

- **Test-driven development:** 400+ automated tests (pytest for the backend, Vitest and React Testing Library for the frontend), written test-first (red, then green).
- **Continuous integration:** every push runs all the tests on GitHub Actions, and the demo is deployed to GitHub Pages only if they pass.
- **Stack:** React, Vite and Tailwind CSS · Python, FastAPI and pandas · Google Gemini or Anthropic Claude for AI drafts.
- Architecture and design notes: [docs/architecture.md](docs/architecture.md). Validation rules: [docs/validation-rules.md](docs/validation-rules.md).

## About

Built by **Dulce Ramírez**, a frontend developer bringing software skills to clinical research. [GitHub](https://github.com/Dulceramr)
<!-- Add your LinkedIn here: · [LinkedIn](https://www.linkedin.com/in/your-profile) -->

---

# For developers

## Features in detail

### EDC queries, one per field

In the EDC (the system where sites enter trial data), a query is opened on the field that has the problem. So every issue the site has to fix has its own **Copy EDC query** button, with a short, neutral text that states the fact and asks to check the source, never suggesting the answer:

> Systolic BP is 210 mmHg, outside the expected range (90–139 mmHg). Please verify against the source documents and correct or confirm.

Values outside the normal range but not critical have no button: they go to medical review, not to the site. Templates, not AI: free, instant and always worded the same way.

### Emails ready to copy

After the review, the app builds the two emails a CRA usually sends, in a simulated "new message" window: To, Cc, subject and body are editable, and each has its own copy button to paste into any email app.

- **📧 Site follow-up email** to the site coordinator: every open data query, point by point per patient, with a response due date 5 business days later.
- **🚨 Escalation to the medical monitor**, only when there are critical vital signs: a possible safety issue (adverse event). Values outside the normal range are listed for information, and blood pressure that looks swapped is treated as a data error, not a clinical finding.

They are built from the validation results with templates, **not AI**: free, instant, and they work in the online demo too. Names stay as `[placeholders]` and patients appear by subject ID only.

**✍️ Your signature** (name, role, company, phone, email) goes under “Kind regards,”. It is saved in this browser only (localStorage), never on the server.

**👥 Contacts** keeps the people you email often, with their role, and groups such as "Site 001 team". Add them one by one, or paste the To/Cc line of an old email (`Ana López <ana@site.org>; "Ruiz, Luis" <luis@site.org>`) and save it as a group. Then pick a group or a contact in the To and Cc fields: each person becomes a chip with an ×, so you can take someone out of one email without changing the group, or type more addresses and press Enter. Picking someone who is already there says so instead of repeating them. Saved contacts can be edited (name, email, role and face). Contacts are saved in this browser only: they never go to the server or to the AI. The online demo offers fictional example contacts (`example.org`). Everyone starts with the same neutral face; **Customize avatar** (when adding or editing a contact) lets you choose one of 32 illustrated faces. Faces are generated in the browser, so nothing is sent to any server.

**📲 Move to another device** sends your contacts, groups and signature as a `.json` file. On iPhone and Mac it opens the share menu (AirDrop, Mail, WhatsApp…); in other browsers it downloads the file. On the other device, **Import from a file** adds the new contacts and groups without repeating anyone, and uses the signature only if you have not written one there. **Share** next to a group sends only that group's people to a teammate (for example, when someone covers your site visits), without your signature and marked “shared by” your name. The file goes wherever you send it, never through our server.

**QR** next to a group shows an encrypted QR code and an 8-character code (like `VXYR-FWSU`). Your teammate scans the QR with the phone camera, the app opens and asks for the code, and the group is saved in their Contacts. Say the code out loud or by phone, never in the same message as the QR: without it, the QR cannot be read. Encryption happens in the browser (AES-256-GCM, key from the code with PBKDF2, 600,000 rounds), and the data travels after the `#` of the link, which browsers never send to a server. A QR code fits about 15 contacts; for bigger groups, use Share.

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

| `GET /api/ai/providers` | AI providers available on this server (only those with an API key) |

### Turn on the AI feature (optional)

The app works without AI: validation results always come first. A CRA can then draft a query for one patient (**🤖 Draft query with AI**) or for all of them (**✨ Draft all with AI**). AI drafting supports two providers through the same interface:

| Provider | Cost | API key | Default model |
|---|---|---|---|
| **Google Gemini** | Free tier available (with per-minute and per-day limits) | `GEMINI_API_KEY`, from [Google AI Studio](https://aistudio.google.com) | `gemini-4-hydrogen` |
| **Anthropic Claude** | Paid (set a spend limit in the Console) | `ANTHROPIC_API_KEY`, from the [Claude Console](https://console.anthropic.com) | `claude-opus-5-5` |

Start the backend with one or both keys:

```bash
export GEMINI_API_KEY="your-key"        # never commit API keys
uvicorn app.main:app --reload
```

Optional settings:

| Variable | What it does |
|---|---|
| `AI_ACCESS_CODES` | Comma-separated access codes, e.g. `acme-ana,interview-2026`. If set, AI requests need one of them in the `X-Access-Code` header. Use one code per person you share the app with. |
| `AI_DAILY_LIMIT` | AI requests per day for the whole server (default `50`) |
| `AI_DAILY_LIMIT_PER_CODE` | AI requests per day for each access code (default `10`) |
| `AI_PROVIDER` | Default provider when both keys are set: `gemini` or `claude` (otherwise Gemini is used first) |
| `GEMINI_MODEL`, `CLAUDE_MODEL` | Use a different model, e.g. `GEMINI_MODEL=gemini-3.8-flash` (also on the free tier) or `CLAUDE_MODEL=claude-haiku-5-5`. Gemini 4 Carbon and Neon are paid-only. |

How it is built:

- Both providers get the same instructions (neutral, non-leading queries that never invent data) and must return the same **JSON schema**, so the rest of the app does not know which one is used.
- The browser can only choose a provider that the server has a key for (`GET /api/ai/providers`), never an arbitrary model.
- Keys stay on the backend. Only patients with issues are sent (max 30 per request), and nothing is sent if every patient is clean.
- AI output is a **draft**: a person must review every query before sending it to a site.
- **Privacy:** issues are sent to an external provider, so use synthetic data only. On the Gemini free tier, Google may use submitted content to improve its products (not on the paid tier).
- Tests use fake AI clients: running them never calls a real API.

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

## Online demo (GitHub Pages)

GitHub Pages only serves static files, so the Python backend cannot run there. The online demo is the same React app built with `VITE_STATIC_DEMO=true`:

- **Try with sample data** shows saved results for `backend/data/mock_data.csv`, produced by the real API. Filters, patient details and CSV export work.
- Uploading a CSV, custom ranges and AI drafts need the backend, so the demo hides them and explains how to run the app locally.
- A backend test (`test_static_demo.py`) fails if the saved results and the API stop matching, for example after a rule changes. To update the file:

```bash
cd backend
python -c "import json; from fastapi.testclient import TestClient; from app.main import app, get_today; from tests.factories import TODAY; app.dependency_overrides[get_today] = lambda: TODAY; print(json.dumps(TestClient(app).get('/api/demo').json(), indent=2))" > ../frontend/src/demo/demoResponse.json
```

**Full app online:** deploy the backend (see below) and add its URL as the repository variable `API_URL`. The next deploy uses the live backend instead of the saved results.

**Deployment:** on every push to `main`, GitHub Actions ([ci.yml](.github/workflows/ci.yml)) runs the backend and frontend tests, builds the demo and publishes it to GitHub Pages. If any test fails, nothing is deployed.

## Deploy the backend (Render)

Any Python host works. These are the settings for a Render **Web Service** (free instance type):

| Setting | Value |
|---|---|
| Root Directory | `backend` |
| Runtime | Python 3 |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| Health Check Path | `/api/health` |

Environment variables (set them in the Render dashboard, never in the code):

| Variable | Value |
|---|---|
| `GEMINI_API_KEY` | Your key from Google AI Studio |
| `ALLOWED_ORIGINS` | `https://<your-user>.github.io` (no path, no trailing slash) |
| `PYTHON_VERSION` | `3.13.1`, or another 3.10+ version Render supports |
| `AI_ACCESS_CODES` | One code per recruiter or interview, e.g. `acme-ana,interview-2026` |

Then add the backend URL (for example `https://<service>.onrender.com`, no trailing slash) as the repository variable `API_URL` in GitHub (**Settings → Secrets and variables → Actions → Variables**) and re-run the workflow.

Notes:

- Free instances sleep when idle, so the first request can take up to a minute. The app explains this while it loads.
- **Protect the AI quota:** with `AI_ACCESS_CODES`, only people with a code can use AI drafts, and each code has a daily limit. Share a link like `https://<your-user>.github.io/clinical-query-assistant/?code=acme-ana`: the app remembers the code and hides it from the address bar. The server logs show which code was used (`AI draft request: ... code=acme-ana`). To remove a code, delete it from the variable.
- Counters are kept in memory, so they start again when the server restarts (for example after sleeping).
- Keep the key's Google project **without billing**, so the worst case is reaching the free limit, not a bill. Do not add `ANTHROPIC_API_KEY` to a public server.

## Tech stack

- **Backend:** Python, FastAPI, pandas, pytest
- **AI:** Google Gemini (`google-genai` SDK) and Anthropic Claude (`anthropic` SDK), with structured JSON output
- **Frontend:** React, Vite, Tailwind CSS, Vitest, React Testing Library

## Credits

- Avatars: [Jonna](https://www.dicebear.com/styles/jonna/) by [DiceBear](https://www.dicebear.com), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (public domain). Generated locally with `@dicebear/core`.
- Photos in the hero (pills, magnifier with pills, envelope, table of numbers): from [Pexels](https://www.pexels.com), under the [Pexels License](https://www.pexels.com/license/) (free to use, attribution not required). Backgrounds removed and resized for the web.
- QR codes: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase, MIT License. QR Code is a registered trademark of DENSO WAVE INCORPORATED.
- Fonts: Bricolage Grotesque, Instrument Serif, Inter and JetBrains Mono, under the SIL Open Font License, self-hosted with Fontsource.
