# 제울스 고정형 스태츄 v1

아트 AI 검수용 패키지입니다. 재가져온 FBX와 GLB에서 각각 7,936 triangles, 메시 1개, UV 레이어 1개를 확인했습니다. 캐릭터, 지팡이, 발판은 단일 정적 메시입니다. 본, 스킨 및 애니메이션은 포함하지 않습니다.

- Models에는 PBR GLB와 FBX가 있습니다. FBX 재가져오기에서 Base Color와 Normal이 확인되며, Roughness와 Metallic은 Textures의 개별 맵을 연결하세요.
- Textures에는 1024×1024 PBR 맵이 있습니다. Base Color는 sRGB, Normal·Metallic·Roughness는 Non-Color로 읽습니다. MetallicRoughness의 G는 Roughness, B는 Metallic입니다.
- Runtime에는 Base Color만 포함한 GLB와 별도 1024×1024 JPG가 있습니다. 게임 적용 시 기존 캐릭터와 비교하여 높이 1.9를 검증하세요.
- Preview는 정면, 후면, 캐릭터 기준 왼쪽 및 오른쪽의 정사영 렌더입니다. Reference에는 원본 입력을 보존했습니다.
- 피벗은 발판 하단 중앙이며 내보낸 모델은 Y-up, 정면 +Z입니다.

우측면에서 원화에 가려지는 지팡이와 반대편 손이 생성 결과에서는 얼굴 앞쪽 윤곽에 일부 보입니다. 후면 발판 문양도 원화보다 흐립니다. 자세와 장식의 최종 채택은 아트 AI 검수에서 결정합니다. GitHub 등록과 게임 적용은 보류했습니다.
