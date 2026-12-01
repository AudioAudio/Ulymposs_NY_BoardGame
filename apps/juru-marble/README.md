# 🏮 주루마블 (JURU MARBLE)

한국 전통 한옥 마을을 무대로 한 **4~5인 온라인 3D 파티 보드게임**입니다.
턴제 보드 이동 + 매 턴 전원 참가 전통놀이 미니게임 8종, 서버 권한(서버가 모든 결과 결정) 방식으로 동작합니다.

- **플레이 주소(배포본): https://juru-marble.jinthesurge.workers.dev** — Cloudflare Workers + Durable Objects (`main` push 시 자동 배포, 2장)
- **게임 코드는 외부 패키지 없음** — 로컬 Node 서버는 Node.js 하나로 바로 실행됩니다. (Cloudflare 로컬 실행에만 개발 도구 wrangler 사용)
- 브라우저(Chrome / Edge)에서 플레이, 1920×1080 기준 UI (창 크기에 맞춰 자동 축소/확대)

---

## 0. 내부(오프라인) 테스트 — 명령 하나

```bash
npm install          # 처음 한 번만 (인터넷 필요)
npm run offline      # http://localhost:8787 — 인터넷 없이 Worker + Durable Object 를 내 PC 에서 실행
npm run check        # push 전 자동 테스트 전부 (인터넷 없이)
```
Windows 는 `start-offline.bat`, macOS·Linux 는 `./start-offline.sh` (서버 + 브라우저 열기).
게임은 CDN·외부 글꼴을 쓰지 않습니다(글꼴은 `client/assets/fonts/`). 자세한 순서·push 전 체크리스트는 [협업 가이드 4장](../../docs/COLLABORATOR_GUIDE.md).

---

## 1. 로컬 Node 서버로 실행하기 (임시 서버)

> 실제 플레이는 위 배포 주소를 쓰고, 이 방법은 로컬 테스트용입니다. Node 서버(`server/server.js`·`ws.js`)는 임시이며 유지 여부는 미정입니다.

