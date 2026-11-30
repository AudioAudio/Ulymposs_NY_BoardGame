# 공동 작업자 가이드 (Claude 전달용)

> 이 문서는 **공동 작업자의 Claude(또는 사람)** 가 이 저장소에서 바로 작업을 시작할 수 있도록 정리한 핸드오프 문서입니다.
> 작업 전에 이 문서 전체를 읽고, 아래 규칙을 그대로 따라 주세요.

> **이 문서를 받는 Claude 에게:** `apps/juru-marble` (주루마블) 은 **당신이 이전에 만든 메인 클라이언트**입니다.
> 오디오가 받은 zip 을 그대로(빌드 결과물 `dist/` 만 제외) 이 저장소에 옮겼으므로, 코드 구조·의도·README 의 "구현 현황 & 한계" 는 당신이 가장 잘 압니다.
> 이제부터는 로컬 폴더가 아니라 **이 저장소의 `apps/juru-marble` 을 원본으로 삼아** 이어서 작업하고, 변경은 모두 `main` 에 직접 push 합니다 (2장).
> 예전 작업본에 이 저장소에 없는 수정이 남아 있다면, 먼저 그 차이를 커밋 하나로 올려 원본을 맞춘 뒤 새 작업을 시작합니다.

---

## 1. 프로젝트 한 줄 요약

**SOOP 스트리머들이 술방에서 함께 하는 온라인 3D 파티 보드게임.**
코드명 **주루마블(JURU MARBLE)** — 한옥 마을 보드판을 돌며 턴마다 전원이 한국 전통놀이 미니게임을 하고, 코인으로 순위를 가립니다.

### 목표
| 영역 | 목표 |
|---|---|
| 플레이 | 4~5인 온라인, 방 코드로 입장, 관전자/봇 지원, 방송(OBS) 친화 UI |
| 미니게임 | 한국 전통놀이 **약 10종** (현재 8종: 윷·투호·팽이·제기·알까기·구슬·땅따먹기·연날리기). **동점까지 정확한 순위**를 서버가 판정 |
| 서버 | 서버 권한 방식(주사위·이동·코인·점수·순위는 전부 서버가 결정). **최종 서버는 Cloudflare Workers + Durable Objects 로 확정** (juru-marble 의 Node 서버는 이식 전까지 임시) |
| SOOP 연동 | (나중) SOOP 후원·로그인 연동 → 후원이 게임 이벤트로 반영. **작업 전 [`docs/SOOP_Developers_Guide.md`](SOOP_Developers_Guide.md) 필독** |
| 아트 | Blender 로 만든 3D 에셋(glTF/GLB)으로 현재 임시 도형을 교체 |

---

## 2. 저장소 / 작업 방식 (main 단일 브랜치)

- 저장소: `https://github.com/AudioAudio/Ulymposs_NY_BoardGame`
- **브랜치는 `main` 하나만 씁니다.** 작업 브랜치나 PR 을 따로 만들지 않고, 모두 `main` 에 직접 push 합니다.
- 관리자: **`AudioAudio` (오디오)** — 큰 충돌이나 판단이 필요한 일은 오디오에게 알립니다.

### 시작하기
```bash
git clone https://github.com/AudioAudio/Ulymposs_NY_BoardGame.git
cd Ulymposs_NY_BoardGame
git checkout main
```

### 작업 순서 (매번)
1. **작업 시작 전 최신화**: `git pull --rebase origin main`
2. 작업하고 작게 나눠 커밋. 커밋 메시지는 한국어로, 무엇을 왜 바꿨는지 한 줄 요약.
   - 접두어 권장: `feat:` 기능, `fix:` 버그, `art:` 에셋, `docs:` 문서, `chore:` 설정·도구 (예: `feat: 씨름 미니게임 추가`)
