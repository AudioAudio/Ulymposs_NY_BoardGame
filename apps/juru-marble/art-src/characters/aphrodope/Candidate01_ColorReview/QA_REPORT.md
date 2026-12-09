# Aphrodope_Candidate01 색상 검수

작업 기준은 최초 Candidate01, 게임 ID `aphrodope`다. 검수 커밋 `2d106ee905bbb79ea9b5b1afd593765e4a81c6b0`의 게임용 Base Color와 런타임 메시가 로컬 후보 ZIP의 자료와 일치함을 Git blob SHA로 확인했다.

| 기준 | 확인값 |
|---|---|
| 원본 게임용 JPG Git blob | `8ce9f7657e91d1f8a4cc95534364973a5891862b` |
| 런타임 메시 Git blob | `506d4f813422c0429cfd8c5221fcfb6c64d6bf86` |
| 런타임 삼각형 | 7,978 |
| 교체 검토 대상 | `apps/juru-marble/client/assets/characters/aphrodope/aphrodope_basecolor.jpg` |

리모델 원화의 팔레트를 기준으로 머리를 코럴 핑크, 치마를 로즈, 피부를 연한 살구, 저고리를 따뜻한 아이보리 쪽으로 조정했다. 기존 웨이브와 자수의 명암, 눈, 진주와 금장 대비를 살리면서 Base Color를 색상 범위와 메시 높이로 구분해 보정했다. 후보의 메시, UV, 자세, 셰이더와 다른 맵은 편집하지 않았다. 후면 노리개 등 원래 Candidate01의 형태와 문양은 기존 모델에 남아 있다.

비교 자료는 동일한 게임 메시와 `SOFT_CLAY_V1_APHRODOPE`의 수식 및 값을 사용해 소프트웨어로 렌더링했다. 게임 프리셋의 재질 경로와 값은 바꾸지 않았다. 낮·밤 환경 비율과 보드 카메라 거리 참고 캡처를 포함했다. 배경은 단순화했으며 실제 게임 세션과 브라우저 출력은 미검수다.

검수 JPG는 1024×1024, 328,688바이트다. SHA-256은 `5bb782e4fb79202138ca4b7d5c5b3dbadb6d78c79e7e174d31e21c3d407b7823`이다. 차이 마스크는 디코딩한 두 JPG의 채널 차이 최댓값을 비교해 5 이상을 흰색으로 표시한다.

저장소 반영과 배포는 아트 검수 대기다.
