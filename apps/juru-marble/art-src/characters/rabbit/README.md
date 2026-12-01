# 주루마블 토끼 캐릭터 v1

정면·좌측면·후면 원본을 Tripo Studio H3.1 멀티뷰에 사용하고 Blender 4.3.2에서 후처리했습니다. 우측면은 Tripo 다중 시점 결과에 포함된 추정 형상입니다. 작업 ID는 `01a23002-3014-7745-96d3-ba011a371279`입니다.

## 모델

- `Rabbit.glb`와 `Rabbit.fbx`에 캐릭터 `Rabbit_Character` 6,208삼각형, 받침대 `Rabbit_Base` 1,740삼각형이 들어 있습니다.
- 두 메시의 원점은 받침대 밑면 중앙에 있습니다. Blender에서 높이는 1 Blender 단위이고 Z가 위, −Y가 정면입니다. 보드에 맞춰 임포트 스케일을 조정하세요.
- 두 파일의 Blender 재임포트에서 메시 분리, 삼각형 수, 피벗, 리깅 및 애니메이션 유무를 확인했습니다.

## 재질

세 PNG는 모두 1024 × 1024입니다.

| 맵 | 색 공간과 사용 |
| --- | --- |
| `Textures/Rabbit_BaseColor.png` | sRGB, Base Color |
| `Textures/Rabbit_Normal.png` | 선형, 탄젠트 공간 OpenGL (+Y) Normal |
| `Textures/Rabbit_OcclusionRoughnessMetallic.png` | 선형, R = Occlusion, G = Roughness, B = Metallic |

GLB에는 Base Color, Normal, Metallic/Roughness가 연결되어 있습니다. FBX를 Blender로 다시 열었을 때 Base Color와 Normal 이미지가 복원됐습니다. FBX를 게임 엔진에 가져온 뒤 동봉한 ORM의 채널을 엔진 재질에 연결하세요. AO는 동봉된 ORM의 R 채널에서 사용할 수 있습니다.

## 프리뷰와 검수

`Previews/`에 최종 GLB 기준 정면, 좌측면, 후면, 우측면, 원근 렌더가 있습니다. `References/`에는 입력 PNG 4장 원본이 있습니다.

오른쪽 꽃핀의 끝이 정확한 좌측 투영에서 머리 윤곽 위로 조금 보입니다. 원본의 한복 꽃무늬를 바탕으로 생성했으며 개별 꽃의 위치와 형상은 달라졌습니다. 크림색 후면 리본과 보라색 고름을 확인했습니다. 실제 게임 엔진 임포트는 아직 검증하지 않았습니다. 검사별 결과는 `QA_REPORT.json`에 기록했습니다.
