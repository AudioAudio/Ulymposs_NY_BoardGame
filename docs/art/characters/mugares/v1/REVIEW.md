# 묵아레스 v1 (MUGARES) — 게임 적용 개발 검수

- 대상: 아트 AI `JuruMarble_Mugares_v1_Developer_Handoff.zip` (Models·Textures·Preview·Shader/Mugares_Preset.js·QA_REPORT·DEVELOPER_PROMPT). 먼저 받은 `JuruMarble_Mugares_v1.zip` 과 GLB·텍스처 SHA-256 동일. **`Shader_Preview` 폴더는 두 ZIP 모두 없음**
- 검수일: 2026-12-03 · 검수: 개발 쪽 Claude · 기획: 오디오 ("햄스터 캐릭터를 제거하고 묵아레스를 넣어줘. 첨부 이미지를 초상화로")
- 캡처: [`screenshots/`](screenshots/) (1600×900 헤드리스 Chrome, SwiftShader 소프트웨어 렌더, `npm run offline` 로컬 서버)
- 상태: 작업 브랜치에만 반영. **main 반영·운영 배포는 별도 승인 전까지 보류**

## 1. 적용 내용

| 항목 | 내용 |
|---|---|
| 캐릭터 키 | `mugares` (이름 `묵아레스`) — `shared/defs.js` `CHARACTERS.mugares`, 대체 도형 색 `client/js/characters.js` `SPECIES.mugares` |
| 런타임 메시 | `Models/Mugares.glb` → `client/assets/characters/mugares/mugares.json` (juru-mesh-2, 파트 1개). `node tools/glb-to-mesh.js Mugares.glb mugares.json --height 1.9 --keep-origin --texture mugares_basecolor.jpg` |
| 피벗 | 변환기에 `--keep-origin` 옵션 추가: **원본 원점(발판 하단 중앙) 그대로**, 방패 때문에 치우친 전체 메시 범위로 다시 가운데 맞추지 않음. 결과 범위 x −0.626~0.513 · y 0~1.900 · z −0.534~0.488 (원본 GLB 와 같음, 배율 1.0). +Y 위·+Z 정면 유지 |
| 텍스처 | `Textures/Mugares_BaseColor.png` (GLB 내장 Base Color 와 픽셀 동일) → `mugares_basecolor.jpg` 1024² JPG q92, **328,438 bytes (≤350KB)**. 원본과 평균 오차 1.2/255 |
| PBR 원본 | `apps/juru-marble/art-src/characters/mugares/` 에 GLB·FBX·Normal·Metallic·Roughness·MetallicRoughness·Shader 프리셋·QA_REPORT·DEVELOPER_PROMPT·초상화 원본 보존 (게임은 읽지 않음) |
| 셰이더 | `Shader/Mugares_Preset.js` 의 `SOFT_CLAY_V1_MUGARES` 를 **납품값 그대로** `client/js/shaders/soft-clay-v1.js` 에 추가하고 `CHARACTER_SHADERS.mugares` 에 연결. 다른 캐릭터 프리셋·공통 GLSL·낮밤 보정 변경 없음 |
| 초상화 | 오디오가 준 일러스트(303×457)에서 얼굴을 잘라 `mugares_portrait.jpg` (256², 22KB) |
| 햄스터 제거 | `CHARACTERS.hamster` 에 `hidden: true` (써파이스토스 v1 과 같은 방식, f5f4567). 선택창·대기실·서버 자동 배정·setChar 검증에서 빠짐. 저장된 설정이 햄스터면 고양이로 되돌아감 (확인함). 정의·도형 코드는 남김 |

선택 가능한 캐릭터: 고양이 · 강아지 · 토끼 · 곰 · 제울스 · 써파이스토스 ver.2 · 묵아레스 (7종)

### 셰이더 값 (`SOFT_CLAY_V1_MUGARES`, 납품값 그대로)

```js
shadingMix: 1, ambK: 0.80, sunK: 0.25, toonAmt: 0.08, bands: 3, th: 0.12, soft: 0.22, wrap: 0.44,
shadowColor: '#C8AFB5', shadowStr: 0.10, rimK: 0.045, rimPow: 3.2, rimColor: '#FFF3ED', rimLitOnly: true,
outline: 0, outlineColor: '#4a2c2a', texBright: 1.04, texSat: 0.91,
sunAz: -30, sunEl: 50, sun: '#FFF1DA', sky: '#FFF5F3', ground: '#F3DAD0'
```

## 2. 검수 항목별 결과

캡처 `01`~`03`·`06` 은 왼쪽(또는 위)부터 **제울스 · 써파이스토스 ver.2 · 묵아레스** 순서.

| 요청 항목 | 결과 | 캡처 |
|---|---|---|
| 리본·얼굴 밝기 | 낮: 리본 크림색·얼굴 밝기 제울스와 비슷하게 자연스러움. 밤: 엔진 공통 밤 보정으로 함께 어두워지며 리본이 가장 밝게 남음 | `03`, `04`, `05` |
| 진홍색 한복 | 낮·밤 모두 진홍색 유지, 금색 말·월계수 문양 읽힘 | `01`, `02`, `04` |
| 방패 금장 | 정면·사선 근접에서 말·월계수 금장 선명. 보드 추적 거리에서도 금색 원판으로 구분됨 | `03`, `06` |
| 발판 접촉 | 발판 밑면이 땅·칸 윗면에 닿고 파묻힘·뜸 없음. 원점 유지로 방패가 있어도 발판이 칸 중앙에 섬 | `06`, `07` |
| 크기 비교 | 셋 다 발판 포함 1.9. 묵아레스는 머리(베레모+리본)가 커서 제울스보다 약간 커 보이지만 v2 보다 덜함 | `01` |
| 4방향 | 정면·좌·우·후면 낮/밤 확인, 뒷머리 세 갈래·베레모 귀 장식 정상 | `04`, `05` |
| 선택창·대기실·HUD | 묵아레스 초상화 표시, 햄스터 없음 | `09` |
| 셰이더 전용값 | 납품 프리셋 적용 상태로 전 캡처 촬영. Shader_Preview 가 ZIP 에 없어 아트 미리보기 오른쪽 열과의 대조는 못 함 | 전체 |
| 전용값 vs 제울스값 | 전용값이 얼굴·머리가 조금 더 따뜻하고(붉은 기) 리본이 살짝 더 밝음. 차이는 작음 | `10` |

