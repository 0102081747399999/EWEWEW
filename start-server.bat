@echo off
cd /d "%~dp0"
echo Starting Mostafa El-Sharnooby POS Server on http://localhost:8080 ...
start "" "http://localhost:8080/index.html"
node server.mjs
pause
