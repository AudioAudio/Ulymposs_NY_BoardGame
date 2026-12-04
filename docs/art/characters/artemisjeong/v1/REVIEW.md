# 아르테미스정 v1 (ARTEMISJEONG) — ArtTune v1 게임 적용 개발 검수

- 대상: 아트 AI `JuruMarble_ArtemisJeong_ArtTune_v1.zip` (전달 브랜치 `art/artemisjeong-v1-arttune-handoff`, 커밋 `09b0a5f`, 저장소 경로 `apps/juru-marble/art-src/characters/artemisjeong/ArtTune_v1/`)
- 검수일: 2026-12-04 · 검수: 개발 쪽 Claude · 기획: 오디오
- 캡처: [`screenshots/`](screenshots/) (1600×900 헤드리스 Chromium, SwiftShader 소프트웨어 렌더, `npm run offline` 로컬 서버 http://localhost:8787)
- 상태: 작업 브랜치에만 반영. **main 반영·운영 배포는 별도 승인 전까지 보류**

## 1. 적용 내용

| 항목 | 내용 |
|---|---|
| 캐릭터 키 | `artemisjeong` (이름 `아르테미스정`) — `shared/defs.js` `CHARACTERS.artemisjeong`, 대체 도형 색 `client/js/characters.js` `SPECIES.artemisjeong` |
| 런타임 메시 | ZIP `Runtime/artemisjeong.json` 을 **그대로 복사** (juru-mesh-2, 파트 1개, 재변환·재중심화 없음) |
| 텍스처 | ZIP `Runtime/artemisjeong_basecolor.jpg` 그대로 (1024², 228,606 bytes) |
| 무결성 | 두 파일 SHA-256 이 `QA_ARTTUNE.json` 의 `runtime_sha256` 과 일치 (`b1e940be…` / `0f7b3fe9…`) |
| 피벗·방향 | 범위 x −0.546~0.590 · y 0.000~1.900 · z −0.457~0.453. 발판 하단 중앙 원점, +Y 위, +Z 정면, 발판 포함 높이 1.9 유지 |
| 셰이더 | `Shader/ArtemisJeong_Preset.js` 의 `SOFT_CLAY_V1_ARTEMISJEONG` 을 **납품값 그대로** `client/js/shaders/soft-clay-v1.js` 에 추가, `CHARACTER_SHADERS.artemisjeong` 연결. 다른 프리셋·공통 GLSL·낮밤 보정 변경 없음 |
| 초상화 | 오디오가 준 일러스트(1122×1402)에서 얼굴을 잘라 `artemisjeong_portrait.jpg` (256², 23KB, 기획 요청 2026-12-04). 원본은 `art-src/characters/artemisjeong/ArtemisJeong_portrait_illustration.png` |
| 원본 | 일러스트는 위 경로, ZIP 은 전달 커밋 그대로 `art-src/characters/artemisjeong/ArtTune_v1/` 에 보존 (게임은 읽지 않음) |

선택 가능한 캐릭터: 고양이 · 강아지 · 토끼 · 곰 · 제울스 · 써파이스토스 · 묵아레스 · 아르테미스정 (8종)

```js
// SOFT_CLAY_V1_ARTEMISJEONG (납품값 그대로)
shadingMix: 1, ambK: 0.80, sunK: 0.25, toonAmt: 0.08, bands: 3, th: 0.12, soft: 0.22, wrap: 0.43,
shadowColor: '#C3AEB8', shadowStr: 0.10, rimK: 0.045, rimPow: 3.2, rimColor: '#FFF3ED', rimLitOnly: true,
outline: 0, outlineColor: '#4a2c2a', texBright: 1.02, texSat: 0.90,
sunAz: -30, sunEl: 50, sun: '#FFF1DA', sky: '#FFF7F4', ground: '#EEDCD9'
```

## 2. 검수 항목별 결과

캡처 `01`·`02`·`07`·`08` 의 비교 순서: 라인업은 왼쪽부터 **제울스 · 묵아레스 · 아르테미스정**, 보드 추적은 한 칸에 세 명.

| 요청 항목 | 결과 | 캡처 |
|---|---|---|
| 안경 너머 붉은 눈 | 근접·얼굴 확대에서 검은 팔각 안경테 안의 붉은 눈 선명. 밤에도 붉은 눈이 가장 먼저 읽힘. 보드 추적 거리에서는 안경테가 먼저 보이고 눈은 작은 붉은 점 정도 | `03`, `04`, `08` |
| 아이보리 저고리 | 낮에 밝게 읽히지만 **아이보리보다 살구(연주황) 쪽**으로 보임. 흰 깃·동정만 아이보리/흰색. ZIP 미리보기 오른쪽 열도 같은 색이라 셰이더가 아니라 텍스처 색 그대로임. 밤엔 갈색 치마와 대비 유지 | `03`, `04` |
| 활시위 | 근접에서 활 몸체(연분홍)와 가는 시위 모두 보임. 보드 추적 거리에서는 활 몸체만 읽히고 시위는 거의 안 보임 (선이 1픽셀 미만) | `03`, `08` |
| 발판 접촉 | 발판 밑면이 땅에 닿고 파묻힘·뜸 없음. 칸 위(+0.32)에서도 정상 | `07`, `09` |
| 4방향 | 정면·좌·우·후면 낮/밤 정상. 양갈래 머리·리본 끈·하트 바보털 깨짐 없음 | `05`, `06` |
| 선택창·대기실·HUD | 초상화 표시, 선택·배정·게임 시작 정상. 이름 6글자라 선택창·대기실 칸에서 두 줄로 줄바꿈 (써파이스토스와 같은 모양) | `10` |
| 전용값 | 납품 프리셋 적용 상태로 전 캡처 촬영. ZIP `Preview/ArtTune/` 오른쪽 열과 색감 일치 | 전체 |

### 머리 크기·발판 폭 비교 (요청 3)

| | 제울스 | 묵아레스 | 아르테미스정 |
|---|---:|---:|---:|
| 전체 높이 (발판 포함) | 1.9 | 1.9 | 1.9 |
| 발판 바닥 폭 × 깊이 | 1.06 × 1.01 | 0.98 × 0.97 | **0.97 × 0.87** |
| 맨 위 장식 | 머리카락 | 베레모 | **하트 바보털 약 0.2** |

- 발판 폭은 묵아레스와 거의 같고 제울스보다 약 8% 좁음. 깊이는 0.87 로 셋 중 가장 얕음(앞뒤로 납작한 타원). 보드 칸 위에서는 차이 안 느껴짐.
- **머리 본체가 제울스보다 눈에 띄게 작음** (라인업 캡처 눈대중으로 얼굴 폭 약 70~75%). 1.9 높이 안에 하트 바보털이 약 0.2 를 차지해서 머리·몸이 전체적으로 작게 맞춰진 것으로 보임. 묵아레스와는 비슷하거나 약간 작음.
- 판단: 나란히 근접 비교(`01`)에서는 보이지만, **보드 추적 시점(`07`, `08`)에서는 두드러지지 않음**. 게임 진행에 문제 없는 수준이라 적용은 그대로 두고, 맞출지 여부는 아트 디렉터 판단으로 넘김 (아트 AI 요청문 준비해 둠).

## 3. 수치 (QA_ARTTUNE.json 대조)

| 항목 | 기준 (QA_ARTTUNE) | 실측 | |
|---|---:|---:|---|
| 삼각형 | 7,900 | 7,900 (`idx` 23,700) | ✅ |
| 정점 | 5,995 | 5,995 | ✅ |
| 파트 | 1 | 1 | ✅ |
| 드로우콜 | 1 | 1 (asset-report) | ✅ |
| Base Color | 1024×1024 JPG 228,606 B | 1024×1024 JPG 228,606 B | ✅ |
| 런타임 합계 | 780,721 B | 552,115 + 228,606 = 780,721 B | ✅ |
| SHA-256 | b1e940be… / 0f7b3fe9… | 동일 | ✅ |

예산(docs/art/ASSET_BUDGET.md): 삼각형 8,000 이하 ✅, 정점 권장 6,000 이내 ✅, 파트 1 ✅, 텍스처 350KB 이하 ✅. 영상 메모리 약 5.3MB.

## 4. 실행한 명령

| 명령 | 결과 |
|---|---|
| `npm run offline` | http://localhost:8787 에서 모델·텍스처·초상화·셰이더 로드, 콘솔 오류 없음. 방 생성(아르테미스정)·봇 3명·게임 시작까지 진행 |
| `npm run asset-report` | `artemisjeong 아르테미스정: 외부 모델 (artemisjeong.json, 파트 1), 삼각형 7,900, 드로우콜 1, 텍스처 1장 (1024px), 영상 메모리 합계 5.3MB, 파일 762KB` |
| `npm run check` | 통과 (풀게임 시뮬레이션·재접속·오프라인 파일 검사·Cloudflare Worker+DO 시뮬레이션·재접속, exit 0) |

## 5. 남은 일

- 아트(선택): 머리 본체 크기를 제울스 쪽에 맞출지, 저고리를 더 아이보리로 할지 — 아트 디렉터 판단
- 미실행: 실제 GPU FPS 측정

## 6. 색 검토 → ColorFix v1 (2026-12-04)

- 배포 후 기획이 색이 이상하다고 봄. 비교(`11`): 원인은 Base Color 텍스처(주황 채도 높음). 셰이더를 끈 화면과 아트 렌더가 거의 같고, 전용 셰이더·낮밤 조명은 영향 작음. 기획 결정: 셰이더가 아니라 아트 AI 텍스처 보정.
- ColorFix v1: 전달 브랜치 `art/artemisjeong-v1-colorfix-handoff` 커밋 `3d3b0a8`. `Runtime/artemisjeong_basecolor.jpg` 만 교체 (메시·UV·초상화·프리셋 그대로).
- 검증: 1024×1024, 240,620 B, SHA-256 `529bec41…` = QA_COLORFIX.json ✅. 마스크 밖 픽셀 1.1% 가 ±8 넘게 바뀜(최대 43) — QA 설명대로 JPEG 블록 재압축 영향, 화면에서 눈에 띄지 않음.

| 부위 | 보정 전 (낮 렌더 중앙값) | ColorFix | 일러스트 | 판단 |
|---|---|---|---|---|
| 머리 (양갈래) | #9E4717 색상21 채도0.75 | #A2461D 색상18 채도0.70 | #A74925 색상16 채도0.64 | 붉은 밤색 쪽으로 이동, 수치는 근접. 화면에선 아직 밝은 적갈색/주황 인상 |
| 앞머리 | #B9541D 색상21 채도0.73 | #BE4F25 색상16 채도0.67 | — | 같은 방향 |
| 저고리 소매 | #E49152 채도0.73 | #E1A376 채도0.64 | — | 살구 → 크림·아이보리 쪽으로 확실히 개선 |
| 발판 띠 | #DC821A 채도0.79 | #C78336 채도0.57 | — | 진한 금색 → 황갈색 개선 |
| 활·노리개 | 분홍빛 흰색 | 은회색 | 은색 | 개선 |
| 치마 문양·눈·안경테 | — | 변화 없음 | — | ✅ |

- 캡처: `13_colorfix_day_illust_before_after.jpg`, `13_colorfix_night_illust_before_after.jpg` (일러스트·보정 전·후 정면·사선), `14_colorfix_face_eyes_glasses.jpg`

## 7. SkinTone Candidate02 교체 (2026-12-04)

- 기존 텍스처를 고치면 얼굴 갈라짐 등이 생겨, 기획 결정으로 새 모델(새 UV + 새 텍스처)을 다시 만드는 방식을 채택. Candidate01(피부 개선, 색 보정 빠짐) → Candidate02(Candidate01 + ColorFix v1 색 재적용).
- 원본: 브랜치 `art/artemisjeong-skintone-candidate02` 커밋 `20781e5` (`art-src/characters/artemisjeong/SkinTone_Candidate02/`).
- 런타임: `artemisjeong.json` = GLB를 `tools/glb-to-mesh.js --height 1.9 --keep-origin --texture artemisjeong_basecolor.jpg` 로 변환 (7,900 tris, 441,747 B, SHA-256 `7328be40…`). `artemisjeong_basecolor.jpg` = `Runtime/` 그대로 (1024², 347,180 B, SHA-256 `651d3813…` = QA_REPORT). 초상화·셰이더 프리셋은 그대로.
- 런타임 합계 788,927 B (이전 792,735 B).
- 게임 내 검수(노드 7 보드 카메라, Soft Clay 낮·밤): 얼굴 경계선 없음, 손·턱 밝아짐, 머리·발판 주황과 머리끈 하이라이트는 ColorFix v1 수준 근처로 복귀. 낮 볼 V0.89(목표 0.93 미달), 저고리·발판은 ColorFix v1보다 약간 밝음. 결과: `/mnt/project-files/characters/artemisjeong-v1/skintone-candidate02/`.
- 기획 승인 2026-12-04 12:26 UTC.
