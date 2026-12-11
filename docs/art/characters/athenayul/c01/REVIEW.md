# 아테나율 (athenayul) Candidate01 — 게임 적용 검수 (개발 AI, 2026-12-11)

## 적용
- 원본 ZIP: `Athenayul_Candidate01.zip` (아트 AI, Tripo v3.5, 아트 판정 **재작업**) → `apps/juru-marble/art-src/characters/athenayul/Candidate01/`
- 게임 파일: ZIP `Runtime/` 바이트 그대로
  - `client/assets/characters/athenayul/athenayul.json` 389,984 B, sha256 b85cd7a5…e6fb0 — 7,078 tris / 5,296 verts / 1파트 / 높이 1.9
  - `client/assets/characters/athenayul/athenayul_basecolor.jpg` 246,123 B, sha256 45aae536…5ad4bf — 1024²
  - 합계 636,107 B
- 셰이더: `SOFT_CLAY_V1_ATHENAYUL` = 엔쥬니소스 프리셋 그대로 (아트 프리셋 없음, 아트 AI 납품 캡처도 같은 프리셋)
- 초상화: 오디오가 준 대표 일러스트(`art-src/characters/athenayul/Athenayul_Illustration.png`, 1122×1402 = 원화)에서 얼굴 크롭 420² → 256² JPG 22,893 B, sha256 27f09f9a…1abc. 캐릭터 선택 화면에서 얼굴 안 잘림 확인.
- 선택 가능 캐릭터 9명 (maxPlayers 5 그대로).
- 이름: 컨셉 시트 제목은 "아테라율" 이지만 게임 이름은 오디오 지시대로 "아테나율".

## 인게임 확인 (2번 타일 근처 노드 10, 묵아레스·엔쥬니소스와 나란히, 낮·밤)
- 정면·3/4 근접: 보라 트윈테일·후광·창·부엉이 방패·발판 부엉이 장식 모두 원화와 일치하게 읽힘. 접지 정상.
- 보드 거리: 보라 실루엣이 엔쥬니소스(자주)와 구분됨.
- 아트 AI 지적 사항(후면 땋은 결 단순화, 야간 표정 흐림, 방패 손잡이 미검수)은 그대로 — 이번 적용에서 손대지 않음.
- `npm run check` 통과.

캡처: 프로젝트 파일 `characters/athenayul-c01/`
