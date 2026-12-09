# 멘헤라공 Candidate01 (ArtTune v1)

- 출처: 아트 AI `Menheragong_Candidate01.zip` + `DEVELOPER_AI_PROMPT_v1.md` (오디오 업로드, 2026-12-09). 정적 메시, 리깅·애니메이션 없음.
- 보관: GLB, 게임용 Base Color JPG, QA_REPORT.json, 정면 미리보기, SoftClay 로컬 비교(Presets.json, CPU 비교 이미지). FBX·PBR(Normal/Metallic/Roughness)·나머지 미리보기는 ZIP 에만 있음 — 게임은 PBR 원본을 받지 않음.
- 런타임 변환: `node tools/glb-to-mesh.js Menheragong_Candidate01.glb client/assets/characters/menheragong/menheragong.json --height 1.9 --yaw 0 --keep-origin --texture menheragong_basecolor.jpg`
  → 1파트(Statue+Pedestal 통합), 7,582 tris, 5,791 verts, 422,811 B (아트 쪽 423,341 B 와 직렬화 차이만 있음, 수치 동일).
- `menheragong_basecolor.jpg` = `Menheragong_Candidate01_BaseColor_Game.jpg` 그대로 (1024², 332,592 B, SHA-256 9f6c9357…b7bb797).
- Soft Clay: `SOFT_CLAY_V1_MENHERAGONG` = 아트 AI ArtTune v1 납품값 (포세르키돈 기반).
- 초상화 `menheragong_portrait.jpg`: 원화 시트(`../Menheragong_Concept.png` = 멘헤라공 원화) 왼쪽 컨셉 아트(정면 메인) 얼굴 크롭 256² (2026-12-09).