### 준비물
- [Node.js](https://nodejs.org) **20.10 이상** (LTS 권장)
- 최신 Chrome 또는 Edge (WebGL 지원)

### 서버 실행 (방장 PC 또는 서버 1대)
```bash
cd apps/juru-marble
npm start            # 또는: node server/server.js
```
Windows 는 `start.bat` 더블클릭으로도 됩니다.
기본 포트는 **3000** 입니다. 바꾸려면 `PORT=8080 npm start` (Windows: `set PORT=8080 && npm start`).

### 게임 접속
- 본인: 브라우저에서 `http://localhost:3000`
- 친구: `http://<서버 주소>:3000`
- **주소창 없는 앱 창**으로 열기: `start-app.bat` (Windows) / `./start-app.sh` (macOS·Linux)

### 혼자 테스트하기
방을 만든 뒤 대기실에서 **🤖 봇 추가**로 빈 자리를 채우면 혼자서도 끝까지 플레이해 볼 수 있습니다.
봇은 보드 행동과 8개 미니게임 모두에 실제로 참가합니다.

---

## 2. Cloudflare 서버로 실행하기 (최종 서버)

최종 서버는 **Cloudflare Workers + Durable Objects** 입니다. 게임 로직(`server/room.js`, `game.js`, `minigames/`)은
Node 서버와 **같은 코드**를 그대로 쓰고, 접속 부분만 `cloudflare/` 가 맡습니다. 방 하나 = Durable Object 하나.

```bash
cd apps/juru-marble
npm install          # 처음 한 번 (Cloudflare 개발 도구 wrangler 설치, 게임 자체는 외부 패키지 없음)
npm run cf:dev       # http://localhost:8787  — Cloudflare 로그인·배포 없이 내 PC 에서 실행
npm run test:cf      # wrangler dev 를 띄워 풀게임·재접속 테스트를 Cloudflare 서버 대상으로 실행
```

- 여러 명 테스트: 브라우저 창 여러 개(일반 창 + 시크릿 창, 또는 다른 브라우저)로 `http://localhost:8787` 접속 → 한 창에서 방 만들기, 나머지는 방 코드로 참가.
  같은 와이파이의 다른 기기는 `npx wrangler dev --ip 0.0.0.0` 으로 띄운 뒤 `http://<내 PC IP>:8787`.
- 테스트용 빠른 모드: `npx wrangler dev --var JURU_FAST:0.3` (연출 시간 30%)
- **배포: `main` 에 push 하면 Cloudflare Workers Builds 가 자동으로 배포합니다** → https://juru-marble.jinthesurge.workers.dev
  (push = 실서비스 반영이므로 테스트 3종 통과 후 push). 수동 `npm run cf:deploy` 는 쓰지 않습니다.
- 배포본 점검: `npm run test:live -- https://juru-marble.jinthesurge.workers.dev` (실제 속도로 사람 2명+봇 2명 2턴, 동기화·재접속 확인, 몇 분 소요)
- 정적 파일은 `tools/build-cf-assets.js` 가 `client/`·`shared/` 만 `.cf-assets/` 로 복사해 올립니다 (wrangler 가 자동 실행).
- 재접속 정보는 탭(sessionStorage)과 브라우저(localStorage, 6시간)에 저장됩니다. 새로고침은 물론 탭을 닫았다 열어도 자리로 복귀하고,
  같은 브라우저에서 다른 탭이 쓰고 있는 자리는 이어받지 않아 탭 2개로 서로 다른 플레이어 테스트가 가능합니다.
- 현재 한계: 게임 상태는 Durable Object 메모리에 있습니다. 접속자가 있는 동안은 유지되고 새로고침·재접속도 되지만,
  모두 나간 뒤 Cloudflare 가 객체를 내리면 그 방은 사라집니다. (상태 저장은 다음 단계)

| 경로 | 역할 |
|---|---|
| `/ws?room=new` | 새 방 코드를 만들고 그 방 Durable Object 에 연결 (`create`) |
| `/ws?room=ABCDE` | 해당 방에 연결 (`join` / `spectate` / `resume`) |
| `/`, `/js/...` | `client/` 정적 파일, `/shared/...` → `shared/` |

클라이언트(`client/js/net.js`)는 방을 고를 때 그 방 주소로 연결합니다. Node 서버는 `room` 값을 무시하므로 같은 클라이언트가 두 서버 모두에서 동작합니다.

## 2-1. (참고) Node 임시 서버로 인터넷 플레이

Cloudflare 배포본이 있으므로 보통은 필요 없습니다. Node 서버를 직접 띄워야 할 때만 참고하세요. 서버는 HTTP + WebSocket(`/ws`) 하나만 열면 됩니다. 아래 중 편한 방법을 쓰세요.

| 방법 | 난이도 | 설명 |
|---|---|---|
| **같은 와이파이/공유기** | 쉬움 | 방장 PC에서 실행 → 친구는 `http://방장PC내부IP:3000` |
| **포트포워딩** | 보통 | 공유기에서 TCP 3000 → 방장 PC로 포워딩, 친구는 `http://공인IP:3000` |
| **Cloudflare Tunnel / ngrok** | 쉬움 | `cloudflared tunnel --url http://localhost:3000` 처럼 실행하면 https 주소가 생깁니다. (WebSocket 자동 지원) |
| **클라우드 서버 (VPS, Render, Fly.io, Railway 등)** | 보통 | 폴더를 올리고 시작 명령을 `node server/server.js` 로 지정. 환경변수 `PORT` 를 플랫폼이 주는 값으로 사용합니다. |

> https 주소로 접속하면 클라이언트가 자동으로 `wss://` 로 연결합니다.
> 서버 상태 확인: `http://서버주소/health`

### 상시 운영 예시 (리눅스 VPS)
```bash
# pm2 사용 예
npm i -g pm2
PORT=3000 pm2 start server/server.js --name juru-marble
```

---

## 3. 방송(OBS) 설정 팁

- OBS 소스: **윈도우 캡처**(앱 창 선택) 또는 **브라우저 소스**(URL 입력, 1920×1080) 를 사용하세요.
  브라우저 게임이라 OBS "게임 캡처"는 동작하지 않을 수 있습니다.
- `start-app.bat` 으로 열면 주소창 없이 게임 화면만 나옵니다. F11 = 전체 화면.
- **환경설정**: 배경음악·효과음 개별 볼륨, UI 크기, 방송용 큰 글씨, **방 코드 숨기기**(방송 노출 방지)
- 결과 화면의 **📸 결과 화면 저장** 버튼 → 순위표가 들어간 PNG 저장
- 관전자 모드: 방 참가 창에서 **👀 관전자로 입장** (게임 중에도 입장 가능)

---

## 4. 게임 규칙 요약

- 턴 수 10 / 15★ / 20, 시작 코인 300C, 최종 코인 1등이 우승 (동점은 공동 순위)
- 한 턴: 아이템(선택) → 주사위(스페이스바) → 이동(갈림길 선택) → 칸 이벤트 → 전원 행동 후 **미니게임**
- 미니게임 보상: 1등 300C · 2등 200C · 3등 100C · 4등(4인) / 4·5등(5인) 술 미션
- **완주 보너스**: 출발점을 지나면 해당 바퀴 완주 순서대로 1000/700/400/200/100C. 바퀴별로 따로 집계.
  체크포인트 3곳(5·19·27번 칸)을 순서대로 지나야 완주 인정 → 순간이동·자리 교환으로는 중복 지급되지 않음
- 술 미션은 **완료/건너뛰기를 본인이 입력하는 기록용**입니다. 코인·이동·순위에 영향 없음, 방장이 끌 수 있음.

---

## 5. 폴더 구조

```
juru-marble/
├─ server/
│  ├─ server.js        HTTP 정적 서버 + WebSocket 진입점
│  ├─ ws.js            의존성 없는 WebSocket 구현 (RFC 6455) — Node 임시 서버 전용
│  ├─ rand.js          공용 난수(Web Crypto)·환경 변수 — Node/Cloudflare/브라우저 공통
│  ├─ room.js          방 생성/참가/대기실/방장 위임/봇/재접속
│  ├─ game.js          게임 상태 머신 (턴, 주사위, 이동, 칸 이벤트, 아이템, 황금 열쇠, NPC, 미션, 완주, 결과)
│  └─ minigames/       미니게임 8종 서버 로직 (물리·판정·순위·봇)
├─ shared/
│  ├─ config.js        ★ 규칙·밸런스 수치 (코인, 보상, 아이템 가격, 제한 시간, 미니게임 시간 …)
│  ├─ defs.js          칸 종류, 캐릭터, 미니게임 설명, 상태 목록
│  └─ board-data.json  ★ 보드 맵 데이터 (노드 그래프)
├─ client/
│  ├─ index.html, style.css
│  └─ js/
│     ├─ engine.js     경량 WebGL 3D 엔진 (씬 그래프, 도형, 정적 병합, 카툰 셰이딩)
│     ├─ world.js      주루마을 3D 맵 자동 생성 (한옥, 대나무 숲, 연못, 산신당, 축제 광장, 낮/밤)
│     ├─ characters.js SD 동물 캐릭터 5종 + NPC 4종, 절차적 애니메이션
│     ├─ board.js      말 이동, 3D 주사위, 카메라 연출, 이름표/코인 팝업
│     ├─ ui.js         메뉴·대기실·HUD·선택창·연출·결과·설정
│     ├─ minigames.js  미니게임 화면/입력
│     ├─ audio.js      자체 합성 국악풍 BGM·효과음 (외부 음원 없음)
│     ├─ net.js        서버 연결, 자동 재접속, 시계 동기화
│     └─ main.js       진입점
├─ cloudflare/
│  ├─ worker.js        Cloudflare Worker 진입점 (방 코드 → Durable Object 연결, 정적 파일)
│  └─ room-do.js       방 Durable Object (RoomManager 를 그대로 실행)
├─ wrangler.toml       Cloudflare 설정 (정적 파일은 tools/build-cf-assets.js 로 client/·shared/ 만)
├─ tools/
│  ├─ gen-board.js         보드 맵 생성기
│  ├─ offline.js           오프라인 테스트 서버 실행기 (npm run offline)
│  ├─ asset-report.js      3D 모델 폴리곤·텍스처 집계 (npm run asset-report)
│  ├─ build-cf-assets.js   Cloudflare 정적 파일 모음 (client/·shared/ → .cf-assets/)
│  └─ build-standalone.js  서버까지 브라우저에서 도는 단일 HTML 체험판 → dist/ (net-local.js 사용)
├─ start.bat, start-app.bat, start-app.sh   로컬 Node 서버 실행 / 주소창 없는 앱 창
└─ test/               자동 테스트 (sim 풀게임 4인/5인, reconnect 재접속, cf Cloudflare 대상, live 배포본 점검)
```

## 6. 수정하기

### 밸런스 / 규칙 수치
`shared/config.js` 만 고치면 됩니다. (서버 재시작)
예) 시작 코인, 완주 보너스, 칸 효과 금액, 아이템 가격, 미니게임 보상, 미니게임 제한 시간, 행동 제한 시간, 낮/밤 주기

