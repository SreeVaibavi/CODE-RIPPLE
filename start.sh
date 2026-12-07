#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/frontend"
npm install
npm run build
cd ../backend
pip install -r requirements.txt
exec uvicorn main:app --host 0.0.0.0 --port "${PORT:-8000}"