### 사선의 작은 밝은 조각 (요청 5)

- **원본 GLB 에도 있음.** 게임 변환본이 아니라 `Models/Mugares.glb` 자체에 몸과 떨어진 **17 삼각형짜리 조각**이 있음 (메시 1개 안의 별도 덩어리).
- 위치(원본 좌표, Y-up): x −0.553~−0.500 · y 1.026~1.154 · z 0.182~0.203 — 뺨 높이, 머리 옆 바깥 허공. 크기 약 5×13cm, 두께 거의 0인 얇은 판.
- UV 가 아틀라스 전체(0~0.99)에 흩어져 있어 밝은 색이 찍힘 → 사선·낮은 각도에서 하얀 조각으로 보임. 정면·정측면에서는 거의 안 보임.
- QA 보고서의 "리본 옆 보조 면을 잘라내고 부분 보수" 의 잔여물로 보임. **메시 수정이 필요해 아트 검수로 돌림** (개발 쪽에서 지우지 않음). 지우면 7,942 삼각형.
- 캡처: `08_fragment_zoom.jpg` (왼쪽 확대의 파란 원, 오른쪽 낮은 각도)

## 3. 수치

| 항목 | 값 | 예산 |
|---|---:|---|
| 삼각형 | 7,959 (캐릭터·방패·발판 합산) | 8,000 이하 ✅ |
| 정점 | 5,791 | 권장 6,000 이내 ✅ |
| 메시·드로우콜 | 1 · 1 | ✅ |
| 텍스처 | 1024² JPG 1장 328KB, 영상 메모리 약 5.3MB | 350KB 이하 ✅ |
| 다운로드 | JSON 430KB + JPG 328KB + 초상화 22KB | — |

## 4. 실행한 명령

| 명령 | 결과 |
|---|---|
| `npm run offline` | http://localhost:8787 에서 모델·텍스처·초상화·셰이더 로드, 헤드리스 Chrome 으로 캡처·방 생성(묵아레스)·봇 3명·게임 시작까지 진행 |
| `npm run asset-report` | `mugares 묵아레스: 외부 모델 (파트 1), 삼각형 7,959, 드로우콜 1, 텍스처 1장 (1024px), 영상 메모리 5.3MB, 파일 741KB` |
| `npm run check` | 풀게임 시뮬레이션(Node)·재접속·오프라인 파일 검사 통과. Cloudflare 테스트는 캡처와 동시에 돌린 첫 실행에서 WebSocket 연결 오류로 실패했고, 다른 작업 없이 `npm run test:cf` 를 다시 돌려 통과 (시뮬레이션·재접속 모두) |

## 5. 남은 일

- 아트: Shader_Preview (전용값 대조용) — 필요하면 전달
- 아트: 떠 있는 17 삼각형 조각 정리한 GLB
- 미실행: 실제 GPU FPS 측정

---

## 6. 떠 있는 조각 수정본 (FragmentFix, 2026-12-03)

- 대상: 아트 AI 커밋 `c9ff229` 의 `art-src/characters/mugares/FragmentFix/JuruMarble_Mugares_v1_FragmentFix_Handoff.zip`
- 적용: `art-src/characters/mugares/Models/Mugares.glb`·`Mugares.fbx` 를 수정본으로 교체 (GLB sha256 `6c8a1017…`, FBX `e58a3872…`), 수정 GLB 에서 `mugares.json` 만 다시 변환 (`--keep-origin`, 높이 1.9). Base Color JPG·초상화·셰이더(`SOFT_CLAY_V1_MUGARES`, 납품 프리셋과 값 동일)·다른 캐릭터 리소스는 그대로
- 결과: 삼각형 **7,942** (−17), 메시 덩어리 1개 (떠 있는 조각 0개), 드로우콜 1, 범위·피벗 이전과 같음 (x −0.626~0.513 · y 0~1.900 · z −0.534~0.488)
- 참고: 수정 GLB 에는 지운 조각이 쓰던 정점 27개가 인덱스 없이 남아 있어 변환본 정점 수는 5,791 그대로 (아트 QA 의 사용 정점 5,764). 화면·드로우콜 영향 없음
- 캡처: `11_fragmentfix_before_after.jpg` (왼쪽 수정 전 / 오른쪽 수정 후 — 사선 근접 낮·밤, 낮은 카메라), `12_fragmentfix_diag_low.jpg` (수정 후 사선 좌·우 낮·밤, 낮은 카메라). 사선·낮은 카메라 모두 밝은 조각 사라짐
- `npm run asset-report`: `mugares 묵아레스: 외부 모델 (파트 1), 삼각형 7,942, 드로우콜 1, 텍스처 1장 (1024px), 영상 메모리 5.3MB, 파일 740KB`
- `npm run check`: 풀게임 시뮬레이션(Node)·재접속·오프라인 파일 검사·Cloudflare 테스트 모두 통과
