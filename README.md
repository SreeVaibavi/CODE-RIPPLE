# CodeRipple

Pre-change impact analysis, dependency ripple mapping, isolated test sandbox, AI bug-fix proposals, owner alerts, merge rules gate, and immutable audit trail.

## Live Links
- **GitHub Repository:** https://github.com/SreeVaibavi/CODE-RIPPLE
- **GitHub Pages Live Link (auto-deployed via `.github/workflows/pages.yml`):** https://sreevaibavi.github.io/CODE-RIPPLE/
  *(Enable **Settings -> Pages -> Source: GitHub Actions** once in your repo settings to activate the live link.)*

## Full-Stack Cloud Deploy (FastAPI + SQLite + React)
- **Render (One-Click Blueprint):** Connect this repo on Render using `render.yaml` (`Dockerfile`).
- **Railway / Docker / VPS:** Uses `Dockerfile` or `Procfile` (`cd backend && uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}`). FastAPI automatically serves `frontend/dist` and `/api/*` on the same port.

## Quick Local Run

### Windows
Double-click `start.bat` or run manually:
1. Backend (`http://127.0.0.1:8000`):
   ```bash
   cd backend
   pip install -r requirements.txt
   uvicorn main:app --host 127.0.0.1 --port 8000
   ```
2. Frontend (`http://127.0.0.1:5173`):
   ```bash
   cd frontend
   npm install
   npm run dev -- --port 5173
   ```

## AI API Key Configuration (Optional)
Copy `backend/.env.example` to `backend/.env` and set either:
- `GEMINI_API_KEY=...` (uses Gemini `gemini-2.5-flash` REST API)
- `OPENAI_API_KEY=...`

If no API key is set, CodeRipple automatically runs in built-in Local Demonstration Mode.

## Default Demo Accounts
- **Developer:** `dev@coderipple.dev` / `dev123`
- **Admin:** `admin@coderipple.dev` / `admin123` (Admin passcode: `admin123`)
