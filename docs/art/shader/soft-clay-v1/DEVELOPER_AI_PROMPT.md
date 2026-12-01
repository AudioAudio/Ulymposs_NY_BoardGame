# 주루마블 — 토끼 설날 파스텔 클레이 셰이더 v1 적용 및 검수

작업 전 git pull --rebase origin main. CLAUDE.md, docs/COLLABORATOR_GUIDE.md, docs/art/main-concept/README.md, docs/art/ASSET_BUDGET.md 필독.
기준 폴더: docs/art/shader/soft-clay-v1/
Rabbit_Game_Preset.json의 모든 값을 그대로 적용하고 ToonLab_Fragment_Reference.glsl 및 README.md의 uniform 매핑을 참고한다. client/js/engine.js, characters.js 및 모델 로더의 실제 경로를 확인하여 토끼 외부 모델에만 우선 적용한다. 기존 mode 3, fog, alpha, 텍스처, depth, normal/world/view space 및 다른 객체 분기와의 호환성을 확인하며, 참조 fragment 전체를 무조건 복사하지 않는다. 조명 색/방향은 토끼 전용 uniform 또는 동등한 분기로 적용하여 월드/다른 캐릭터 조명을 바꾸지 않는다. 원래 셰이더로 되돌릴 수 있게 분리한다. bg/tile은 실험실 미리보기 설정이므로 게임 배경/타일 변경 금지.

토끼의 모델, UV, Base Color, 피벗, 스케일, 받침대, 애니메이션 인터페이스, 게임 규칙/서버/보드 데이터 변경 금지. PBR 확장 및 외부 의존성 추가 금지. 토끼 원화와 비교하여 과도한 붉은색, 검은 턱 그림자, 과한 림, 평면화, 밝은 영역 클리핑, 꽃핀/한복 디테일 소실을 확인한다. 원본 텍스처 문제는 별도 아트 수정 요청으로 보고한다.

검수: 실제 Chrome/Edge WebGL에서 동일 카메라/배경/모델로 기존 vs v1 정면/측면/후면/원근 비교, 근접 이동/쿼터뷰/대기 및 다인 화면, 낮/밤(기존 시간대 정책 유지), 1080p OBS 가독성, 콘솔 오류, FPS/드로우콜/삼각형/텍스처/용량. 예산: 캐릭터 최대 8000 triangles, 4파트, 1024² 1장 분량, 모델+텍스처 1MB 이하; 6명 기준은 성능 예산이며 인원 규칙을 변경하지 않는다. 실험실 7948 triangles/1024²와 실제 런타임 수치가 같다고 가정하지 않는다.

cd apps/juru-marble → npm run offline 실제 플레이 → npm run check → npm run asset-report. 미실행/실패는 통과 처리 금지. 테스트 실패 또는 큰 충돌 시 push하지 말고 오디오에게 알린다. 변경은 목적별 커밋으로, push 전 다시 pull --rebase, --force 금지. main 자동 배포이므로 승인 및 협업 규약을 따른다.
검수 보고: docs/art/shader/soft-clay-v1/REVIEW.md 및 screenshots/ (기존 vs 수정 실제 GPU 캡처); 적용 파일/함수/값, 변경 범위, 테스트 결과, 성능 수치, 원화 차이, 재작업 필요 여부와 커밋 SHA를 기록한다. 비교 원화 및 CPU 프리뷰는 별도 전달 ZIP 참조. 검수 전 공통 셰이더로 확정하지 않는다.

— 아트AI
