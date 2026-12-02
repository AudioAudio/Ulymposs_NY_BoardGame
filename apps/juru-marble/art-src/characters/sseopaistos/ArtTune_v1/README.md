# 주루마블 — 써파이스토스 v1 / ArtTune v1

원본 스태츄 v1의 외형, 좌측 망치, 우측 펼친 손, 발판, UV, 정점·삼각형을 유지. 실제 게임은 Base Color만 사용하므로 PBR 원본은 Source에 보존하고 런타임 JPG로 압축. 원본 SHA-256 보고서 전 항목 일치.

## 적용
- Runtime/sseopaistos.json + sseopaistos_basecolor.jpg: 자체 WebGL 엔진 juru-mesh-2, +Y up, +Z front, 높이 1.9, 바닥 중심 원점. GLB의 top-left UV를 그대로 사용하고 뒤집지 않음. 모델 전체 bounds로 X/Z 재중심하지 않음.
- Runtime/Sseopaistos_Runtime.glb: 원본 높이 약 1.00137, 동일한 geometry buffer, JPEG 내장, PBR 추가 맵 제거. JSON과 GLB를 중복 로딩하지 않음.
- Shader/Sseopaistos_Preset.js 및 Game_Preset.json: 실제 엔진 mode 4의 캐릭터별 프리셋에 연결. 기존 soft-clay-v1 수식과 야간 환경 보정 유지. bg/tile/outline은 실험실용.
- Sseopaistos_ToonLab.html: 오프라인 실험실, 제울스 기준 비교 프리셋 포함.
- Preview: CPU 렌더링(동일 모델/카메라로 제울스 프리셋 vs 전용 프리셋); 실제 GPU/게임 검수 아님.
- Source: 납품 원본 ZIP(FBX, PBR GLB, 원본 텍스처 등) 그대로 보존.

## 검수
7,960 Triangles, 5,785 vertices, 1 mesh/material, 1 UV, 1024². 런타임 JSON+JPG 827,239 bytes. 원본 모델링/텍스처 그림 수정 없음. JPG 압축만 적용. 원본 QA가 지적한 발판 측면 문양 반복은 보존하며 별도 수정 가능. FBX는 원본 보존, 독립 재임포트 미실시. WebGL 컨텍스트 생성 실패로 GPU 검증 불가. HTML JS 문법 및 GLB geometry buffer 동일 검증 완료. 게임 적용·성능 검수는 개발 담당.
