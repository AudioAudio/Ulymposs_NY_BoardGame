#!/bin/sh
# 주소창 없는 앱 창으로 열기 (macOS / Linux)
URL="${1:-http://localhost:3000}"
if [ "$(uname)" = "Darwin" ]; then
  open -na "Google Chrome" --args --app="$URL" --window-size=1920,1080
else
  (google-chrome || chromium || chromium-browser) --app="$URL" --window-size=1920,1080 >/dev/null 2>&1 &
fi
