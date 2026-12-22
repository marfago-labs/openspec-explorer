@echo off
rem Serves the viewer at http://localhost:8765 so the browser gives the page folder access.
cd /d "%~dp0"
where node >nul 2>nul && (start msedge http://localhost:8765/index.html & node serve.mjs & exit /b)
start msedge http://localhost:8765/index.html
python serve.py
