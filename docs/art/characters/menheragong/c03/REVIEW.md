# 멘헤라공 Candidate03 — 개발 인게임 검수 (2026-12-10)

규약: docs/art/character-production (04-game-integration). 판정·채택은 오디오.

## 기준과 실제 로드
| | C01 (배포, `menheragong`) | C02 (`menheragong_c02`) | C03 (`menheragong_c03`) |
|---|---|---|---|
| 커밋 | main 6f9dc98 | 브랜치 c6ab01a | 이 브랜치 |
| 메시 | 7,582 tris / 5,791 v | 7,950 / 7,199 v | 7,388 / 5,719 v |
| 파일 합계 | 738KB | 776KB | 703KB |
| JPG | 332,592 B | 288,903 B | 304,707 B (sha 0d2aea17…) |
| 프리셋 | MENHERAGONG | MENHERAGONG_V2 | MENHERAGONG (+ v2 비교) |
| 낮 얼굴 피부 중앙값* | H9 S0.31 V0.88 | H23 S0.22 V0.93 | H12 S0.34 V0.92 |

\* 낮 근접 정면(1600×1000), 얼굴 영역 x700–920·y580–680 3px 격자, H<36°·0.1<S<0.5·V>0.7 픽셀 중앙값. 셋 다 같은 위치·방식. 목표 H18–25 S0.22–0.32 V≥0.95.

C03 은 규격(삼각형 ≤8,000, 정점 ≤6,000, 1MB, JPG ≤350KB) 모두 통과.

## 보이는 차이 (screenshots/, 같은 타일·카메라·낮/밤)
- 베레모: C03 연보라 — 원화와 가장 가깝고 흰 머리와 잘 구분됨 (C02 의 약점 해결).
- 머리: C03 흰색+옅은 라벤더, 웨이브 명암 유지. 저고리(아이보리)와 구분은 낮엔 되지만 밤엔 약함.
- 발판: C03 은 공작 장식 있음, C02 의 얇은 돌출면 없음.
- **얼굴: C03 은 눈이 반쯤 감긴 듯 가늘고 안경이 굵은 회색 팔각 테 → 원화의 크고 동그란 눈·얇은 원형 안경과 인상이 다름.** 보드 거리에서 눈이 작아 표정이 잘 안 읽힘. 안경 테·눈 주변 모서리 각짐 (아트 지적과 같음).
- 피부: C03 은 붉고 채도가 높음 (S0.34, 목표 상한 0.32 초과).
- 치마 앞단 문양 사이 어두운 틈 보임.
- Preset v2 를 C03 에 써도 차이 작음 → `02_C03_presets.jpg`

## 판정 (제안)
**수정 후 재검수.** 베레모·헤어·발판은 C03 이 가장 좋지만, 얼굴 인상(눈·안경)이 원화에서 벗어나 규약상 재작업 대상. 얼굴(눈 크기·안경 테)과 피부 채도를 고친 C03 수정본, 또는 C02 메시에 C03 식 베레모 색을 입히는 방향 중 오디오 결정 필요.

## 테스트
npm run check 통과, asset-report 정상. SwiftShader 렌더 (실제 GPU 미검수).

## 2026-12-10 밝기 조정 (오디오: 얼굴·안경은 새 원화대로 의도된 변경, 전체 톤만 포세르키돈처럼 밝게)
- C03 전용 프리셋 `SOFT_CLAY_V1_MENHERAGONG_C03` = C01 프리셋 + texBright 1.10, ambK 0.86, shadowStr 0.07, wrap 0.50 (후보 C).
- 근접 정면, 캐릭터 픽셀(배경 차이 마스크) 평균 밝기: 포세르키돈 낮 159.5 / 밤 71.9 · C03 기존 147.4 / 69.0 · **C 160.7 / 75.3** · D(1.15) 169.3 / 79.1 (머리가 하얗게 날아감).
- 텍스처·메시는 그대로. → `screenshots/06_brightness_candidates.jpg`, `07_lineup_pos_C3.jpg`

## 2026-12-10 최종 적용 (오디오 승인: "C03 으로 적용하고 메인에 배포")
- 게임 ID `menheragong` = Candidate03 메시(fd7bed7b…) + ColorFix v1 JPG(36c884c7…) + 프리셋 `SOFT_CLAY_V1_MENHERAGONG_C03`(C). 이전 C01 런타임은 art-src 에만 보관 (main 6f9dc98 에서 추적 가능).
- `menheragong_c03` 임시 ID 삭제, `menheragong_c02` 는 hidden (파일 유지).
- 초상화: 오디오가 준 C03 일러스트(`art-src/characters/menheragong/Menheragong_C03_Illustration.png` = C03 원화) 얼굴 크롭 256², 20,688 B. → `roster-compare/04_select_final_portrait.jpg`
