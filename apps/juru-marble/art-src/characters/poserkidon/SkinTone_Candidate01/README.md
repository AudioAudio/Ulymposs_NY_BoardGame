# 포세르키돈 SkinTone Candidate01

- 출처: 아트 AI `Poserkidon_SkinTone_Candidate01.zip` (오디오 업로드, 2026-12-04). 새로 생성한 모델(새 메시·UV + 새 텍스처).
- 여기에는 런타임 변환에 필요한 파일만 보관: GLB, 게임용 Base Color JPG, QA_REPORT.json, 정면 미리보기. (FBX·PBR 보조 맵·BoardProxy 렌더는 ZIP 에만 있음)
- 런타임 변환: `node tools/glb-to-mesh.js Poserkidon_SkinTone_Candidate01.glb client/assets/characters/poserkidon/poserkidon.json --height 1.9 --keep-origin --texture poserkidon_basecolor.jpg` (7,900 tris, 6,550 verts, 471,050 B)
- `poserkidon_basecolor.jpg` = `Poserkidon_SkinTone_Candidate01_BaseColor_Game.jpg` 그대로 (1024², 284,752 B, SHA-256 `624e0b75…`).
- 게임 내 A/B 검수: `/mnt/project-files/characters/poserkidon-v1/skintone-candidate01/`. 발판이 세이지 → 연민트로 바뀌는 것 포함해 기획 승인(2026-12-04 13:05 UTC).
