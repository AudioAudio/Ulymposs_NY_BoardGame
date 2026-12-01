@echo off
chcp 65001 >nul
title 주루마블 오프라인 테스트 서버
cd /d %~dp0
where node >nul 2>nul || (echo Node.js 20.10 이상을 먼저 설치하세요: https://nodejs.org & pause & exit /b)
if not exist node_modules\wrangler (
  echo [준비] wrangler 가 없습니다. 인터넷이 될 때 이 폴더에서 npm install 을 한 번 실행하세요.
  echo        지금은 Node 임시 서버로 실행합니다. http://localhost:3000
  node tools/offline.js --node --open
) else (
  node tools/offline.js --open %*
)
pause
