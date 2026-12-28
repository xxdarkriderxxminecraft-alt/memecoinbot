@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Bitte zuerst Node.js 22 oder neuer installieren: https://nodejs.org & pause & exit /b)
start "" http://localhost:8790
node bot.js
pause
