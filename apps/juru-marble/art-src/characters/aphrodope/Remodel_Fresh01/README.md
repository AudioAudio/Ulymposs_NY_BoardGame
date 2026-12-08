# 아프로도페 ver2 (Remodel Fresh01)

- 출처: 아트 AI `Aphrodope_Remodel_Fresh01.zip` (오디오 업로드, 2026-12-08). 새 리모델 원화 정면 크롭으로 새로 생성한 모델 (Candidate01 과 별개 메시). 정적 메시.
- 게임 id: `aphrodope_v2` (화면 이름 "아프로도페"). Candidate01 `aphrodope` 는 숨김(파일 유지).
- 보관 파일: GLB, 게임용 Base Color JPG, QA_REPORT.json, 정면 미리보기, Studio 입력 정면, 원화 대비 4면 비교. (FBX·PBR 보조 맵·BoardProxy·나머지 미리보기는 ZIP 에만 있음)
- 런타임 변환: `node tools/glb-to-mesh.js Aphrodope_Remodel_Fresh01.glb client/assets/characters/aphrodope_v2/aphrodope_v2.json --height 1.9 --keep-origin --texture aphrodope_v2_basecolor.jpg` (7,883 tris, 10,818 verts, 704,925 B)
- `aphrodope_v2_basecolor.jpg` = `Aphrodope_Remodel_Fresh01_BaseColor_Game.jpg` 그대로 (1024², 287,578 B, SHA-256 5819272c…).
- 초상화 `aphrodope_v2_portrait.jpg` = 리모델 원화 시트(`../Aphrodope_Remodel_Concept.png`, 1491×1055) 왼쪽 대표 일러스트 얼굴 크롭 256² (기획 요청 2026-12-08).
- Soft Clay 프리셋: Candidate01 과 같은 임시값 `SOFT_CLAY_V1_APHRODOPE` (엔쥬니소스 기반).
- 게임 측정 피부(낮): 얼굴 S0.23 V0.95, 손 S0.20 V0.95 (Candidate01 0.52/0.53 → 컨셉 살구 0.25~0.31 수준으로 해결).
- 남은 점: 옆·뒤 포니테일에 회백색 얼룩 (아트 QA 에도 기재), 뒤쪽 치마 자수 흐림. 꼭짓점 10,818 (권장 6,000 초과).
