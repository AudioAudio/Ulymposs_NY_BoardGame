# CLAUDE.md

SOOP 스트리머 술방용 온라인 3D 파티 보드게임 (주루마블). 작업 전에 **[docs/COLLABORATOR_GUIDE.md](docs/COLLABORATOR_GUIDE.md)** 를 반드시 읽으세요.

`apps/juru-marble` (주루마블) 은 공동 작업자의 Claude 가 만든 메인 클라이언트를 그대로 옮긴 것입니다. 그 Claude 라면 예전 로컬 작업본이 아니라 이 저장소를 원본으로 이어서 작업하세요.

핵심 규칙
- **브랜치는 `main` 하나.** 작업 전 `git pull --rebase origin main` → 커밋 → 테스트 통과 → 다시 `pull --rebase` → `git push origin main`. `--force` 금지.
- **충돌 규칙:** 간단한 충돌은 **아트 쪽에서 올라온 내용을 우선** 적용. 큰 충돌(구조·규칙·서버·프로토콜이 엇갈림, 판단 필요, 해결 후 테스트 실패)은 push 하지 말고 **오디오에게 알림**. 애매하면 큰 충돌로 취급.
- 메인 클라이언트: `apps/juru-marble` (Node 20.10+, 게임 코드는 외부 패키지 없음, 개발 도구로 wrangler 만).
- **내부(오프라인) 테스트 후 push:** `npm run offline` (또는 `start-offline.bat`) 로 인터넷 없이 직접 확인 → `cd apps/juru-marble && npm run check` 통과 → push. 외부 CDN·웹 글꼴 금지 (`test:offline` 이 검사). 가이드 4장.
- **아트 에셋 예산:** [docs/art/ASSET_BUDGET.md](docs/art/ASSET_BUDGET.md) (캐릭터 6명 동시 기준). 확인: `npm run asset-report`.
- **최종 서버는 Cloudflare Workers + Durable Objects.** `apps/juru-marble/cloudflare/` (방 1개 = DO 1개)가 `server/room.js`·`game.js`·`minigames/` 를 Node 서버와 똑같이 실행합니다. 로컬: `npm run cf:dev` (http://localhost:8787). **`main` push 시 Workers Builds 가 자동 배포**(https://juru-marble.jinthesurge.workers.dev)하므로 push 전 테스트 필수.
- 게임 로직(`server/` 중 `server.js`·`ws.js` 제외)은 Node 전용 기능(`node:fs`, `node:crypto`, `process` 직접 접근 등) 금지 — 난수·환경 변수는 `server/rand.js` 사용. Node 서버(`server.js`·`ws.js`)는 임시이니 기능을 늘리지 마세요.
- 서버 권한 원칙: 주사위·이동·코인·순위는 서버가 결정.
- 비밀 정보·`node_modules`·`dist` 커밋 금지, 승인 없이 실제 배포 금지.
- **SOOP 로그인·Open API·Chat SDK·후원 연동 작업 전에는 반드시 [docs/SOOP_Developers_Guide.md](docs/SOOP_Developers_Guide.md) 를 먼저 읽고 따르세요.** `client_secret` 은 서버(Cloudflare Worker 의 secret)에서만 쓰고, 클라이언트 코드·저장소에는 절대 넣지 않습니다.
- **캐릭터 제작 규약: [docs/art/character-production/README.md](docs/art/character-production/README.md)** — 캐릭터 원화·Tripo 3D 제작·게임 적용·인게임 검수는 모두 이 규약(README + 역할별 01~04 문서)을 따릅니다. 개발 AI(Claude) 는 특히 [04-game-integration.md](docs/art/character-production/04-game-integration.md) 의 A/B 검수·회신·반영 절차를 지킵니다. 규약과 다르게 진행해야 하면 먼저 오디오에게 확인합니다.
- **아트 작업(에셋·캐릭터·보드·미니게임 무대·UI·연출) 전에는 반드시 [docs/art/main-concept/README.md](docs/art/main-concept/README.md) 를 먼저 보세요.** 그 폴더의 두 이미지(타이틀·로비)가 메인 아트 컨셉이며, 모든 아트 작업의 중심 기준입니다.
- 역할: **아트 디렉터 = 전체 디렉팅(비주얼·연출·분위기) + 아트/에셋**, **오디오 = 기획 + 기술(규칙·밸런스·아키텍처·서버) + 개발 검수·큰 충돌 판단**. 개발 쪽은 두 결정을 구현하며, 에셋·연출 방향을 임의로 바꾸지 않습니다.
- 사용자와는 한국어로 소통.
