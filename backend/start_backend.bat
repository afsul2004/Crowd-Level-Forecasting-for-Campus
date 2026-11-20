@echo off
title Campus Transit System - FastAPI Backend Server
cd /d "%~dp0"
echo ========================================================
echo Starting Campus Transit System Backend (FastAPI)
echo Target: http://127.0.0.1:8000
echo Database: MySQL crowdlvl (with SQLite fallback)
echo ========================================================
if exist "venv\Scripts\python.exe" (
    venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
) else (
    python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
)
pause
