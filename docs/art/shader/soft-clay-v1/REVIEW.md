# 토끼 soft-clay-v1 셰이더 적용 검수 (개발 쪽)

- 날짜: 2026-12-01
- 범위: **토끼(rabbit) 한 캐릭터에만** 적용. 아트 AI 최종 검수 전까지 주루마블 공통 셰이더로 확정하지 않음.
- 기준 값: `Rabbit_Game_Preset.json` (bg·tile 은 실험실 미리보기용이라 게임에 반영하지 않음)

## 1. 바뀐 파일과 함수

| 파일 | 내용 |
|---|---|
| `apps/juru-marble/client/js/shaders/soft-clay-v1.js` (새 파일) | `SOFT_CLAY_V1` 프리셋 값, `CHARACTER_SHADERS = { rabbit: SOFT_CLAY_V1 }` (캐릭터별 연결표) |
| `apps/juru-marble/client/js/engine.js` | 프래그먼트 셰이더에 `softClay()` 함수와 `uMode 4` 분기 추가 (`ToonLab_Fragment_Reference.glsl` 공식 그대로). `setClay()` 메서드(프리셋 → 유니폼), `render()` 에서 낮·밤 비율 `uCEnv` 계산, `mesh()` 옵션에 `clay` 추가. 기존 mode 0~3 분기는 그대로 |
| `apps/juru-marble/client/js/characters.js` | 외부 모델 로더(`loadExternalModel`)에서 `CHARACTER_SHADERS[캐릭터]` 가 있으면 mode 4 + 프리셋, 없으면 기존 mode 3 |

바꾸지 않은 것: 모델·실루엣, UV·원본 텍스처(`rabbit.json`, `rabbit_basecolor.jpg`), 크기·피벗·받침대, 이동·애니메이션 인터페이스, 다른 캐릭터 셰이더(도형 캐릭터 mode 0 그대로), 월드·배경 조명, 게임 규칙·서버·보드 데이터. 외부 라이브러리 추가 없음.

## 2. 되돌리는 방법

- 코드: `shaders/soft-clay-v1.js` 의 `CHARACTER_SHADERS` 에서 `rabbit` 줄을 지우면 바로 이전 셰이더(mode 3 평면 조명)로 돌아갑니다.
- 확인용: 주소 뒤에 `?shader=flat` 을 붙이면 그 브라우저에서만 이전 셰이더로 보입니다 (전후 비교용).

## 3. 최종 적용 값 (프리셋과 동일)

shadingMix 1 · ambK 0.81 · sunK 0.32 · toonAmt 0.08 · bands 3 · th 0.12 · soft 0.22 · wrap 0.35 · shadowStr 0.10 · shadowColor #D49BAE · rimK 0.045 · rimPow 3.2 · rimColor #FFF3ED · rimLitOnly true · outline 0 · texBright 1.08 · texSat 0.58 · sun #FFF1DA · sky #FFF2F5 · ground #F6CCC7 · sunAz -30 · sunEl 50

구현에서 정한 두 가지 (아트 확인 필요):
1. **빛 방향은 캐릭터 기준**입니다. 실험실처럼 sunAz/sunEl 을 캐릭터 몸 기준으로 계산해서, 말이 어느 방향을 보든 얼굴 쪽 조명이 같습니다. 월드 고정 방향을 원하면 바꿀 수 있습니다.
2. **밤에는 기존 밤 정책을 그대로 따릅니다.** 프리셋 색 전체에 (지금 환경 밝기 ÷ 낮 환경 밝기) 비율을 곱해서, 밤이 되면 다른 오브젝트와 같은 비율로 어두워지고 푸른 기가 돕니다. 낮에는 비율이 1이라 프리셋 값 그대로입니다.

## 4. 전후 비교 (같은 판·같은 카메라·같은 프레임)

실제 게임(오프라인 서버 `npm run offline`)에서 방을 만들고 봇 3명과 시작한 뒤, 캐릭터와 카메라를 멈춘 같은 프레임에서 셰이더만 바꿔 찍었습니다. 1920×1080, 다른 캐릭터는 단독 컷에서만 숨기고 `quarter` 컷은 여러 캐릭터가 함께 나오는 일반 게임 거리입니다.

- 컨셉 원화 대비: `screenshots/concept_vs_game.jpg`
- 낮 정면·왼쪽·오른쪽·뒤: `screenshots/compare_day_front-left-right-back.jpg`
- 낮 원근·근접·전체 카메라(여러 캐릭터): `screenshots/compare_day_persp-close-quarter.jpg`
- 밤 정면·오른쪽·뒤·원근·근접: `screenshots/compare_night.jpg`
- 1080p 원본 프레임: `screenshots/{day,night}-{front,close}_*.jpg`, `screenshots/day-quarter_*.jpg` (before = 이전 mode 3, after = soft-clay-v1)

