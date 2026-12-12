# Architecture

Clinical Query Assistant helps Clinical Research Associates (CRAs) review clinical trial data: it finds inconsistencies, groups them by severity and drafts neutral queries for the sites.

All data in this project is **synthetic**.

## Overview

```
React (Vite + Tailwind)  ── HTTP / JSON ──>  FastAPI (Python)
  table, filters, detail,                      ├─ csv_loader    reads and checks the CSV (pandas)
  ranges editor, CSV export,                   ├─ validator     rules for each patient
  AI drafts panel                              ├─ dataset       rules across patients (duplicate IDs)
                                               ├─ rules_config  configurable vital sign ranges
                                               └─ ai_service ─> ai_providers (Google Gemini or Anthropic Claude)
```

### Backend (`backend/app/`)

Each module has one job:

| Module | Responsibility |
|---|---|
| `csv_loader.py` | Reads the upload with pandas (`dtype=str`, UTF-8 with or without BOM). Rejects empty, binary, non-UTF-8 files and missing columns with clear messages. |
| `validator.py` | Validates one patient in three steps: **missing data → value format → clinical rules**. Returns issues and a summary (status and filter flags). |
| `dataset.py` | Rules that need the whole file, such as duplicate patient IDs. |
| `rules_config.py` | `VitalRange` (critical min ≤ normal min ≤ normal max ≤ critical max) and the default ranges. Ranges can be changed per study. |
| `schemas.py` | Pydantic models: the API contract. |
| `main.py` | FastAPI endpoints, upload limit (1 MB), CORS, HTTP status codes (413, 415, 422, 502, 503). |
| `ai_service.py` | Prompt, JSON output schema, and the "no issues, no AI call" shortcut. |
| `ai_access.py` | Access codes (one per recruiter) and daily limits for AI requests, per code and per server. |
| `ai_providers.py` | Gemini and Claude behind the same `generate()` interface, with clear error messages. |

Every issue has a **severity** (`critical` or `warning`), a **category** (`missing_data` or `invalid_data`), and details for the dashboard: `field` (CSV column), `label` (readable name) and `value` (as displayed, for example `110 bpm`). The rules are documented in [validation-rules.md](validation-rules.md).

### Frontend (`frontend/src/`)

- **Pure logic** in plain modules, easy to test: `filters.js`, `ranges.js`, `storage.js` (saved ranges in `localStorage`), `exportCsv.js`, `api.js`.
- **Small components**: `UploadPanel`, `FilterBar`, `PatientTable`, `PatientDetail` (a bottom sheet on mobile), `RangesEditor`, `ExportButton`, `AiQueriesPanel`, `LoadingMessage`. `accessCode.js` reads an access code from the link (`?code=`) and hides it from the address bar.
- `App.jsx` holds the state and connects everything.

### Design

- Issues are shown **point by point** (label, value, tag) instead of sentences, so a CRA can scan them. An ⓘ button (click or keyboard, not only hover) shows the explanation, the ranges used and a recommended action.
- These explanations come from **our own rules** (`issueInfo.js`), not from AI: they are always accurate and free. AI only writes the summary and the query text for the site.
- **Validation first, AI on demand:** "Patients to query" shows a card per patient with issues as soon as the data loads, with no AI call. The CRA drafts a query for one patient with its own button (only that patient is sent), or for all at once. The AI summary (from "Draft all") is hidden behind a button; the numbers at a glance come from the validation.
- **EDC queries** (`edcQueries.js`): one short, neutral query per issue, copied from a button on each point of the issue list (and shown in the ⓘ details). One template per rule; tests check that every query is at most 200 characters and never says what a value "should" be. Warnings outside the normal range return `null`: medical review, not a site query.
- **Emails ready to copy** (`emails.js`, `EmailsPanel.jsx`): a site follow-up email (all open data queries, due in 5 business days) and, only with critical vital signs, an escalation to the medical monitor. Templates over the validation results, no AI: pure functions with their own tests, like `issueInfo.js`. Warnings outside the normal range go to medical review, not to the site; swapped blood pressure is a data error, not a safety finding. They open in a simulated "new message" window (To, Cc, subject, body) with a copy button per part; edits win over the template and "Reset to template" brings it back. The sender's signature (`signature.js`) is saved in localStorage, validated and cut to 100 characters per field when loaded.
- **Contacts and groups** (`contacts.js`, `ContactsManager.jsx`): an address book in localStorage. `parseRecipients` reads a pasted To/Cc line (separators `;` `,` or new lines, but not inside quoted names or `<addresses>`), skips invalid and repeated addresses; `formatRecipients` writes RFC 5322 style (`"Ruiz, Luis" <luis@site.org>`) so it pastes into Gmail and Outlook. Groups keep members by email, so removing a contact removes it from its groups. Saved data is validated when loaded (max 200 contacts, 100 characters per field). Reading a screenshot was left out on purpose: it would send real names and emails to an AI provider. Contacts can be edited inline (`updateContact` validates the new values and moves group membership to a new email). In the email window, To and Cc hold a list of recipients shown as chips with a remove button: removing someone affects only that email, never the group; typed addresses are parsed on Enter, comma, semicolon or blur, and invalid text stays in the box with `aria-invalid`; picking someone already present shows a status message. Avatars (`Avatar.jsx`, `AvatarPicker.jsx`): a neutral default face (`neutral-16`) for everyone, with a head-and-shoulders SVG while it loads; the CRA can choose one of 32 fixed faces (`face-1`…`face-32`) from DiceBear's Jonna style (CC0), stored as `avatar` on the contact and validated when loaded. Faces are generated in the browser and shown as `data:` images (no network request, no HTML injection). The style (~18 KB gzipped) is loaded with a dynamic `import()` only when the first face appears; the generic avatar shows until then, or if loading fails. A small crowd of faces decorates the contacts section. **Device transfer** (`backup.js`): `buildBackup` writes `{ app, version, exportedAt, contacts, groups, signature }`; the UI shares it with the Web Share API (`navigator.canShare({ files })`, so AirDrop on Apple devices) or falls back to a download. `readBackup` accepts only files marked with this app and version, rejects files over 1 MB and re-validates everything with `cleanBook` and `cleanSignature`; `mergeBooks` adds new contacts (your existing entries win) and joins groups with the same name. `buildGroupShare` makes the same file for one group: its members only, never the signature, plus an optional `sharedBy` (the sender's name, cut to 100 characters when read) that the import message shows. **QR sharing** (`shareCode.js`, `QrShare.jsx`, `ReceiveShare.jsx`): the group share is JSON, compressed with `CompressionStream('deflate-raw')` and encrypted with AES-256-GCM; the key comes from an 8-character code (31-letter alphabet without 0/O/1/I/L, about 40 bits, made with `crypto.getRandomValues` and rejection sampling) through PBKDF2-SHA-256 with 600,000 rounds, so each guess of a photographed QR is slow. Bytes: format (1), rounds (4), salt (16), IV (12), ciphertext. The token goes base64url after `#share=` in a link to the app; fragments are not sent to the server or kept by GitHub Pages logs. Links over 2,000 characters are refused so the QR stays readable from a screen. `ReceiveShare` (in `App`) shows a dialog when the page opens with `#share=`, decrypts in the browser, validates the result with `readBackup`, merges it into the saved book and removes the fragment from the address bar with `history.replaceState`. The QR library (~7 KB gzipped) is a lazy `import()`; modules are drawn as one SVG path. No server, no login.
- **Hero** (`Hero.jsx`): a poster-like title with a hand-drawn loop around "Query" that draws itself (SVG `stroke-dashoffset`), then three little lines pop in. A green background fades into cream, and four colored feature cards show small typographic mock-ups of the app. Color lives at the top; the working area stays cream and white, and color is used only to highlight. Decorations are `aria-hidden`, the title reads as plain text, and with `prefers-reduced-motion` the drawing appears without animation. Every color pair passes WCAG AA (butter on chili 4.9:1, ink on packet green 6.8:1).
- Visual identity: matcha green, butter cream, chili red for critical issues. Fonts (self-hosted, no external requests): Bricolage Grotesque for titles, Instrument Serif for accents and query text, Inter for the interface, JetBrains Mono for clinical values. Text colors were checked for WCAG AA contrast.
- Severity always uses color, icon and words, for color-blind readers.

