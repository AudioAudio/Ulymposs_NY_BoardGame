# 주루마블 — 써파이스토스 ver.2 독립 캐릭터 / ArtTune v1

기존 써파이스토스 v1을 교체하지 않습니다. 신규 ID 제안: `sseopaistos_v2`, 표시명 `써파이스토스 ver.2`. 제울스의 기존 mode 4 Soft Clay 식을 사용하고 v2 전용 조명/채도 값만 추가합니다. 원본 FBX/GLB/PBR은 Source의 원본 ZIP에 그대로 보존했습니다.

게임에 필요한 파일은 Runtime의 JSON/JPG 두 개입니다. 원본 GLB의 9개 메시·12개 primitive·7개 머티리얼을 노드 변환을 적용해 단일 파트와 1024² 아틀라스로 통합했습니다. 단색 재질은 GLTF linear RGB에서 sRGB로 변환해 아틀라스 하단에 배치하고, 기존 Base Color는 세로 992px로 리샘플링하고 UV를 대응 조정했습니다. 원본 메시/포즈/삼각형은 유지했지만 런타임 UV 및 색상 저장 방식은 변경되었습니다. 정점은 동일한 반올림 속성만 병합했습니다. 발판 중심 (0,0,0), 높이 1.9, +Y 상단, +Z 정면. 리깅·애니메이션 없음.

원본 GLB 7,983 triangles / 9,106 vertices, Runtime 7,983 triangles / 8,944 vertices, 1파트, JPG 346,090 B + JSON 600,547 B = 946,637 B. 정점 6,000 예산은 초과(2,944), 임시 검수용. 원본 보고서의 측후면 머리/치마 작은 텍스처 점 및 재구성 손/발판 형태는 그대로 유지했습니다. GPU 검수 및 FBX 독립 재임포트 미실시. 비교 이미지는 실제 런타임 메시·아틀라스를 CPU 직교 렌더링하여 동일 조건에서 제울스 프리셋과 비교한 것입니다. 원본 렌더는 조명/카메라가 다릅니다. 게임의 실제 fog/night/반사광 및 성능은 개발 검수 필요. GitHub 미등록.


## Hair color hotfix v1
- Runtime/sseopaistos_v2_basecolor.jpg only updated.
- Goal: shift hair from purple-lavender toward very light sky blue / near-white while preserving existing shading and the rest of the character.
- No mesh, UV, pivot, scale, animation, or shader logic changes.
- This hotfix is intended for sseopaistos_v2 only.


## Hair color hotfix v3

HairFix v1 납품 ZIP의 JPG를 기준으로, 실제 Runtime 메시의 UV와 머리 위치 및 색상 조건을 결합하여 헤어 마스크를 구성했습니다. JPEG 계수 편집으로 보호 UV의 RGB를 보존하고 progressive/Huffman 최적화했습니다.

- 교체 파일: Runtime/sseopaistos_v2_basecolor.jpg (1024×1024, 348,321 bytes)
- 보호 UV 마스크 내 RGB 변화: 0/361,985 픽셀 (Pillow/libjpeg 디코딩)
- 헤어 마스크 내 변경: 223,198/230,121 픽셀
- 실제 UV 미할당/패딩 변경: 181,974 픽셀. 전체 텍스처 픽셀 변경 405,172.
- 헤어 밝은 10% 평균 RGB: v1 (230.47,233.69,254.25), v2 (231.09,241.72,253.83), v3 (235.98,248.38,254.77). 목표 #E9F5FF=(233,245,255).
- 메시, UV, 셰이더, ID 변경 없음. 기존 파일은 패키지에 넣지 않았습니다.

주의: 헤어 마스크는 자동 기하/색상 분류 후 4방향 시각 확인한 추정 마스크입니다. 실제 화면에서 필터링/밉맵 및 밤 조명 영향을 받으며, 일부 머리 UV 경계에 미세한 색상 잔상이 남아 있습니다. 실제 GPU 검수 후 승인 바랍니다.

Preview/UV_Diff_Annotated.png: 녹색=헤어 변경, 파랑=미할당 패딩 변경, 빨강=보호 UV 변경(0).
Preview/Exact_RGB_Diff.png: 흰색=실제 RGB 변경, 검정=동일.
Preview/Hair_UV_Mask.png 및 Protected_UV_Mask.png: 흰색=대상.
Preview/Comparison_4Versions.png: 동일 카메라/셰이더의 CPU 근사 비교.
Preview/Mask_Projected_4Views.png: 녹색=헤어 마스크.