## 5. 검수 항목 결과 (눈으로 확인한 내용)

| 항목 | 결과 |
|---|---|
| 컨셉 대비 색감 | 몸·얼굴은 컨셉의 크림빛 흰색에 가까워짐. 한복 채도는 낮아졌지만 **텍스처 자체가 진한 빨강**이라 컨셉의 연분홍 한복과는 여전히 차이가 큼 (아래 아트 후속 요청 1) |
| 얼굴·턱 그림자 | 턱 아래와 볼 아래에 연한 분홍 그림자만 생기고 검게 뭉치지 않음. 이전처럼 무섭게 보이지 않음 |
| 한복·받침대 과채도 | 이전(mode 3)보다 확실히 줄어듦. 받침대 빨강도 차분해짐 |
| 꽃핀·한복 디테일 | 꽃핀 노랑·빨강, 고름 보라, 한복 꽃무늬 모두 근접·정면에서 읽힘. 전체 카메라에서는 꽃핀 정도만 식별 |
| 외곽선·림 | 외곽선 0 이라 없음. 림은 아주 약해서 과하지 않음 (실루엣 분리 효과도 약함) |
| 정면·측면·뒷면·원근 | 모두 이상 없음. 뒷면은 빛 반대쪽이라 그림자 색(분홍)이 조금 더 보임 |
| 낮·밤 | 밤에 다른 오브젝트와 같이 어두워지고 푸른 기가 듦. 밤에도 얼굴이 무섭게 어두워지지 않음 |
| 여러 캐릭터 | 다른 캐릭터(도형 모델)는 바뀌지 않음. 실행 중 soft-clay 를 쓰는 메시는 토끼 1개뿐인 것 확인 |
| 1080p 방송 가독성 | 전체 카메라 거리에서 토끼가 이전보다 조금 덜 튀지만 실루엣·얼굴은 잘 보임. HUD 가 나온 화면 캡처는 모달·카메라 위치 때문에 토끼가 화면에 없어 판단 근거로 쓰지 않음 |

## 6. 기술 검증 (실제로 실행한 것만)

| 검증 | 결과 |
|---|---|
| `npm run offline` + 실제 플레이 | 통과. 방 생성 → 토끼 선택 → 봇 3명 → 시작 → 주사위로 내 말 2번 이동, 미니게임 진행, 콘솔 오류·경고 없음 |
| `npm run check` (test · test:reconnect · test:offline · test:cf) | 전부 통과 |
| `npm run asset-report` | 토끼: 외부 모델 파트 1, 삼각형 7,948, 드로우콜 1, 텍스처 1장 1024px(영상 메모리 5.3MB), 파일 526KB. 장면 합계 268,350 / 예산 300,000 |
| 실행 중 실제 수치 (브라우저에서 직접 읽음) | soft-clay 메시 1개, 삼각형 7,948, mode 4, 텍스처 1024×1024 (`rabbit_basecolor.jpg`). 셰이더 전환으로 드로우콜 수는 늘지 않음 (같은 장면 191 → 191) |
| FPS | 헤드리스 Chromium + **SwiftShader(소프트웨어 렌더링)** 에서만 측정. 같은 장면에서 이전/신규를 번갈아 6회: 1920×1080 약 3.3 / 3.3 FPS, 640×360 약 6.3 / 6.4 FPS → **차이 없음**. `?shader=flat` 페이지와도 같음. 소프트웨어 렌더링이라 실제 FPS 수치로 쓰면 안 됨 |

**실행하지 못한 것 (통과로 기록하지 않음)**
- 실제 GPU 가 있는 Chrome/Edge 에서의 화면 확인과 FPS 측정 — 이 작업 환경에는 GPU·실브라우저가 없어 헤드리스 Chromium(SwiftShader WebGL)으로만 확인했습니다. 오디오 또는 아트 쪽에서 실제 PC 의 Chrome/Edge 로 확인이 필요합니다.
- 실제 방송 송출(OBS 등) 화면 확인.

## 7. 아트 쪽 후속 요청 (개발에서 고치지 않음)

1. **한복 텍스처 색**: 원본 Base Color 한복이 진한 빨강(텍스처 주요 색 #FD274E·#F72343 계열)이라 셰이더 채도(texSat 0.58)만으로는 컨셉의 연분홍 한복에 닿지 않습니다. 컨셉에 맞추려면 텍스처 쪽 색 수정이 필요해 보입니다.
2. **받침대 색**: 받침대도 같은 빨강이라 한복과 붙어 보입니다. 받침대 색 구분 여부 판단 필요.
3. **빛 방향 기준**(캐릭터 기준 vs 월드 기준)과 **밤 처리 방식**(프리셋 색 × 환경 비율) 확인 부탁드립니다.
4. 림이 매우 약해 밝은 배경에서 귀 윤곽 분리가 약합니다. 의도한 값인지 확인 부탁드립니다.
