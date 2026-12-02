# 주루마블 — 써파이스토스 ver.2 독립 캐릭터 / ArtTune v1

기존 써파이스토스 v1을 교체하지 않습니다. 신규 ID 제안: `sseopaistos_v2`, 표시명 `써파이스토스 ver.2`. 제울스의 기존 mode 4 Soft Clay 식을 사용하고 v2 전용 조명/채도 값만 추가합니다. 원본 FBX/GLB/PBR은 Source의 원본 ZIP에 그대로 보존했습니다.

게임에 필요한 파일은 Runtime의 JSON/JPG 두 개입니다. 원본 GLB의 9개 메시·12개 primitive·7개 머티리얼을 노드 변환을 적용해 단일 파트와 1024² 아틀라스로 통합했습니다. 단색 재질은 GLTF linear RGB에서 sRGB로 변환해 아틀라스 하단에 배치하고, 기존 Base Color는 세로 992px로 리샘플링하고 UV를 대응 조정했습니다. 원본 메시/포즈/삼각형은 유지했지만 런타임 UV 및 색상 저장 방식은 변경되었습니다. 정점은 동일한 반올림 속성만 병합했습니다. 발판 중심 (0,0,0), 높이 1.9, +Y 상단, +Z 정면. 리깅·애니메이션 없음.

원본 GLB 7,983 triangles / 9,106 vertices, Runtime 7,983 triangles / 8,944 vertices, 1파트, JPG 346,090 B + JSON 600,547 B = 946,637 B. 정점 6,000 예산은 초과(2,944), 임시 검수용. 원본 보고서의 측후면 머리/치마 작은 텍스처 점 및 재구성 손/발판 형태는 그대로 유지했습니다. GPU 검수 및 FBX 독립 재임포트 미실시. 비교 이미지는 실제 런타임 메시·아틀라스를 CPU 직교 렌더링하여 동일 조건에서 제울스 프리셋과 비교한 것입니다. 원본 렌더는 조명/카메라가 다릅니다. 게임의 실제 fog/night/반사광 및 성능은 개발 검수 필요. GitHub 미등록.


## Hair color hotfix v1
- Runtime/sseopaistos_v2_basecolor.jpg only updated.
- Goal: shift hair from purple-lavender toward very light sky blue / near-white while preserving existing shading and the rest of the character.
- No mesh, UV, pivot, scale, animation, or shader logic changes.
- This hotfix is intended for sseopaistos_v2 only.
