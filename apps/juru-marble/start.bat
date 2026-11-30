@echo off
chcp 65001 >nul
title 주루마블 서버
cd /d %~dp0
where node >nul 2>nul || (echo Node.js 20 이상을 먼저 설치하세요: https://nodejs.org & pause & exit /b)
start "" http://localhost:3000
node server/server.js
pause