### 보드 맵
`shared/board-data.json` 의 각 노드:
```json
{ "id": 11, "pos": [32.25, 0, 2.97], "type": "shop", "next": [12], "zone": "B",
  "branch": false, "route": "main", "cam": [11, 13, 1], "gates": {}, "checkpoint": 0, "npc": "merchant", "event": null }
```
- `type` 을 바꾸면 칸 종류가 바뀝니다 (`start, drink, anju, coinGain, coinLoss, golden, item, shop, target, swap, extra, thief, island, teleport, defense, rest, jackpot`)
- `next` 가 2개 이상이면 갈림길, `gates` 로 통행 조건(`toll` 통행료 / `secretKey` 비밀 열쇠) 지정
- `checkpoint` 1·2·3 = 완주 판정용, `lapLine` = 출발선
- 마을 장식(집·나무·연못·언덕)은 노드 좌표를 기준으로 **자동 배치**되므로 좌표만 바꿔도 맵이 따라옵니다.
- 처음부터 다시 만들려면 `tools/gen-board.js` 의 제어점/칸 목록을 수정하고 `npm run gen-board`

### 캐릭터 교체
`shared/defs.js` 의 `CHARACTERS` 에 색상/한복 색이 있습니다. 각 캐릭터에 `modelUrl` 필드가 준비되어 있고,
`client/js/characters.js` 의 `Character` 클래스(인터페이스: `root`, `setAnim(name)`, `update(dt)`)를 같은 형태로 구현하면 외부 모델로 바꿀 수 있습니다.

