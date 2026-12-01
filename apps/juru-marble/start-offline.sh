#!/bin/sh
# 주루마블 오프라인 테스트 서버 (macOS / Linux) — 인터넷 없이 내 PC 에서 실행
cd "$(dirname "$0")"
command -v node >/dev/null 2>&1 || { echo "Node.js 20.10 이상을 먼저 설치하세요: https://nodejs.org"; exit 1; }
if [ ! -d node_modules/wrangler ]; then
  echo "[준비] wrangler 가 없습니다. 인터넷이 될 때 이 폴더에서 npm install 을 한 번 실행하세요."
  echo "       지금은 Node 임시 서버로 실행합니다. http://localhost:3000"
  exec node tools/offline.js --node --open
fi
exec node tools/offline.js --open "$@"
