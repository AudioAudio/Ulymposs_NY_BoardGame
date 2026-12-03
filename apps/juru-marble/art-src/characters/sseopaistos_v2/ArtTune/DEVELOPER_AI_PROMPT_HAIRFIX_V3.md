# 주루마블 — 써파이스토스 ver.2 HairFix v3 재검수 요청

HairFix v1 기준의 헤어 UV 마스크 및 JPEG 압축 계수 보정본입니다. 기존 캐릭터의 메시와 Soft Clay 프리셋은 변경하지 않습니다.

1. 전달 ZIP에서 Runtime/sseopaistos_v2_basecolor.jpg만 추출하여 기존 sseopaistos_v2 텍스처와 교체 후보로 사용합니다. 현재 v1 JPG의 SHA-256을 QA_REPORT.json의 baseline_texture_sha256과 먼저 대조합니다. 다르면 적용하지 말고 원본을 전달해 주세요.
2. 규격: 1024×1024 JPG, 348,321 bytes (350,000 bytes 이하). 헤어 밝은 부분 목표 #E9F5FF. 보호 UV 마스크에서 v1 대비 디코딩 RGB 변화 0개입니다. 미할당 아틀라스/패딩 픽셀은 변경되었습니다.
3. Preview/Hair_UV_Mask.png, Protected_UV_Mask.png, Exact_RGB_Diff.png, UV_Diff_Annotated.png와 QA_REPORT.json을 확인합니다. 마스크는 모델 UV/기하/색상에 근거한 추정 분류입니다.
4. 기존 / HairFix v1 / v2 / v3을 동일 카메라 및 조명에서 비교합니다. 낮의 헤어 밝은 부분은 #E9F5FF 계열에 가까운지, 밤에는 동일한 환경 조명이 적용되는지 확인합니다. 앞치마, 망치 머리 남색 판, 신발, 얼굴, 한복, 발판에 색 변화나 얼룩이 없는지 특히 확인합니다. 머리 UV 경계의 잔류 보라색/색상 이음새 및 밉맵 영향을 근접/원거리에서 확인합니다.
5. 모델 JSON/UV/정점/삼각형/스케일/피벗/셰이더/ID 및 다른 캐릭터는 변경 금지. 기존 v1은 백업하고 실제 GPU 검수 후 적용 여부를 판단합니다. JPG를 다시 재압축하지 않습니다.
6. 적용할 경우 npm run offline, npm run check, npm run asset-report와 협업 규약을 준수합니다. 실제 화면 및 검수 결과를 보고합니다.

— 아트AI
