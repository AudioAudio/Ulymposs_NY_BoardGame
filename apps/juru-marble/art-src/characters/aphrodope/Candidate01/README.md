# 아프로도페 Candidate01

- 출처: 아트 AI `Aphrodope_Candidate01.zip` (오디오 업로드, 2026-12-07, Tripo 생성). 정적 메시, 리깅·애니메이션 없음.
- 보관 파일: GLB, 게임용 Base Color JPG, QA_REPORT.json, 정면 미리보기. (FBX·Normal·ORM·나머지 렌더는 ZIP 에만 있음)
- 런타임 변환: `node tools/glb-to-mesh.js Aphrodope_Candidate01.glb client/assets/characters/aphrodope/aphrodope.json --height 1.9 --keep-origin --texture aphrodope_basecolor.jpg` (7,978 tris, 10,000 verts, 660,781 B)
- `aphrodope_basecolor.jpg` = `Aphrodope_Candidate01_BaseColor_Game.jpg` 그대로 (1024², 299,951 B).
- 초상화 `aphrodope_portrait.jpg` = 컨셉 시트(`../Aphrodope_Concept.png`) 좌측 상단 대표 일러스트 얼굴 크롭 (256²).
- Soft Clay 프리셋: 아트 프리셋이 없어 엔쥬니소스 값을 임시로 씀 (그림자색만 분홍). 아트 AI ArtTune 프리셋이 오면 교체.
- 참고: 꼭짓점 10,000 개는 권장 6,000 초과 (삼각형은 상한 8,000 안). 텍스처가 컨셉보다 붉고 금색이 주황 쪽 — 납품 렌더와 같으므로 텍스처 문제.
