## Purpose
Short, actionable guidance for an AI coding assistant working on this repo (frontend React + Django backend + Docker).

## Big picture
- Frontend: Vite + React (root `src/`). Key page: `src/pages/Invoice.jsx` contains the full invoice UI, PDF generation (`buildPdf` using `html2canvas` + `jsPDF`), and the canonical `DEFAULT_INV` shape.
- Backend: Django + DRF located in `my_backend/`. App code is under `my_backend/api/`. Production settings use `my_backend/settings_prod.py` and collectstatic into `staticfiles`.
- Deployment: `docker-compose.yml` composes `db` (Postgres), `web` (Django/gunicorn) and `nginx`. Nginx serves `/static/` from `/app/staticfiles/` (see `deploy/nginx.conf`).

## Quick dev workflows
- Run frontend dev server: from project root run `npm install` then `npm run dev` (Vite). Frontend env variable `VITE_API_URL` controls API base.
- Build frontend: `npm run build` (outputs Vite `dist` by default).
- Backend local (manual):
  - `cd my_backend`
  - `python -m venv .venv && . .venv/bin/activate`
  - `pip install -r requirements.txt`
  - configure `.env` or env vars for Postgres if needed
  - `python manage.py migrate` then `python manage.py runserver`
- Docker (recommended for full stack):
  - `docker-compose up --build` from repo root. Compose file sets DB envs via `.env` and maps `./my_backend` into container. Nginx expects static files in `static_volume` -> `/app/staticfiles/`.

## Integration points & APIs
- Frontend talks to Django API base (see `src/lib/auth.js`): token endpoints `/api/token/` and `/api/register/` are used by the UI.
- Firebase is optional: `src/firebase.js` exposes `firebaseEnabled`. Cloud sync functions (clients/profile) only run when `firebaseConfig.apiKey` is set.
- Local UI persistence uses `src/lib/storage.js` via `nsKeys()`; keys include `invoice:full`, `invoice:clients`, `history`, etc. Use these to seed or inspect local state.

## Project-specific conventions
- Invoice data contract: `DEFAULT_INV` in `src/pages/Invoice.jsx` is authoritative — fields like `items[]` (`id, hsn, name, desc, qty, price, gstPct, cgstPct, sgstPct, igstPct, utgstPct`) and `taxTypes` toggles drive table columns and calculations.
- Tax handling: toggles in `data.taxTypes` (GST, CGST, SGST, IGST, UTGST) determine which columns/amounts are computed (see `perLineTax` and rendering logic in `Invoice.jsx`).
- PDF generation: performed client-side in `buildPdf()` (html2canvas -> slicing -> jsPDF). Expect multi-page logic and JPEG export (quality tuned in code).

## Where to look for common tasks
- Authentication flow: `src/lib/auth.js` (JWT storage + helpers). API base uses `import.meta.env.VITE_API_URL || http://localhost:8000`.
- Customer CRUD / sync: `src/firebase.js` (cloud functions) + local `src/lib/storage.js`.
- Backend app: `my_backend/api/` (serializers, views, urls). Django settings: `my_backend/my_backend/settings.py` (dev) and `my_backend/settings_prod.py` (production overrides, STATIC_ROOT -> `staticfiles`).

## Testing / CI notes
- No project-level tests or CI config detected. Backend uses standard Django test runner (`python manage.py test`). Frontend uses Vite—no test runner configured.

## Small examples for quick edits
- To change invoice default currency or add an item field, edit `DEFAULT_INV` in `src/pages/Invoice.jsx` and update `InvoicePrint` and the table renderers accordingly.
- To add a new API route, add view/serializer under `my_backend/api/` and register it in `my_backend/api/urls.py`. Frontend fetch calls live against `VITE_API_URL`.

## Safety & assumptions
- Firebase is opt-in (empty config disables it). Don't assume cloud sync exists in all environments.
- Backend credentials are provided via environment variables in production (`docker-compose.yml` uses POSTGRES_* envs). Local `settings.py` falls back to simple defaults.

If any part is unclear or you want more detail (examples for tests, sample .env, or an API contract summary), tell me which area to expand. 
