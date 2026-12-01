# 설날 파스텔 클레이 — 토끼 셰이더 후보 v1

기준: ../../main-concept/README.md 및 승인된 분홍 한복 토끼 원화. 런타임 적용 전 후보이며 전체 캐릭터 공통 확정본이 아니다.

- Rabbit_Game_Preset.json: 적용용 설정 (원본 실험실 v1 값).
- Rabbit_Concept_Preset.json: 검수 배경/타일 표시만 다름.
- ToonLab_Fragment_Reference.glsl: 원본 실험실 fragment main 발췌. 독립 실행 셰이더가 아니며 엔진 전체를 교체하지 않는다.
- DEVELOPER_AI_PROMPT.md: 적용 및 검수 요청.

원본 납품 ZIP: JuruMarble_ToonLab_ArtTune_v1.zip, SHA-256 7ed42f4c591f47a0d76481c6972b035276dab05a04672f30593d405122b0f967. ZIP에는 HTML, Comparison.png, Turnaround.png, Rabbit_Concept_Front.png, README.txt, JSON 2종이 포함된다. 현재 GitHub에는 텍스트 전달 자료만 등록하고, ZIP 및 HTML/PNG는 별도 다운로드본으로 전달한다.

실험실 내장 모델: 7,948 triangles, Base Color JPG 1024x1024. 메시/UV/텍스처와 원래 GLSL 공식은 수정하지 않았다. 실험실은 PBR 노멀/러프니스를 사용하지 않는다. 비교 렌더는 CPU 근사이며 WebGL GPU 검수 미실시. ZIP 무결성 확인. 현재 게임의 모델은 별개일 수 있으므로 실제 에셋 통계를 재측정한다. 게임 코드는 이 납품에서 변경하지 않는다.

uniform 매핑: uMix=shadingMix, uAmbK=ambK, uSunK=sunK, uToon=toonAmt, uBands=bands, uTh=th, uSoft=soft, uWrap=wrap, uShadowS=shadowStr, uRimK=rimK, uRimP=rimPow, uRimLit=rimLitOnly(0/1), uBright=texBright, uSat=texSat, uShadowC=shadowColor, uRimC=rimColor, uOutC=outlineColor, uSun=sun, uSky=sky, uGround=ground. 색은 RGB 0~1. az/el은 degree를 radian으로 변환하고 sunDir=[sin(az)*cos(el),sin(el),cos(az)*cos(el)]. bg/tile은 실험실 보기 옵션이지 월드 변경 요구가 아니다. outline=0.
