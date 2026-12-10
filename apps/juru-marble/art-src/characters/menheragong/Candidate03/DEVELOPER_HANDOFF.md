# 멘헤라공 Candidate03 개발 검토 인계

게임 ID는 `menheragong`입니다. 이 패키지는 재작업 판정의 후보 자료입니다. 적용과 배포는 오디오의 채택 승인 이후 단계입니다.

- ZIP은 `C:\jurumarble\Menheragong_Candidate03.zip`에 있습니다. 런타임 후보는 `Runtime/menheragong.json`과 `Runtime/menheragong_basecolor.jpg`입니다. 원본 비교용 Tripo GLB는 ZIP의 `Source/Tripo_export.glb`입니다.
- 검수 대상은 GitHub `main` 커밋 `379cc4dee0484a6505525981ce53a2e711dde083`입니다. 기존 `client/assets/characters/menheragong/`의 Candidate01 ArtTune v1을 기준으로 같은 타일·카메라·조명에서 모델 뷰어 A/B를 진행했습니다. `SOFT_CLAY_V1_MENHERAGONG`과 두 파일의 로드를 확인했습니다.
- 기술 실측은 7,388 triangles, UV 이음새 포함 런타임 5,719 정점, 1파트·1머티리얼입니다. GLB·FBX 높이는 1.9이며 발판 하단 중앙 피벗, +Y 위·+Z 정면입니다.
- 얼굴 확대에서 안경 테와 눈 주변의 모서리가 두드러집니다. 헤어의 백색감과 아이보리 저고리의 분리, 야간 보드 거리에서의 작은 미소, 치마 앞단 문양의 어두운 틈을 재검수해 주세요. 오른손과 볼, 왼손과 지팡이, 양발과 발판의 접점은 확대 자료를 참조할 수 있습니다.
- `Preview/`는 Blender 참고 렌더입니다. `Game/`에는 오프라인 빌드의 실제 렌더와 에셋 리포트가 있습니다. `Comparison/`에는 낮·밤 A/B, Candidate02 참고 뷰, UV 색 보정 증빙이 있습니다. 기존 보정 이력, 파일별 해시, 실측값, 남은 항목은 `QA_REPORT.json`에 기록했습니다.
- 기준 빌드 시뮬레이션·재접속·Cloudflare 검사와 후보 적용 복사본의 오프라인 로드 테스트·에셋 리포트가 통과했습니다.
