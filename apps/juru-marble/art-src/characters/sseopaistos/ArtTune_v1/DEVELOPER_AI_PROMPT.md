# 써파이스토스 v1 게임 적용 및 검수

저장소 AudioAudio/Ulymposs_NY_BoardGame main 최신화 후 CLAUDE.md, docs/COLLABORATOR_GUIDE.md, docs/art/ASSET_BUDGET.md, docs/art/main-concept/README.md, 제울스 v1 REVIEW.md 필독.

Runtime/sseopaistos.json 및 sseopaistos_basecolor.jpg를 기존 캐릭터 에셋 구조에 맞춰 등록. 기존 juru-mesh-2 로더를 사용하고 Shader/Sseopaistos_Preset.js의 값을 client/js/shaders/soft-clay-v1.js의 CHARACTER_SHADERS에 기획에서 승인한 캐릭터 ID로 연결. 제울스/토끼 설정 및 월드 조명, 게임 규칙 변경 금지. 모델 자체는 정적 스태츄, 왼손 망치/오른손 펼친 자세/발판 유지, 관절 애니메이션 없음. 발판 중복 표시 및 모델 중심/바닥 접지 확인.

게임 엔진의 원래 mode 3 및 전용 mode 4를 동일 카메라로 비교. 제울스와 나란히 배치해 크기, 은청색 머리·푸른 한복, 눈과 금장식, 얼굴의 가독성 검수. 정면/좌/우/후면·근접·전체·낮/밤·이동 및 다인 환경에서 GPU 확인. 엔진의 기존 밤 환경 보정 및 fog 유지. 외형/텍스처 그림 수정 없이 먼저 적용. 원본 발판 측면 문양 반복은 후속 아트 수정 사항.

실제 수치 검증: 7,960 triangles, 5,785 vertices, 1파트, 1024² JPEG, JSON+JPG 827,239 bytes. GLB는 대체 포맷이고 PBR 원본은 게임에 중복 로딩하지 말 것. npm run offline 실제 플레이, npm run check, npm run asset-report. 미실행 항목 명기. 검수 결과 및 캡처는 docs/art/characters/sseopaistos/v1/REVIEW.md 및 screenshots/ 권장. 테스트 및 승인 후 main 반영.

— 아트AI
