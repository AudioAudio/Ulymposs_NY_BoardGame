# 엔쥬니소스 v1 (ENJUNISOS) — ArtTune v1 게임 적용 개발 검수

- 대상: 아트 AI `JuruMarble_Enjunisos_ArtTune_v1.zip` (전달 브랜치 `art/enjunisos-v1-arttune-handoff`, 커밋 `6cbeab7`, 저장소 경로 `apps/juru-marble/art-src/characters/enjunisos/ArtTune_v1/`)
- 검수일: 2026-12-04 · 검수: 개발 쪽 Claude · 기획: 오디오
- 캡처: [`screenshots/`](screenshots/) (1280×720 헤드리스 Chromium, SwiftShader 소프트웨어 렌더, `npm run offline` 로컬 서버 http://localhost:8787)
- 상태: 작업 브랜치에만 반영. **main 반영·운영 배포는 별도 승인 전까지 보류**

## 1. 적용 내용

| 항목 | 내용 |
|---|---|
| 캐릭터 키 | `enjunisos` (이름 `엔쥬니소스`) — `shared/defs.js` `CHARACTERS.enjunisos`, 대체 도형 색 `client/js/characters.js` `SPECIES.enjunisos` |
| 런타임 메시 | ZIP `Runtime/enjunisos.json` 을 **그대로 복사** (juru-mesh-2, 파트 1개, 재변환·재중심화 없음) |
| 텍스처 | ZIP `Runtime/enjunisos_basecolor.jpg` 그대로 (1024², 316,706 bytes) |
| 무결성 | 두 파일 SHA-256 이 `QA_ARTTUNE.json` 의 `runtime_sha256` 과 일치 (`bbfb9066…` / `47b6e206…`) |
| 실측 | 삼각형 7,900 · 정점 6,591 · 파트 1 (아트 실측과 동일) |
| 피벗·방향 | 범위 x −0.548~0.595 · y 0.000~1.900 · z −0.525~0.465. 발판 하단 중앙 원점, +Y 위, +Z 정면, 높이 1.9 유지 |
| 셰이더 | `Shader/Enjunisos_Preset.js` 의 `SOFT_CLAY_V1_ENJUNISOS` 를 **납품값 그대로** `client/js/shaders/soft-clay-v1.js` 에 추가, `CHARACTER_SHADERS.enjunisos` 연결. 다른 프리셋·공통 GLSL·낮밤 보정 변경 없음 |
| 초상화 | 일러스트가 아직 없어 **게임 화면에서 렌더한 얼굴**로 `enjunisos_portrait.jpg` (256², 15KB) 임시 제작 (`12_portrait_render.jpg`). 기획 일러스트가 오면 포세르키돈처럼 얼굴 크롭으로 교체 |
| 선택 가능 캐릭터 | 제울스 · 써파이스토스 · 묵아레스 · 아르테미스정 · 포세르키돈 · **엔쥬니소스 (6종)**. 최대 인원 `maxPlayers: 5` 는 그대로 (인원 규칙은 기획 결정 사항) |

```js
// SOFT_CLAY_V1_ENJUNISOS (납품값 그대로)
shadingMix: 1, ambK: 0.79, sunK: 0.24, toonAmt: 0.08, bands: 3, th: 0.12, soft: 0.22, wrap: 0.46,
shadowColor: '#C7B0C5', shadowStr: 0.10, rimK: 0.045, rimPow: 3.2, rimColor: '#FFF3ED', rimLitOnly: true,
outline: 0, outlineColor: '#4a2c2a', texBright: 1.025, texSat: 0.91,
sunAz: -30, sunEl: 50, sun: '#FFF1DA', sky: '#FAF4FC', ground: '#F1DEDF'
```

## 2. 검수 항목별 결과 (제울스·묵아레스와 나란히)

| 요청 항목 | 결과 | 캡처 |
|---|---|---|
| 밝은 머리 | 근접·추적 모두 연분홍빛 흰 머리가 크고 풍성하게 읽힘. 낮에는 제울스·묵아레스 사이에서 가장 밝은 머리, 밤에도 회색으로 죽지 않고 연보라빛으로 남음. 뒷머리 웨이브 덩어리도 뒷모습에서 깔끔 | `03`, `04`, `05`, `06`, `07` |
| 볼 | 근접 얼굴에서 볼터치 보임 (낮 선명, 밤 약하게). 추적 거리에서는 거의 안 보임 — 다른 캐릭터와 같은 수준 | `05` |
| 보라색 치마 | 짙은 자두·와인 보라로 읽힘. 묵아레스의 빨강 치마와 나란히 둬도 구분됨. 밤에는 꽤 어두워지지만 금 포도덩굴 무늬가 남아 형태 유지 | `03`, `04` |
| 금장식 | 포도잎 관·지팡이·치마·발판의 금 무늬가 낮·밤 모두 선명. 지팡이 리본(자홍)도 포인트로 잘 읽힘 | `03`, `04`, `05` |
| 발판 | 자주·분홍 발판 + 금 포도 무늬. 밑면이 땅에 닿고 파묻힘·뜸 없음 | `10` |
| 낮·밤 | 밤 `night × env` 보정 정상, 얼굴·머리 색 탁해지지 않음 | `02`, `04`, `07` |
| 보드 추적 | 기본·2배 확대 모두 실루엣(큰 웨이브 머리·잎 관·지팡이) 구분됨. 기본 거리에서도 세 캐릭터 중 머리색으로 바로 찾을 수 있음 | `08`, `09` |
| 다른 캐릭터와 크기 | 6명 라인업에서 키·머리 크기 비슷 | `01`, `02` |
| UI | 캐릭터 선택(6종), 메뉴·HUD 초상화 정상. 솔로 플레이에서 봇 3명은 제울스·써파이스토스·묵아레스 배정 | `11` |

- 납품 미리보기 `Preview/ArtTune/front_DayNight.png` 오른쪽 열(전용값)과 게임 화면 색이 같음 → 게임 적용 오류 없음.
- 일러스트가 없어 **일러스트 대비 색 비교는 못 함** (아르테미스정·포세르키돈은 여기서 텍스처 색 차이가 나왔음). 일러스트가 오면 같은 방법으로 비교 예정.

## 3. 정점 6,591개 (기준 6,000 초과 591) — 최적화 판단

**지금 최적화하지 않고 적용해도 됨** (예외로 기록).

- 삼각형 7,900 은 상한 8,000 이내, 파트 1·텍스처 1장·드로우콜 1회 모두 기준 충족. 정점 초과는 UV 이음새 때문이며 형태 문제 아님.
- 포세르키돈(6,472) 예외 허용과 같은 수준이고, 이미 운영 중인 제울스(9,356)·써파이스토스 ver.2(8,947)보다 정점이 적음. 6명이 모두 나와도 영향은 정점 수천 개·수십 KB 수준으로 프레임에 의미 있는 차이 없음.
- 최적화(UV 섬 병합으로 정점 축소)는 텍스처를 다시 구워야 하므로, 나중에 색 보정 등으로 텍스처를 다시 만들 일이 생기면 **그때 같이** 하는 편이 효율적.

## 4. 테스트

- `npm run asset-report` — 엔쥬니소스: 외부 모델, 삼각형 7,900, 드로우콜 1, 텍스처 1장 (1024px), 영상 메모리 5.3MB, 파일 892KB. 장면 합계 260,808 / 300,000 (캐릭터 47,898 / 48,000, 변화 없음).
- `npm run check` (sim · reconnect · offline · Cloudflare) 모두 통과.
- 미실행: 실제 GPU 에서의 FPS 측정, 6명 동시 플레이(규칙상 최대 5명).

## SkinTone Candidate01 교체 (2026-12-04)

- 새로 생성한 모델(새 메시·UV + 새 텍스처). 원본: `art-src/characters/enjunisos/SkinTone_Candidate01/` (README 참고).
- 런타임: `enjunisos.json` 478,092 B (7,900 tris), `enjunisos_basecolor.jpg` 299,560 B (`d85bee6e…` = QA_REPORT). 런타임 합계 912,962 → 777,652 B. 초상화·셰이더 프리셋(`SOFT_CLAY_V1_ENJUNISOS`) 그대로.
- 게임 내 A/B (노드 7 보드 카메라, Soft Clay 낮·밤): 볼 V0.92 그대로·채도 0.41→0.34, 손 채도 0.40→0.28. SkinTone v1 의 얼굴 경계선 없음. 치마 와인 `#620E3F` → 밝은 보라 `#8D3A78`(기획 채택). 뒷머리 더 굵고 각짐, 자수·포도 장식 배치 약간 다름. 결과: `/mnt/project-files/characters/enjunisos-v1/skintone-candidate01/`.
- 기획 확정 2026-12-04 13:57 UTC.
- 초상화: 기획이 준 일러스트(`art-src/characters/enjunisos/Enjunisos_portrait_illustration.png`, 251×409)의 얼굴 크롭으로 교체 — `enjunisos_portrait.jpg` 256², 23,079 B (다른 캐릭터와 같은 형식). 이 일러스트를 엔쥬니소스 원화로 사용 (2026-12-04 14:12 UTC).
