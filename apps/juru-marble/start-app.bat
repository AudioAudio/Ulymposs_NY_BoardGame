@echo off
chcp 65001 >nul
rem 주소창 없는 앱 창(테두리 없는 창 느낌)으로 게임을 엽니다. 서버 주소를 바꾸려면 URL 을 수정하세요.
set URL=http://localhost:3000
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app=%URL% --window-size=1920,1080 --autoplay-policy=no-user-gesture-required
) else (
  start "" msedge --app=%URL% --window-size=1920,1080 --autoplay-policy=no-user-gesture-required
)