3. push 전에 **테스트 실행** 후 통과 확인 (아래 4장). 깨진 상태로 push 하지 않습니다.
4. **push 직전에 다시 최신화**: `git pull --rebase origin main` → 충돌이 나면 아래 "충돌 처리 규칙" 대로.
5. `git push origin main`
6. push 가 거절되면(누군가 먼저 push) 4번부터 다시. **절대 `--force` 로 덮어쓰지 않습니다.**

### 충돌 처리 규칙
| 경우 | 처리 |
|---|---|
| **간단한 충돌** — 같은 파일의 몇 줄이 겹침, 같은 에셋/수치/텍스트를 양쪽이 다르게 바꿈, 에셋 경로·파일명·manifest 항목 충돌 | **아트 쪽에서 올라온 내용을 우선 적용**합니다. 아트 쪽 변경을 살리고, 개발 쪽 변경은 그 위에 다시 맞춰 넣습니다(필요하면 다음 커밋으로). |
| **큰 충돌** — 여러 파일에 걸친 구조 충돌, 게임 규칙·서버 구조·프로토콜이 서로 다르게 바뀜, 어느 쪽을 살릴지 판단이 필요함, 해결 후 테스트가 깨짐 | **push 하지 말고 멈춘 뒤 오디오에게 알립니다.** 무엇과 무엇이 충돌했는지, 각 변경의 의도, 제안하는 해결 방법을 정리해서 전달합니다. 오디오의 답을 받은 뒤 진행합니다. |

- "아트 쪽 내용" = 아트 디렉터/아트 담당 AI 가 올린 커밋 (주로 `art:` 커밋, 에셋 파일·manifest·머티리얼·연출 관련 변경).
- 애매하면 큰 충돌로 보고 오디오에게 알립니다.
- 충돌을 해결한 뒤에는 반드시 테스트를 다시 돌려 통과를 확인하고 push 합니다.

### 하지 말 것
- `git push --force` / 히스토리 재작성 (rebase 는 아직 push 하지 않은 내 커밋에만)
- 테스트가 깨진 상태로 push, 테스트를 끄거나 건너뛰어서 통과시키기
- `node_modules/`, 빌드 결과물(`dist/`), `.wrangler/`, `.dev.vars`, API 키·토큰 등 **비밀 정보 커밋**
- 오디오의 승인 없이 Cloudflare 등 **실제 서비스에 배포**
- 큰 충돌을 혼자 판단해서 상대 변경을 지우기

---

## 3. 프로젝트 구조

```
Ulymposs_NY_BoardGame/
├─ apps/
│  └─ juru-marble/        ★ 메인 클라이언트 + 임시 Node 서버 (Cloudflare 이식 전까지)
│     ├─ client/          브라우저 클라이언트 (순수 JS + 자체 WebGL 엔진, 빌드 없음)
│     │  └─ js/           engine·world·characters·board·ui·minigames·audio·net·main
│     ├─ server/          (임시) Node HTTP + WebSocket 서버, 방(room.js), 게임 상태머신(game.js) → Cloudflare DO 로 이식 예정
│     │  └─ minigames/    미니게임 서버 로직 (물리·판정·순위·봇) — 1파일 = 1게임
│     ├─ shared/          config.js(밸런스 수치), defs.js(칸·캐릭터·미니게임 정의), board-data.json(맵)
│     ├─ tools/           보드 생성기, 단일 HTML 빌더
│     └─ test/            풀게임/재접속 자동 테스트
├─ docs/
│  └─ COLLABORATOR_GUIDE.md   (이 문서)
└─ CLAUDE.md              Claude 가 자동으로 읽는 요약
```

자세한 게임 규칙·폴더 설명은 [`apps/juru-marble/README.md`](../apps/juru-marble/README.md) 를 보세요.

### 진행 중인 다른 작업 (PR #1, 아직 머지 전)
PR #1(`feat/m1-multiplayer-board`)은 **Cloudflare Workers + Durable Objects 서버 프로토타입**입니다. 머지되면 아래가 추가됩니다:
- `apps/server/` — Worker + Durable Object `GameRoom` (방 1개 = DO 1개, 서버 권한 주사위/턴, 재접속 토큰)
- `apps/client/` — Vite + TypeScript + Three.js 프로토타입 클라이언트 (보드 이동만 있는 시험용)
- `packages/shared/` — TypeScript 규칙/프로토콜, 루트 `package.json` 은 npm workspaces
- `docs/PLAN.md`(마일스톤), `docs/ASSETS.md`(아트 에셋 규칙)

