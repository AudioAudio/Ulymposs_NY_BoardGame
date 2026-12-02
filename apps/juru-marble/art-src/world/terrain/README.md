# 지형 메시 (지면 + 산신당 언덕) — 후보 03 원본과 개발 검수

이 폴더는 **원본 보관용**입니다(배포에 포함되지 않음). 게임은 `client/assets/world/terrain/` 의 변환본을 씁니다.

- 원본 출처: 브랜치 `asset/terrain-raw-v1`, 커밋 `2d9b480b`, `art-handoff/terrain-raw-v1/Candidate_03/` (아트 AI 납품, 바이트 그대로 복사)
- 원본 GLB·FBX·2048² 텍스처·프리뷰·`Alignment_Check.json`·`Guide_Overlay.png`·`Source_Tripo/` 는 수정하지 않았습니다.
- `QA_dev/` 는 개발 쪽 재측정 결과(높이 검사·구조·Blender 재임포트)와 측정 스크립트입니다.

## 런타임 변환 (게임 적용본)

| 단계 | 명령·설정 | 결과 |
| --- | --- | --- |
| 텍스처 | `Textures/Texture_01.jpg` 2048² → **1024²**, Pillow LANCZOS, JPEG 품질 85 (`docs/art/ASSET_BUDGET.md` T1 지형 1024²) | `client/assets/world/terrain/terrain_basecolor.jpg` (28KB) |
| 메시 | `node tools/glb-to-mesh.js art-src/world/terrain/Terrain_Candidate_03.glb client/assets/world/terrain/terrain.json --keep --texture terrain_basecolor.jpg` | juru-mesh-2, 파트 1, 꼭짓점 3,938, 삼각형 7,872, 원본 좌표 유지 (316KB) |

- `--keep`: 이번에 `glb-to-mesh.js` 에 추가한 옵션. 원본 좌표·크기를 그대로 둡니다(캐릭터용 가운데 정렬·높이 맞춤을 하지 않음). 옵션 없이 쓰면 이전과 출력이 같습니다(토끼 변환본과 바이트 비교로 확인).
- 연결: `client/js/world.js` 의 `TERRAIN = { modelUrl: 'assets/world/terrain/terrain.json', mode: 0 }`. 불러오면 기본 도형 지면(원판 2 + 풀밭 패치 26 + 언덕 구)만 지형 메시로 바꿉니다. 실패하면 기본 지면 그대로.
- 비교: 주소에 `?terrain=old` 를 붙이면 예전 기본 도형 지면으로 그립니다.
- `board-data.json`, 노드 좌표, `World.groundY`, 이동 규칙·게임 로직은 바꾸지 않았습니다.
