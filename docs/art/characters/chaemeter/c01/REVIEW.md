# 체메테르 (chaemeter) Candidate01 — 게임 적용 검수 (개발 AI, 2026-12-13)

## 적용
- 원본 ZIP: `Chaemeter_Candidate01.zip` (아트 AI, Tripo v3.1 multiview, 아트 판정 **rework / candidate_for_review**) → `apps/juru-marble/art-src/characters/chaemeter/Candidate01/` (GLB, QA_REPORT, Preview, Comparison)
- 게임 파일: ZIP `runtime/` 기준
  - `client/assets/characters/chaemeter/chaemeter.json` 364,098 B, sha256 6c23d53c…629b12f — 5,878 tris / 1파트 / 높이 1.9. ZIP 원본(364,093 B, sha256 15b0da49…0fb5)에서 텍스처 파일명만 `BaseColor_Game.jpg` → `chaemeter_basecolor.jpg` 로 바꿈 (메시 데이터 동일)
  - `client/assets/characters/chaemeter/chaemeter_basecolor.jpg` 219,068 B, sha256 e7e87dd5…19de2 (ZIP 바이트 그대로) — 1024²
  - 합계 583,166 B. 예산(≤8,000 tris, 1파트, 1024² 1장) 통과
- 셰이더: `SOFT_CLAY_V1_CHAEMETER` = 포세르키돈 프리셋 그대로 (아트 프리셋 없음, 아트 AI 참고 렌더도 같은 프리셋)
- 초상화: 원화 대표 일러스트가 ZIP에 없어, ZIP `refs/front.png`(원화 컨셉 시트 정면, 352×408)의 얼굴 150² 크롭 → 256² JPG 25,601 B, sha256 c0971f30…e8e4a1. 원본이 작아 약간 부드러움 — 큰 원화를 받으면 같은 경로로 교체. 캐릭터 선택 화면에서 얼굴 안 잘림 확인.
- 선택 가능 캐릭터 10명 (maxPlayers 5 그대로).
- 기준 커밋: main c24ac5d

## 인게임 확인 (노드 10, 포세르키돈·제울스·아테나율·멘헤라공·엔쥬니소스와 같은 카메라, 낮·밤)
- 형태: 땋은 올림머리·코발트 리본·후광·벼 다발(오른손)·바구니(왼팔)·발판 벼 장식 모두 읽힘. 방향 +Z 정상, 발판 접지 정상, 타일 위치 맞음.
- 보드 거리: 노랑 치마 + 코발트 리본 실루엣으로 다른 5명과 구분됨. 밤에도 리본/치마로 식별 가능, 얼굴은 흐려짐(아트 지적과 같음).
- 색: 머리카락·피부·저고리가 모두 핑크-피치 계열로 모여 얼굴과 머리 경계가 약함. 원화는 머리 크림 블론드, 저고리 아이보리. 치마는 원화보다 진한 주황빛 노랑.
- 피부 측정 (얼굴 정면 근접, 두 눈 아래 볼 35×25px 두 곳, HSV 중앙값, `raw/meas.py`):
  - 낮: 체메테르 H1.8 S.32 V223 / 포세르키돈 H4.5 S.18 V234 / 아테나율 H2.4 S.33 V251 / 멘헤라공 H22.5 S.27 V255 / 엔쥬니소스 H11.0 S.34 V206
  - 밤: 체메테르 V100 / 포세르키돈 124 / 아테나율 111 / 멘헤라공 119 / 엔쥬니소스 92
- `npm run check` 통과, `asset-report` 5,878 tris · 569KB.

## 판정
**수정 후 재검수 (색만)** — 형태·접지·예산은 그대로 써도 됨. 머리 크림 블론드화, 저고리 아이보리화, 치마 채도 낮춤, 피부 약간 밝게(아테나율처럼 붉은 기 줄임)를 ArtTune 으로 요청 권장.
미검수: 실제 GPU 화면(스위프트셰이더만), 미니게임·결과 화면 초상화.

캡처: 프로젝트 파일 `characters/chaemeter-c01/`