**방향 (확정):**
- **최종 서버는 Cloudflare (Workers + Durable Objects)** 입니다.
- `apps/juru-marble/server/` 의 Node 서버는 **임시**입니다. 게임 로직(room.js·game.js·minigames)을 Cloudflare Durable Objects 로 이식할 때까지 로컬 개발·테스트용으로만 씁니다. Node 서버 전용 기능(배포 스크립트, pm2, VPS 운영 등)을 새로 늘리지 마세요.
- 클라이언트의 기준은 `apps/juru-marble/client` 입니다. PR #1 의 `apps/client` 는 시험용이며, juru-marble 클라이언트를 Cloudflare 서버에 접속하도록 연결합니다.
- 이식·정리 과정에서 파일을 지우거나 합치는 일은 임의로 하지 말고 오디오에게 먼저 제안하세요.

---

## 4. 로컬 실행 / 테스트

### juru-marble (메인 클라이언트 + 임시 Node 서버)
준비물: **Node.js 20+**, Chrome/Edge. 설치할 패키지 없음.
```bash
cd apps/juru-marble
npm start                 # http://localhost:3000  (PORT=8080 npm start 로 포트 변경)
npm test                  # 4인·5인 풀게임 자동 테스트
npm run test:reconnect    # 끊김·재접속·방장 위임 테스트
npm run build:standalone  # 서버를 브라우저 안에서 돌리는 단일 HTML 체험판 → dist/ (커밋하지 않음)
```
혼자 테스트: 방 만들기 → 대기실에서 **🤖 봇 추가** → 시작.

### PR #1 머지 후 (Cloudflare 서버)
```bash
npm install               # 저장소 루트에서
npm run dev               # wrangler dev(8787) + vite(5173)
npm test                  # vitest
npm run smoke             # 봇 스모크 테스트
```

---

## 5. 코드 규칙

- **서버 권한 원칙**: 주사위·이동·코인·점수·순위는 서버(`server/`)가 결정하고, 클라이언트는 입력 전송과 연출만 합니다. 클라이언트에서 결과를 계산해 서버에 보내는 구조를 만들지 마세요.
- **밸런스 수치는 `shared/config.js` 한 곳에**. 코드에 숫자를 하드코딩하지 않습니다.
- **맵은 `shared/board-data.json`** (노드 그래프). 마을 장식은 노드 좌표 기준 자동 배치됩니다.
- **미니게임 추가** = `server/minigames/<이름>.js`(서버 판정 + 봇) + `server/minigames/index.js` 등록 + `shared/defs.js` 설명 + `client/js/minigames.js` 화면. 동점은 보조 점수 → 서버 추첨 순으로 정확한 순위를 내야 합니다. 새 미니게임도 `npm test` 의 풀게임에 자동 포함되는지 확인하세요.
- **네트워크 경계**: 클라이언트는 `client/js/net.js`(`Net` 클래스: `on`/`send`/`connect`) 하나로만 서버와 통신합니다. `net-local.js` 는 같은 인터페이스로 서버를 브라우저 안에서 돌립니다. Cloudflare 연결도 이 인터페이스를 유지한 채 접속 주소·프로토콜만 바꾸는 방향으로 합니다.
- 서버의 `RoomManager.onConnection(conn)` 은 `conn.send(str)`, `conn.close()`, `conn.on('message'|'close')` 만 쓰므로 Durable Object 의 WebSocket 으로 감싸기 쉽습니다.
- 모듈은 ES Modules(`import`/`export`), 외부 라이브러리 추가는 이유를 설명하고 오디오 승인을 받은 뒤 넣습니다.
- UI 텍스트·주석은 한국어.
- 방송 노출 주의: 방 코드·개인 정보가 화면에 그대로 나오지 않게 (설정의 "방 코드 숨기기" 유지).

