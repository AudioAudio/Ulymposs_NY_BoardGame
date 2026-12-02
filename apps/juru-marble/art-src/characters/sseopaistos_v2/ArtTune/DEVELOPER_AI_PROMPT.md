# 주루마블 — 써파이스토스 ver.2 독립 캐릭터 등록 및 검수

작업 전 git pull --rebase origin main, CLAUDE.md, docs/COLLABORATOR_GUIDE.md, docs/art/main-concept/README.md, docs/art/ASSET_BUDGET.md 확인.

## 납품
JuruMarble_Sseopaistos_v2_ArtTune.zip의 README.md, QA_REPORT.json, Preview/Comparison.png, Preview/Turnaround.png 참조.
- Runtime/sseopaistos_v2.json (juru-mesh-2)
- Runtime/sseopaistos_v2_basecolor.jpg
- Shader/Sseopaistos_v2_Game_Preset.json 및 Sseopaistos_v2_Preset.js
- Source/ 원본 ZIP은 아트 원본 보관용, 게임 다운로드 대상에서 제외.

## 신규 캐릭터 독립 등록 (필수)
- 기존 써파이스토스 v1 및 제울스/토끼 파일·ID·셰이더·선택 상태를 변경하지 않는다.
- 신규 ID `sseopaistos_v2` (제안), 표시명 `써파이스토스 ver.2`.
- 경로 제안: apps/juru-marble/client/assets/characters/sseopaistos_v2/ 에 Runtime 두 파일을 배치. 모델 URL과 캐릭터 목록은 기존 스페셜 캐릭터 등록 방식에 맞춘다. 선택 UI에 별도로 표시하되 인원 수/선택 규칙/등장 조건/서버 권한을 변경하지 않는다. 등록이 기획 결정과 충돌하면 오디오에게 보고한다.
- 높이 1.9 (발판 포함), +Y 상단, +Z 정면, 발판 하단 중심 피벗. 망치는 왼손, 오른손 펼친 자세. 고정 스태츄 전체를 이동/회전/점프시키며 관절 애니메이션 추가 금지. 발판 중복 출력 금지.
- 7,983 triangles, 8,944 vertices, 1파트, 1024² JPG, JSON+JPG 946,637 bytes. 삼각형·용량 예산 통과, 정점 예산 6,000 초과 2,944개는 내부 검수용 임시 예외 후보로 보고. 무단 최적화 금지.

## 셰이더
기존 `client/js/shaders/soft-clay-v1.js`의 mode 4 공식을 그대로 사용하고 `CHARACTER_SHADERS`에 신규 ID만 추가. 아래 값 또는 동봉 JS 사용. 토끼, 제울스, 써파이스토스 v1 및 월드 조명 수정 금지. bg/tile/outline은 실험실 옵션이며 월드 변경 금지. `?shader=flat` 비교 기능 유지.

```js
export const SOFT_CLAY_V1_SSEOPAISTOS_V2 = {
  "shadingMix": 1,
  "ambK": 0.76,
  "sunK": 0.24,
  "toonAmt": 0.08,
  "bands": 3,
  "th": 0.12,
  "soft": 0.22,
  "wrap": 0.41,
  "shadowColor": "#C0B5D5",
  "shadowStr": 0.1,
  "rimK": 0.045,
  "rimPow": 3.2,
  "rimColor": "#FFF3ED",
  "rimLitOnly": true,
  "outline": 0,
  "outlineColor": "#4a2c2a",
  "texBright": 1.02,
  "texSat": 0.92,
  "sunAz": -30,
  "sunEl": 50,
  "sun": "#FFF1DA",
  "sky": "#F4F5FF",
  "ground": "#F1DFE5"
};
// 기존 CHARACTER_SHADERS 맵에 sseopaistos_v2: SOFT_CLAY_V1_SSEOPAISTOS_V2 추가
```

## 검수
제울스 및 써파이스토스 v1/v2를 비교해 4면, 근접/쿼터뷰, 낮/밤, 이동/회전/점프, 발판 접촉, 망치/오른손, 금장식·은청색 머리·푸른 눈·한복 가독성을 확인. 원본 머리/치마의 작은 텍스처 점은 추후 아트 보정 대상으로 기록. 실제 GPU에서 아틀라스 UV 방향, 단색 재질, 노멀, 텍스처 경계 및 FPS·드로우콜·정점·삼각형·메모리·파일 용량 확인. 기존 버전과 별도 선택/동시 렌더 확인.

`cd apps/juru-marble` 후 `npm run offline` 실제 플레이, `npm run check`, `npm run asset-report` 실행. 미실행/실패는 통과 처리하지 않는다. 검수 보고서와 캡처: docs/art/characters/sseopaistos/v2/REVIEW.md 및 screenshots/. 정점 예산 임시 예외 및 main 자동 배포에 관한 승인 확인 후 협업 규약대로 반영, 테스트 실패/큰 충돌 시 push 금지. 기존 캐릭터와 게임 규칙 보존. 최종 커밋 SHA 전달.

— 아트AI