**FBX 모델 넣기 (토끼가 첫 적용 사례)**
1. 원본(FBX + 텍스처)은 `art-src/characters/<캐릭터>/` 에 둡니다 (배포에는 포함되지 않음).
2. `node tools/fbx-to-mesh.js art-src/.../모델.fbx client/assets/characters/<캐릭터>/<캐릭터>.json`
   — 파트(Geometry)별 변환·재질 텍스처를 읽어 파트 목록(juru-mesh-2)으로 저장하고, 텍스처는 출력 폴더로 복사합니다.
   (옵션: `--height 1.9` 키, `--yaw 90` 정면이 +Z 가 아닐 때 회전, `--texture 파일` 모든 파트에 한 텍스처)
   텍스처가 너무 크면(2048px 이상) 복사된 파일을 1024px 정도로 줄여 주세요.
   GLB 는 `node tools/glb-to-mesh.js art-src/.../모델.glb client/assets/characters/<캐릭터>/<캐릭터>.json [--texture 색.jpg]`
   (Base Color 만 사용 — 노멀·ORM 맵은 무시. PNG 색 텍스처는 JPG 로 바꿔 넣으면 용량이 크게 줄어듭니다)
3. `shared/defs.js` 의 해당 캐릭터 `modelUrl` 에 `assets/characters/<캐릭터>/<캐릭터>.json` 지정.
- 정적 메시만 지원합니다(본/스킨 애니메이션 미지원). 몸 전체 동작(튀기·기울기·눌림·회전)만 보이고 팔·머리 개별 동작은 보이지 않습니다.
- 대기실·미니게임의 2D 초상화(`client/js/ui.js` 의 SVG)는 별도라 그대로입니다.

---

## 7. 테스트

```bash
npm test                 # 4인·10턴 / 5인·15턴 / 옵션 OFF 풀게임 자동 테스트 (실제 WebSocket 클라이언트)
npm run test:reconnect   # 접속 종료·재접속·방장 위임 테스트
npm run test:cf          # 위 두 테스트를 Cloudflare 서버(wrangler dev)를 대상으로 실행
npm run test:offline     # 외부 주소(CDN·웹 글꼴) 사용 검사 + 필요한 파일이 모두 로컬에서 나오는지
npm run check            # 위 4가지 한 번에 (push 전 필수)
npm run asset-report     # 3D 모델 폴리곤·텍스처 항목별 집계 + 예산 비교 (docs/art/ASSET_BUDGET.md)
npm run test:live -- <주소>  # 배포본 점검 (실제 속도, 짧은 게임)
```
`server/` 의 게임 로직은 Node 전용 기능(`node:fs`, `node:crypto` 등)을 쓰지 않습니다. Cloudflare 에서도 그대로 돌아야 하므로 새 코드도 이 규칙을 지켜 주세요.
테스트는 빠른 모드(`JURU_FAST`)로 연출 시간을 줄여 실행합니다.

