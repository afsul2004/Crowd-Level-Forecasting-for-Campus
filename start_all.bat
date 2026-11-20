@echo off
title Campus Transit System
echo ========================================================
echo Starting Campus Transit System (Backend + Frontend)
echo ========================================================

start "FastAPI Backend" cmd /k "cd /d "%~dp0backend" && start_backend.bat"
start "Vite Frontend" cmd /k "cd /d "%~dp0frontend" && npm run dev"

echo.
echo Backend running at: http://127.0.0.1:8000
echo Frontend running at: http://localhost:5175
echo ========================================================