### SOOP 연동 작업 규칙
- SOOP 로그인(OAuth)·Open API·Chat SDK·후원 연동을 다루는 작업은 **시작 전에 [`docs/SOOP_Developers_Guide.md`](SOOP_Developers_Guide.md) 를 먼저 끝까지 읽고** 그 내용(엔드포인트, Scope, 토큰 흐름, 주의사항)을 따릅니다.
- **`client_secret` 은 서버 측에서만** 사용합니다 (Cloudflare Worker secret / 로컬은 `.dev.vars`). 브라우저 클라이언트 코드, 저장소, 로그, 화면에 절대 노출하지 않습니다.
- 실제 Client ID/Secret·토큰은 커밋하지 않습니다. 예시에는 `XXXX` 같은 자리표시자만 씁니다.

---

## 6. 역할 분담 (누가 어디를 맡는가)

| 영역 | 담당 | 비고 |
|---|---|---|
| **전체 디렉팅** (게임의 비주얼·연출·톤앤매너·분위기 등 전체 방향) + 아트 / 3D 에셋 (Blender, glTF/GLB) | **아트 디렉터** | 무엇이 어떻게 보이고 느껴져야 하는지는 아트 디렉터가 결정합니다. 에셋 제작·스타일도 아트 디렉터 몫 |
| **기획 + 기술** (게임 규칙·밸런스·미니게임 설계, 기술 스택·아키텍처·서버, 우선순위, 개발 검수) | **오디오 (AudioAudio)** | 규칙·기술 결정, 개발 검수, 큰 충돌 판단 |
| 개발 구현·통합 (클라이언트·서버·멀티플레이·미니게임·SOOP 연동) | **개발 쪽 Claude 작업자들** (주루마블 메인 클라이언트를 만든 공동 작업자의 Claude 포함) | 위 두 사람의 결정을 구현. 에셋 로더 연결, 성능, 테스트 |

- 디렉팅(비주얼·연출·분위기)에 관한 판단은 아트 디렉터에게, 기획·기술에 관한 판단은 오디오에게 확인합니다. 둘에 걸치는 문제는 두 사람 모두에게 알립니다.
- 개발 쪽은 에셋의 모양·색·스타일이나 연출 방향을 임의로 바꾸지 마세요. 필요한 에셋·연출은 아트 디렉터에게 요청합니다. 간단한 충돌에서는 아트 쪽 변경이 우선입니다 (2장).
- 에셋 파일도 `main` 에 `art:` 커밋으로 올리고, 규칙(파일명, 머티리얼 이름 등)은 PR #1 머지 후 `docs/ASSETS.md` 를 따릅니다.
- 캐릭터 교체 지점: `shared/defs.js` 의 `CHARACTERS[].modelUrl`, `client/js/characters.js` 의 `Character` 인터페이스(`root`, `setAnim(name)`, `update(dt)`).

---

## 7. 로드맵 (대략)

1. ✅ 메인 클라이언트(juru-marble) 저장소 반영 — 임시 Node 서버로 완전 동작
2. ⏳ PR #1: Cloudflare Workers + Durable Objects 서버 프로토타입
3. ⏭ 게임 로직(room/game/minigames)을 Cloudflare Durable Objects 로 이식 → juru-marble 클라이언트가 Cloudflare 서버로 멀티플레이 접속 → 이식 완료 후 Node 서버 정리
4. ⏭ 미니게임 10종으로 확장, 3D 미니게임 무대
5. ⏭ SOOP 후원·로그인 연동
6. ⏭ 아트 에셋(GLB) 적용

작업을 시작하기 전에 어느 항목을 맡을지 확인하고 (기획·기술은 오디오, 디렉팅·아트는 아트 디렉터), 커밋 하나에는 하나의 목적만 담아 주세요.
