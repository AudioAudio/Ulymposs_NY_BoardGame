# 포세르키돈 v1 (POSERKIDON) — ArtTune v1 게임 적용 개발 검수

- 대상: 아트 AI `JuruMarble_Poserkidon_ArtTune_v1.zip` (전달 브랜치 `art/poserkidon-v1-arttune-handoff`, 커밋 `e718ad2`, 저장소 경로 `apps/juru-marble/art-src/characters/poserkidon/ArtTune_v1/`)
- 검수일: 2026-12-04 · 검수: 개발 쪽 Claude · 기획: 오디오
- 캡처: [`screenshots/`](screenshots/) (1280×720 헤드리스 Chromium, SwiftShader 소프트웨어 렌더, `npm run offline` 로컬 서버 http://localhost:8787)
- 상태: 작업 브랜치에만 반영. **main 반영·운영 배포는 별도 승인 전까지 보류**

## 1. 적용 내용

| 항목 | 내용 |
|---|---|
| 캐릭터 키 | `poserkidon` (이름 `포세르키돈`) — `shared/defs.js` `CHARACTERS.poserkidon`, 대체 도형 색 `client/js/characters.js` `SPECIES.poserkidon` |
| 런타임 메시 | ZIP `Runtime/poserkidon.json` 을 **그대로 복사** (juru-mesh-2, 파트 1개, 재변환·재중심화 없음) |
| 텍스처 | ZIP `Runtime/poserkidon_basecolor.jpg` 그대로 (1024², 278,671 bytes) |
| 무결성 | 두 파일 SHA-256 이 `QA_ARTTUNE.json` 의 `runtime_sha256` 과 일치 (`de1be70a…` / `d1f8f562…`) |
| 실측 | 삼각형 7,900 · 정점 6,472 · 파트 1 (아트 실측과 동일) |
| 피벗·방향 | 범위 x −0.563~0.575 · y 0.000~1.900 · z −0.570~0.471. 발판 하단 중앙 원점, +Y 위, +Z 정면, 높이 1.9 유지 |
| 셰이더 | `Shader/Poserkidon_Preset.js` 의 `SOFT_CLAY_V1_POSERKIDON` 을 **납품값 그대로** `client/js/shaders/soft-clay-v1.js` 에 추가, `CHARACTER_SHADERS.poserkidon` 연결. 다른 프리셋·공통 GLSL·낮밤 보정 변경 없음 |
| 초상화 | 오디오가 준 일러스트(360×622)에서 얼굴을 잘라 `poserkidon_portrait.jpg` (256², 24KB, 기획 요청 2026-12-04). 원본은 `art-src/characters/poserkidon/Poserkidon_portrait_illustration.png` |

### 같은 작업에서 함께 바꾼 것 (기획 요청 2026-12-04)

- **동물 캐릭터 제거**: 고양이·강아지·토끼·곰에 `hidden: true` (햄스터·써파이스토스 v1 과 같은 방식). 정의·모델 파일은 저장소에 남기고 선택·봇 배정에서만 뺌.
- 선택 가능한 캐릭터: **제울스 · 써파이스토스 · 묵아레스 · 아르테미스정 · 포세르키돈 (5종)** = 현재 최대 인원(`maxPlayers: 5`)과 같음. 5명이 모두 다른 캐릭터를 가짐.
- 저장된 선택·기본값이 고양이였던 사람은 첫 번째 선택 가능 캐릭터(제울스)로 바뀜 (`client/js/ui.js`). 서버의 "알 수 없는 플레이어" 대체 캐릭터도 같은 규칙 (`server/game.js`).
- `npm run asset-report`: 숨긴 캐릭터에 `(숨김)` 표시, 장면 합계는 선택 가능한 캐릭터 중 가장 무거운 것 × 6명으로 계산 → 캐릭터 47,898 (예산 48,000 이내), 장면 260,808 / 300,000.
- ⚠️ **인원을 6명으로 늘리면 캐릭터가 1명 모자랍니다** (지금 5종). 인원 규칙을 바꿀 때 같이 결정해야 함.

```js
// SOFT_CLAY_V1_POSERKIDON (납품값 그대로)
shadingMix: 1, ambK: 0.79, sunK: 0.25, toonAmt: 0.08, bands: 3, th: 0.12, soft: 0.22, wrap: 0.45,
shadowColor: '#BFC0DC', shadowStr: 0.10, rimK: 0.045, rimPow: 3.2, rimColor: '#FFF3ED', rimLitOnly: true,
outline: 0, outlineColor: '#4a2c2a', texBright: 1.02, texSat: 0.91,
sunAz: -30, sunEl: 50, sun: '#FFF1DA', sky: '#F3F6FF', ground: '#EFE1E5'
```

## 2. 검수 항목별 결과

| 요청 항목 | 결과 | 캡처 |
|---|---|---|
| 은보라색 머리 | 근접·추적 모두 머리가 크고 풍성하게 읽힘. 다만 **은빛(차가운 흰 라벤더)보다 분홍 라벤더**로 보임 — 3장 색 비교 참고. 파랑·분홍 브릿지는 근접에서 선명 | `03`, `04`, `05`, `11` |
| 청록색 옷 | 치마·고름 청록은 낮·밤 모두 진하게 읽힘. 일러스트보다 **초록 쪽·회색 쪽**(채도 낮음). 비늘 무늬는 근접에서 무지개빛 유지 | `03`, `05`, `11` |
| 금색 삼지창 | 일러스트와 거의 같은 금색. 추적 거리에서도 세 갈래가 보임 | `03`, `07`, `08` |
| 파란 물구슬 | 왼손 물구슬 파랑 선명, 밤에도 가장 먼저 읽히는 포인트 | `03`, `04`, `07` |
| 낮·밤 | 밤 `night × env` 보정 정상, 얼굴·머리 색 탁해지지 않음 | `02`, `03`, `06` |
| 보드 추적 | 기본·2배 확대 모두 실루엣(왕관·큰 머리·삼지창) 구분됨 | `07`, `08` |
| 발판 접촉 | 발판 밑면이 땅에 닿고 파묻힘·뜸 없음 | `09` |
| 다른 캐릭터와 크기 | 5명 라인업에서 키·머리 크기 비슷 | `01`, `02` |
| UI | 캐릭터 선택(5명), HUD 초상화 정상 | `10` |

## 3. 일러스트 대비 색 비교 (아르테미스정 때 교훈)

같은 위치를 일러스트와 게임 근접 화면에서 평균색으로 잼 (빨간 상자 — `11_color_compare_illust_game.jpg`). 셰이더를 끈 화면(`?shader=flat`)이 셰이더 켠 화면과 거의 같아서, **차이는 셰이더가 아니라 텍스처 색**입니다.

| 부위 | 일러스트 | 게임 (전용 Soft Clay) | 게임 (셰이더 끔) | 판단 |
|---|---|---|---|---|
| 머리 (옆머리) | `#B495B1` H306 S0.17 | `#D8ACB9` H343 S0.20 | `#DAB2B7` H352 S0.18 | **분홍 쪽으로 이동** |
| 머리 (앞머리) | `#C4D5EC` H215 S0.17 | `#C49DBA` H317 S0.20 | `#D0AFCD` H306 S0.16 | **차가운 은빛 → 분홍 라벤더** (가장 큰 차이) |
| 저고리 소매 | `#FCD192` H36 S0.42 V0.99 | `#EBB47C` H30 S0.47 V0.93 | `#E9B77A` H33 S0.47 V0.92 | 약간 주황·어두움 (아르테미스정보다 작음) |
| 치마 청록 | `#4C6978` H201 S0.37 | `#596868` H180 S0.15 | `#4A6666` H181 S0.28 | 파란 청록 → **초록·회색 청록** |
| 삼지창 금색 | `#DA963A` H34 S0.73 | `#DB8D2F` H33 S0.78 | `#E29631` H34 S0.78 | 일치 |
| 발판 윗단 | `#C0DCE3` H192 S0.15 | `#83A594` H151 S0.20 | `#7EA995` H152 S0.26 | 연하늘 민트 → **세이지(초록) 쪽, 더 어두움** |

- 납품 미리보기(`Preview/ArtTune/front_DayNight.png`)도 같은 분홍 머리라 게임 적용 오류는 아님.
- 수정이 필요하다고 보면 아트 AI 에게 Base Color 색 보정(ColorFix)을 요청 — 붙여 넣을 프롬프트: `/mnt/project-files/characters/poserkidon-v1/ART_AI_PROMPT_POSERKIDON_COLORFIX.md`. 셰이더 `texSat`·색조로 덮는 방법은 다른 부위까지 같이 바뀌어 권하지 않음.

## 4. 정점 6,472개 (기준 6,000 초과 472) — 최적화 판단

**지금 최적화하지 않고 적용해도 됨** (예외로 기록).

- 삼각형 7,900 은 상한 8,000 이내, 파트 1·텍스처 1장도 기준 충족. 정점 초과는 UV 이음새 때문이며 형태 문제는 아님.
- 이미 운영 중인 제울스(9,356), 써파이스토스 ver.2(8,947)보다 정점이 적음. 6명 기준 최악의 경우에도 영향은 정점 수천 개·수십 KB 수준으로 프레임에 의미 있는 차이 없음.
- 최적화(UV 섬 병합으로 정점 축소)를 하면 텍스처를 다시 구워야 해서, 위 3장의 색 보정을 요청할 때 **같이 하는 편이 효율적**. 색 보정을 안 하면 그대로 둬도 됨.

## 5. 테스트

- `npm run asset-report` — 포세르키돈: 외부 모델, 삼각형 7,900, 드로우콜 1, 텍스처 1장 (1024px), 영상 메모리 5.3MB, 파일 847KB. 장면 합계 260,808 / 300,000.
- `npm run check` (sim · reconnect · offline · Cloudflare) 모두 통과.
- 솔로 플레이: 내 캐릭터 포세르키돈 + 봇 3명이 제울스·써파이스토스·묵아레스로 배정됨 (동물 캐릭터 안 나옴).

---

## 6. ColorFix v1 (2026-12-04) — Base Color 교체 검수

- 대상: `JuruMarble_Poserkidon_ColorFix_v1.zip` (전달 브랜치 `art/poserkidon-v1-colorfix-handoff`, 커밋 `c47af00`)
- 적용: `Runtime/poserkidon_basecolor.jpg` 만 교체. 메시·UV·`SOFT_CLAY_V1_POSERKIDON` 그대로 (메시 sha `de1be70a…` 동일)
- 확인: 1024×1024, **299,083 B**, SHA-256 `b7c2eb82…` = `QA_COLORFIX.json` 일치. 350KB 예산 이내
- 마스크 밖 변화: `Masks/ColorFix_Mask.png` (4개 색 영역)를 JPEG 16px 블록 단위로 넓힌 밖에서 최대 차이 8/255, 4 넘는 픽셀 140개 → **의도치 않은 변화 없음** (JPEG 재압축 잡음 수준). 삼지창·물구슬·왕관·비늘·얼굴·눈·발판 아래 띠 모두 캡처에서 그대로
- 캡처: [`colorfix/`](colorfix/) — 같은 카메라로 원화 · 보정 전 · 보정 후 (낮/밤 × 정면/사선/뒤), 보드 추적, 경계 확대, 텍스처 차이

| 부위 (낮 정면 평균색) | 원화 | 보정 전 | 보정 후 | 판단 |
|---|---|---|---|---|
| 앞머리 | `#C4D5EC` H215 S0.17 | `#CCA4C2` H315 | `#BCBCCC` H239 S0.08 | **은빛으로 바뀜** (원화보다 약간 회색) |
| 브릿지 (파랑·분홍) | — | 선명 | 선명, 그대로 | 유지 |
| 저고리 소매 | `#FCD192` H36 S0.42 | `#E7B07B` H30 S0.46 | `#E6B886` H31 S0.42 | 덜 주황해짐 (작은 차이) |
| 치마 청록 | `#4C6978` H201 | `#5B6969` H180 | `#596A70` H195 | 파란 청록으로 |
| 삼지창 금색 | `#DA963A` | `#DB8D33` | `#DB8E35` | 변화 없음 |
| 발판 윗단 | `#C0DCE3` H192 | `#83A494` H151 | `#C3DBE0` H190 | **원화와 거의 같음** |

**남은 문제 (근접에서만 보임, 보드 추적 거리에서는 안 보임)**

1. 머리카락 UV 경계를 따라 **가는 분홍 선** — 앞머리·뒷머리 근접에서 보임. 보정 마스크가 UV 섬 가장자리 몇 픽셀을 덜 덮은 것으로 보임 (`19_colorfix_seams_zoom.jpg`).
2. 발판 윗단에 **옅은 사각 경계선**, 금색 꼬리 장식 둘레에 **회청색 얼룩** — 근접·뒤에서 보임.

판단: 전체 인상은 원화에 크게 가까워져 **적용 권장**. 위 2건은 결과 화면·근접 연출에서 눈에 띌 수 있어 ColorFix v2 요청. 기획 결정(2026-12-04 06:40): 발판은 ArtTune v1 으로 원복 + 머리 경계 정리 (프롬프트: `/mnt/project-files/characters/poserkidon-v1/colorfix-v1/ART_AI_PROMPT_POSERKIDON_COLORFIX_v2.md`).

---

## 7. ColorFix v2 (2026-12-04) — 발판 원복 + 머리 경계 정리 검수

- 대상: `JuruMarble_Poserkidon_ColorFix_v2.zip` (전달 브랜치 `art/poserkidon-v1-colorfix-v2-handoff`, 커밋 `467783a`)
- 적용: `Runtime/poserkidon_basecolor.jpg` 만 교체. 메시·UV·`SOFT_CLAY_V1_POSERKIDON` 그대로
- 확인: 1024×1024, **295,797 B**, SHA-256 `b722988f…` = `QA_COLORFIX_v2.json` 일치
- 캡처: [`colorfix-v2/`](colorfix-v2/) — 같은 카메라로 원화 · ArtTune v1 · ColorFix v1 · ColorFix v2 (낮/밤 × 정면/사선/뒤), 근접 확대, 보드 추적

| 확인 항목 | 결과 |
|---|---|
| 발판 윗단·금장식 둘레 | 텍스처에서 ColorFix v1 발판 마스크 영역이 ArtTune v1 과 **최대 1/255 차이** (사실상 동일). 근접 캡처에서도 ArtTune v1 과 같은 세이지 발판, 사각 경계선·회청색 얼룩 없어짐 |
| 앞머리 분홍 경계 | 근접에서 거의 안 보임 (v1 의 가는 분홍 선 사라짐) |
| 뒷머리 분홍 경계 | 근접에서 아주 옅은 흔적이 몇 군데 남음 (아트 AI QA 메모와 같음). 일반 보드 거리·2배 확대에서는 안 보임 |
| 머리·치마·고름·저고리 색 | ColorFix v1 과 같음 (머리 영역 평균 차이 1/255, 치마·저고리 0) |
| 그 밖의 변화 | 발판·머리 외 변경 픽셀은 모두 머리 UV 섬에서 24px 안쪽 (경계 패딩). 삼지창·물구슬·왕관·비늘·얼굴·눈·발판 아래 띠 그대로 |

판단: **적용 권장.** 뒷머리 옅은 흔적은 결과 화면 근접에서도 눈에 띄지 않는 수준이라 추가 요청은 필요 없다고 봄.

## SkinTone Candidate01 교체 (2026-12-04)

- 새로 생성한 모델(새 메시·UV + 새 텍스처). 원본: `art-src/characters/poserkidon/SkinTone_Candidate01/` (README 참고).
- 런타임: `poserkidon.json` 471,050 B (7,900 tris, SHA-256 `926db78c…`), `poserkidon_basecolor.jpg` 284,752 B (`624e0b75…` = QA_REPORT). 런타임 합계 883,970 → 755,802 B. 초상화·셰이더 프리셋 그대로.
- 게임 내 A/B (노드 7 보드 카메라, Soft Clay 낮·밤): 볼 S0.36→0.23 V≈0.91, 밤 V0.45(묵아레스 0.44). 머리 청회색 → 핑크라벤더, 왕관 금 주황 → 연노랑, 저고리·치마 원화 쪽. 발판 세이지 → 연민트(ColorFix v2 의 발판 원복 결정과 다르지만 기획 승인). 치마 앞 작은 베이지 얼룩은 보드 거리에서 거의 안 보임. 결과: `/mnt/project-files/characters/poserkidon-v1/skintone-candidate01/`.
- 기획 승인 2026-12-04 13:05 UTC.
