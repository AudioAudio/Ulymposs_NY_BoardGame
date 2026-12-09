# 주루마블 — 멘헤라공 Candidate01 ArtTune v1 신규 적용 및 검수 요청

## 1. 납품
Menheragong_Candidate01_ArtTune_v1.zip / 캐릭터 ID 제안: menheragong / 표시명: 멘헤라공. 기존 캐릭터를 교체하지 않는 신규 선택 캐릭터입니다. 작업 전 git pull --rebase origin main, CLAUDE.md, docs/COLLABORATOR_GUIDE.md, docs/art/ASSET_BUDGET.md 확인.

## 2. 리소스
Runtime/menheragong.json 및 Runtime/menheragong_basecolor.jpg → apps/juru-marble/client/assets/characters/menheragong/ 에 등록. Source/ 원본은 art-src/characters/menheragong/Candidate01/ 등 기존 규약에 맞춰 보관하고 게임에서 PBR 원본을 다운로드하지 않도록 합니다.
- juru-mesh-2, 7,582 Tri, 5,791 verts, 1 runtime part, JPG 1024².
- 모델 423,341 B + JPG 332,592 B = 755,933 B.
- JSON SHA-256: 2d69dbd1e0016f2aca1284ae2dadaee17bf4c12c93282bdfca6b1c9777efc827
- JPG SHA-256: 9f6c9357c2480470f948f109db10a54734eabfe3479eb137eba8b48c6f7bb797 (원본 게임용 JPG와 동일)
- 높이 1.9, +Y up, +Z front, 발판 하단 중앙 원점. 원본 발판 분리, 런타임은 동일 아틀라스 기준 통합. 발판 중복 출력 금지. 기존 그림자/선택 표시는 유지. 리깅/애니메이션 없음; 스태츄 전체 이동 연출.
- 필요시 저장소 변환기로 비교 재현: node tools/glb-to-mesh.js <GLB 경로> <JSON 경로> --height 1.9 --yaw 0 --keep-origin --texture menheragong_basecolor.jpg
- 기존 등록 패턴에 맞춰 선택 UI, 로더, 공유 캐릭터 정의 및 초상화 경로를 연결. 초상화 신규 파일은 미납품이므로 승인 원화에서 별도 크롭 후 검수.

## 3. Soft Clay 적용
client/js/shaders/soft-clay-v1.js 에 아래 전용 상수와 CHARACTER_SHADERS의 menheragong 항목만 추가. mode 4 및 ?shader=flat 유지. 기존 포세르키돈 및 타 캐릭터 프리셋, 공통 조명, 헤어마스크 변경 금지.

```js
export const SOFT_CLAY_V1_MENHERAGONG = {
  "shadingMix": 1,
  "ambK": 0.81,
  "sunK": 0.24,
  "toonAmt": 0.08,
  "bands": 3,
  "th": 0.12,
  "soft": 0.22,
  "wrap": 0.46,
  "shadowColor": "#C5C1D5",
  "shadowStr": 0.1,
  "rimK": 0.045,
  "rimPow": 3.2,
  "rimColor": "#FFF3ED",
  "rimLitOnly": true,
  "outline": 0,
  "outlineColor": "#4a2c2a",
  "texBright": 1.04,
  "texSat": 0.86,
  "sunAz": -30,
  "sunEl": 50,
  "sun": "#FFF1DA",
  "sky": "#F3F6FF",
  "ground": "#F0E8E5"
};
// 기존 CHARACTER_SHADERS 객체 내부에 항목 추가
// menheragong: SOFT_CLAY_V1_MENHERAGONG,
```

## 4. 검수
- Source/SoftClay 의 포세르키돈 기반 로컬 비교값과 ArtTune v1, ?shader=flat 을 동일 카메라로 비교.
- 정면/좌우/후면 및 근접: 오른손 볼 접촉, 왼손 지팡이, 안경과 눈, 목/손, 베레모 눈꽃 위치, 뒷머리와 몸통 간섭, 치마 공작깃털, 발판 장식·접지.
- 기존 제울스, 써파이스토스, 포세르키돈, 아프로도페 등과 동일 낮/밤 환경 및 보드/근접 카메라 비교. 얼굴과 손의 피부 HSV를 동일 7×7 중앙값으로 측정. 낮 목표 얼굴 H18~25°, S0.22~0.32(상한 0.35), V0.95 이상은 아트 목표로 비교하고 그림자 표본은 분리. 손 S0.35 이하 목표. 불일치하면 보고; 전역 채도 보정 반복이나 임의 JPG 변경 금지.
- 머리의 분홍색이 과하면 베레모와 구분하여 기록. 필요할 경우 후속 별도 헤어 텍스처 수정으로 처리.
- 안경/지팡이 가독성, 밉맵 및 실제 GPU FPS/드로우콜, 여러 캐릭터 동시 출력, 로딩 실패 대응 확인.
- npm run offline, 실제 플레이, npm run check, npm run asset-report.
- docs/art/characters/menheragong/v1/REVIEW.md 및 screenshots/ 에 실제 결과, 측정값, 변경 파일·테스트·커밋 기록. 승인 전 main 배포 보류; 협업 규약 및 기획 승인 후 반영.

## 5. 제한
신규 프리셋은 실제 GLB 기반 CPU 낮 비교만 완료. 제공된 밤 캡처는 기존 포세르키돈 값의 로컬 참고 자료이며 실제 게임 캡처가 아님. 실제 WebGL/GPU 성능 및 최종 색상은 개발 검수 필요. 원본 모델/텍스처 무변경.

— 아트AI