**검증된 항목 (자동 테스트 통과)**
- 방 생성/참가, 중복 캐릭터 거부, 미준비 시 시작 거부, 방장 전용 설정
- 4인·5인 풀게임 끝까지 진행, 턴 수 설정 반영, 매 턴 전원 미니게임 참가
- 미니게임 연속 반복 없음, 선택한 미니게임만 등장, 보상 300/200/100
- 4인=4등만 / 5인=4·5등 술 미션, 술 미션 OFF 시 미발생, 음주 기록 합계 일치
- 완주 보너스 순서 지급, 완주 중복 지급 없음, 코인 0 미만 없음, 인벤토리 3개 제한
- 잘못된 입력·중복 입력 무시 (테스트 클라이언트가 일부러 섞어 보냄)
- 게임 중 접속 종료 → 자동 진행, 재접속 시 코인·위치·아이템·통계 복구, 방장 위임, 잘못된 토큰 거부
- 결과 → 대기실 복귀
- 헤드리스 Chrome 에서 메뉴→대기실→봇 4명→10턴 풀게임→미니게임 8종 화면→결과 화면까지 콘솔 오류 없이 진행

---

## 8. 구현 현황 & 한계 (솔직하게)

| 항목 | 상태 |
|---|---|
| 온라인 방/대기실/캐릭터 선택/준비/방장/봇/관전자 | ✅ |
| 서버 권한 처리 (주사위·이동·코인·아이템·이벤트·미니게임 점수·순위) | ✅ |
| 노드 그래프 맵 50칸, 갈림길 4곳(골목길·돌계단·나룻배 지름길·비밀 통로), 높낮이·다리·연못 | ✅ |
| 칸 17종, 황금 열쇠 16종, 아이템 11종, 상점, 산신령·도깨비 NPC, 낮/밤 | ✅ |
| 미니게임 8종 (서버 판정, 봇 참가) | ✅ (화면은 2D 캔버스) |
| 술/안주 미션 기록·통계, 결과 화면 통계 15항목, 결과 PNG 저장 | ✅ |
| 재접속, 접속 종료 자동 진행, 방장 위임, 제한 시간 자동 처리, 방장 강제 진행 | ✅ |
| 국악풍 BGM·효과음 (자체 합성, 저작권 문제 없음), 볼륨 개별 조절 | ✅ |

**미구현 / 기획서와 다른 점**
1. **기술 스택**: 개발 환경에서 외부 패키지 설치가 막혀 있어 TypeScript·React·Three.js·Socket.IO 대신
   **순수 JavaScript + 자체 WebGL 엔진 + 자체 WebSocket** 으로 만들었습니다. 대신 설치 없이 실행됩니다.
   Three.js 로 옮기고 싶다면 world/characters 의 도형 조립 코드가 단순해서 이식이 쉽습니다.
2. **외부 모델은 FBX → 경량 JSON 메시 변환 방식**입니다(토끼 적용). GLB/GLTF 직접 로더·본 애니메이션은 아직 없습니다.
3. **그래픽은 "임시 도형" 수준의 카툰 3D** 입니다 (구·원기둥 조립). 전문 3D 모델로 교체하면 완성도가 크게 올라갑니다.
4. **미니게임 화면은 2D 캔버스**입니다. 3D 미니게임 무대는 미구현.
5. 캐릭터 애니메이션은 절차적(코드) 애니메이션: 대기·걷기·점프·주사위·코인 획득/손실·승리·패배·당황·울기·화내기·넘어지기·기뻐하기. **달리기는 걷기와 같은 동작**입니다.
6. 동점 처리: 보조 점수로 먼저 가르고, 그래도 같으면 짧은 결정전 대신 **서버 추첨**(결과창에 "동점 추첨" 표시).
7. 황금 열쇠 효과는 방어/반사 부적을 무시합니다 (아이템·칸 공격에만 방어 적용).
8. 데스크톱 전용 프로그램(.exe) 형태는 아님 — 브라우저 앱 창(`start-app`)으로 대체. 창 모드/전체 화면(F11)/주소창 없는 창 지원.
9. **실제 인터넷 환경에서 사람 4~5명이 함께 한 테스트, OBS 캡처 테스트, 저사양 PC 성능 측정은 하지 못했습니다.**
   (같은 PC 안에서 자동 클라이언트·헤드리스 브라우저로만 검증)
10. 웹폰트(Jua)는 인터넷 연결 시 Google Fonts 에서 받아오고, 없으면 맑은 고딕으로 표시됩니다.
