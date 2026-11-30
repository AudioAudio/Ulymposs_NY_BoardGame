# Ulymposs 보드게임

SOOP 스트리머들이 함께 하는 온라인 멀티플레이 3D 보드게임 (술방용).

현재 단계는 **마일스톤 1: 여러 명이 방에 들어와 차례대로 주사위를 굴리고, 3D 순환 보드를 도는 것**까지입니다.
승리 조건, 미니게임, SOOP 연동은 아직 없습니다. 이후 계획은 [docs/PLAN.md](docs/PLAN.md)에 있습니다.

## 바로 실행해보기 (로컬, 배포 없음)

필요한 것: Node.js 20 이상

```bash
npm install
npm run dev
```

- `npm run dev` 는 두 개를 같이 띄웁니다.
  - 게임 서버: `wrangler dev` → http://127.0.0.1:8787 (Cloudflare Worker + Durable Object 를 로컬에서 실행. Cloudflare 로그인 불필요)
  - 클라이언트: Vite → http://localhost:5173 (`/api` 요청은 8787 로 프록시)
- 브라우저에서 http://localhost:5173 접속 → 닉네임 입력 → **새 방 만들기**
- 다른 창(시크릿 창 또는 다른 브라우저)에서 같은 주소에 접속해 방 코드로 **참가**하거나, **링크 복사** 버튼으로 받은 링크를 열면 됩니다.
  같은 와이파이의 다른 기기에서는 `http://<내 PC IP>:5173` 으로 들어올 수 있습니다.
- 방장이 **게임 시작** → 자기 차례에 **주사위 굴리기** (스페이스바도 됨)

## 명령어

| 명령 | 설명 |
| --- | --- |
| `npm run dev` | 서버 + 클라이언트 로컬 실행 |
| `npm test` | 규칙 단위 테스트 (vitest) |
| `npm run typecheck` | 전체 TypeScript 타입 검사 |
| `npm run smoke` | `npm run dev` 가 떠 있는 상태에서 봇 3명으로 서버 접속/턴/라운드 확인 |
| `npm run build` | 클라이언트 프로덕션 빌드 (`apps/client/dist`) |

## 구조

```
packages/shared   서버·클라이언트가 같이 쓰는 코드: 보드 정의, 게임 규칙(순수 함수), 메시지 프로토콜
apps/server       Cloudflare Worker + Durable Object(방 하나 = DO 하나). 주사위·차례는 서버가 결정
apps/client       브라우저 클라이언트: TypeScript + Three.js + Vite
docs/             작업 계획, 에셋 규칙
scripts/smoke.mjs 서버 스모크 테스트
```

## 기술 선택과 이유

- **클라이언트: 웹 (TypeScript + Three.js + Vite)**
  스트리머는 브라우저와 OBS 브라우저 소스로 바로 쓸 수 있어야 해서 설치가 필요 없는 웹을 택했습니다.
  Three.js 는 glTF(Blender 내보내기 표준) 로더가 기본 제공되고, 엔진 전체를 들이지 않아도 되어 가볍습니다.
  미니게임이 물리나 복잡한 연출을 요구하면 미니게임 단위로 물리 라이브러리(Rapier 등)를 붙일 수 있습니다.
- **서버: Cloudflare Workers + Durable Objects + WebSocket**
  방 하나를 Durable Object 하나로 두면, 그 방의 모든 요청이 한 곳에서 순서대로 처리되어 차례·주사위 판정이 꼬이지 않습니다.
  WebSocket Hibernation 을 써서 조용한 방은 비용이 거의 들지 않습니다. 같은 Worker 가 클라이언트 정적 파일도 서빙합니다.
- **서버 권위**: 주사위 값은 서버에서 `crypto` 난수로 만듭니다. 클라이언트는 "굴려줘" 요청만 보내고 결과를 연출만 합니다.
- **규칙은 `packages/shared/src/rules.ts` 의 순수 함수**: 난수를 밖에서 넣어주므로 테스트가 결정적입니다.
  미니게임·후원 이벤트도 같은 방식(상태 + 입력 → 새 상태 + 이벤트)으로 추가합니다.
- **에셋은 키로만 요청**: 코드는 `piece.default` 같은 키로 3D 오브젝트를 받고, `manifest.json` 에 glTF 가 등록되면 자동으로 교체됩니다. 지금은 모두 임시 도형입니다. 규칙은 [docs/ASSETS.md](docs/ASSETS.md).

## 현재 동작

- 방 만들기 / 방 코드·링크로 참가 (최대 8명, 각자 다른 말 색)
- 첫 참가자가 방장, 방장이 나가면 다음 사람에게 넘어감
- 차례대로 주사위 → 주사위 연출 → 말이 한 칸씩 뛰어 이동, 20칸 순환 보드, 바퀴 수 기록
- 모두 한 번씩 굴리면 라운드 종료 이벤트 (미니게임이 들어갈 자리)
- 새로고침/일시적 끊김 시 같은 자리로 복귀. 내 차례에 끊기면 15초 기다린 뒤 다음 사람에게 넘김
- 게임 도중 새로 들어온 사람은 차례 맨 뒤에 붙음

## 배포 (아직 하지 않음)

Cloudflare 계정에 배포할 때는 아래 명령 한 번이면 됩니다. 계정 주인의 확인 후 진행합니다.

```bash
npx wrangler login          # 최초 1회
npm run deploy -w @ulymposs/server
```
