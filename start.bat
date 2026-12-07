@echo off
echo Starting CodeRipple Backend (8000) and Frontend (5173)...
start "CodeRipple Backend" cmd /k "cd /d %~dp0backend && python -m uvicorn main:app --host 127.0.0.1 --port 8000"
start "CodeRipple Frontend" cmd /k "cd /d %~dp0frontend && npm run dev -- --port 5173 --host 127.0.0.1"
echo Open http://127.0.0.1:5173 in your browser.
