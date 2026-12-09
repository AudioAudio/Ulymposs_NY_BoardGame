# 멘헤라공 Candidate02 (검수용, menheragong_c02)

- 출처: `Menheragong_Candidate02.zip` (오디오 업로드, 2026-12-09, Tripo 새 모델링). 정적 메시.
- 보관: 런타임 GLB(`Menheragong_Candidate02_Game.glb`, 7,950 tris, 1024² 임베디드), QA_REPORT.json, 런타임 정면·후면 미리보기, ZIP 안 셰이더 파일(=Candidate01 프리셋과 같은 값).
  원본 고해상 GLB(997,760 tris, 7.8MB)·FBX(31MB)·2048 PBR 은 ZIP 에만 있음.
- 변환: `node tools/glb-to-mesh.js Menheragong_Candidate02_Game.glb client/assets/characters/menheragong_c02/menheragong_c02.json --height 1.9 --yaw -90 --keep-origin --texture menheragong_c02_basecolor.jpg`
  (런타임 GLB 가 옆(+X)을 보고 있어 yaw -90 으로 정면 맞춤) → 7,950 tris, 7,199 verts
- `menheragong_c02_basecolor.jpg` = GLB 임베디드 Base Color PNG(1024²) → JPG q90 (288,903 B)
- 셰이더: 오디오가 전달한 아트 AI Soft Clay Preset v2 → `SOFT_CLAY_V1_MENHERAGONG_V2` (bg·tile 은 미리보기용이라 제외)
- 초상화: 기존 멘헤라공 원화 초상화 공용
- 아트 QA 지적: 베레모 윗면·발판 아래 얇은 돌출면, 발판 공작 장식 없음, 단순화 뒤 일부 각짐·눈 텍스처 왜곡