### AI

- Gemini (free tier) and Claude get the **same instructions and must return the same JSON schema**, so the rest of the app does not know which one answered.
- API keys live **only on the server**. The browser can only pick a provider the server has a key for (`GET /api/ai/providers`), never an arbitrary model.
- Only patients with issues are sent (max 30). If there are no issues, there is no AI call.
- The output is a **draft**: a person reviews every query before sending it.

## Features

1. Validation rules: ISO 8601 dates, birth date in the future, visits out of order, vital signs out of range, diastolic not below systolic, duplicate IDs.
2. Missing data detection, with a visible notice.
3. Filters: All, Clean, Missing data, Errors, Needs review.
4. CSV upload, checked in the browser and on the server.
5. Responsive dashboard.
6. Ranges that can be changed per study and are saved in the browser.
7. CSV export with **formula injection protection** (OWASP).
8. AI query drafts in neutral, non-leading language (GCP style).
9. Online demo on GitHub Pages, tested and deployed automatically.

## How it was built: test-driven development (TDD)

Every feature followed **red → green → refactor**:

1. **Red:** write a test for the behavior first. It fails, because the code does not exist yet.
2. **Green:** write the smallest code that makes it pass.
3. **Refactor:** clean up the code, with the tests as a safety net.

Kinds of tests:

- **Boundary values:** for example heart rate 100 vs 101, with `pytest.mark.parametrize`.
- **"Try to break it" tests:** empty, binary and oversized files, impossible dates, text in number fields, formula injection.
- **Golden test:** the sample CSV must always give exactly the same results.
- **User-level tests** (React Testing Library): "I click *Errors* and see 7 patients."
- **Fakes instead of real services:** "today" is a parameter, and AI tests use fake clients, so tests are repeatable and never call a paid API.
- **Contract test:** the saved results used by the online demo must match the real API.

About 145 backend tests (pytest) and 100 frontend tests (Vitest) run on every push.

## Security and privacy decisions

- Synthetic data only, with notices in the app.
- API keys only in server environment variables, never in the code or the browser.
- Server-side whitelist of AI providers.
- AI access codes and daily limits (`429` when reached), so a public demo cannot use up the free AI quota. Clean data and rejected requests do not count. Codes are compared in constant time (`hmac.compare_digest`).
- Upload size limit in the browser and on the server.
- CORS limited to the known frontend origins (`ALLOWED_ORIGINS`).
- CSV export cells that start with `=`, `+`, `-`, `@`, tab or carriage return are prefixed with `'`, so spreadsheets do not run them as formulas.

## Deployment

- **GitHub Actions** ([ci.yml](../.github/workflows/ci.yml)) runs both test suites on every push and pull request. The site is deployed to GitHub Pages only from `main` and only if every test passed.
- **Frontend:** GitHub Pages. Without a backend URL it is an online demo with saved sample results. With the repository variable `API_URL` it uses the live backend.
- **Backend:** any Python host, such as Render. See the README.
