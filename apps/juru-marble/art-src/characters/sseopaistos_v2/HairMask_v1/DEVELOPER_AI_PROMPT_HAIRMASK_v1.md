# 주루마블 — 써파이스토스 ver.2 HairMask v1 통합 적용·검수 요청

## 1. 결정 사항 및 목적
사용자가 헤어 전용 마스크 방식을 승인했습니다. 기존 JPEG 계수 편집 방식은 종료하고, 실제 게임 HairFix v3를 그대로 유지한 채 sseopaistos_v2 머리카락에만 마스크 기반 색 보정을 적용합니다. v4는 망치/눈 누수, v5는 보호 영역 변화 0이나 라벤더 후보 감소율 0.62%로 반려되었습니다. 목표는 앞머리 끝, 정수리, 옆/뒷머리의 보라 점과 줄을 제거하고, #E9F5FF 계열의 백청색 밝은 영역과 원래 명암·클레이 질감을 유지하는 것입니다. 현재 main은 검수 통과 전까지 v3 그대로 둡니다.

## 2. 패키지 및 기준 확인
- Candidate/sseopaistos_v2_hairmask.png: 실제 UV 기반 초기 후보. 최종 승인 마스크가 아닙니다.
- Review/Mask_Review.png: 기존 원본 아틀라스 기준 CPU 4방향 마스크 확인 자료(녹색=헤어 후보). 실제 게임 GPU 캡처가 아닙니다.
- Review/의 보호 마스크와 Hair_Allowed.png: 검수 참고용이며 그대로 전체 런타임 마스크로 사용하지 않습니다.
- QA_PREFLIGHT.json: 실제 파일 해시·용량·마스크 중첩 사전검사. 게임 QA가 아닙니다.
- Review/ART_AI_REPLY_v5.md, EXPERIMENT_REPORT.json: 이전 반려 및 실험 결과.

작업 전 협업 규약 및 현재 main 확인. 기준 파일 위치: apps/juru-marble/client/assets/characters/sseopaistos_v2/
- sseopaistos_v2_basecolor.jpg: 348,321 bytes, SHA-256 0e0dba5ab53a68620b9363ea241a0bbab83f70b9a993e142f4900d9b734cf69a
- sseopaistos_v2.json: 600,547 bytes, SHA-256 770c1e3c416d5fede4b5d3586b8960dd0cb70c231f03110720a2af9de6ba0c5b
두 해시가 다르면 작업을 중지하고 기준 변경을 보고합니다. JPG 재인코딩/교체 및 메시 변경 금지.

## 3. 마스크 제작 및 보정 규칙
- 1024×1024, PNG, 흑백(0=비헤어, 255=헤어). Candidate 파일은 18,558 bytes이며 흰색 219,366픽셀입니다.
- 실제 3D 메시와 UV를 사용해 머리 표면 전체를 검수하고 후보에서 누락된 앞머리 끝·정수리·옆/뒷머리·안쪽 머리와 경계 얼룩 영역을 정밀 보완합니다. 색상 범위만으로 선택하지 않습니다.
- 망치 남색 패널·손잡이·금장식, 눈·눈썹·속눈썹, 얼굴, 앞치마, 신발, 한복, 발판은 검정 고정. UV 섬 공유/충돌 시 해당 표면을 보호하고 보고합니다. 무조건 마스크 확장 금지.
- 경계는 실제 UV 섬을 기준으로 확인합니다. 여백 패딩은 사용하지 않는 UV 영역에만 허용하며 보호 텍셀로 침범하지 않습니다. 회색 경계가 필요하다면 머리 표면 안쪽에서만 제한적으로 사용합니다. 초기에는 NEAREST 및 CLAMP_TO_EDGE, mipmap 없음으로 누수부터 검증합니다. 이후 부드러운 경계나 필터 변경은 확대 검수와 보드 거리 검수를 모두 통과할 때만 허용합니다.
- 기존 후보의 보호 마스크 중첩이 0이라고 해서 의미상 완전 분리되었다고 판단하지 않습니다. 실제 표면 투영 오버레이와 근접 4방향으로 누락/오선택 확인. 완전한 분리가 불가능하면 임의로 보호 기준을 낮추거나 모델을 수정하지 않습니다.

## 4. 엔진 적용 지침
- 최종 검수 후보 마스크 추가 경로: apps/juru-marble/client/assets/characters/sseopaistos_v2/sseopaistos_v2_hairmask.png
- 현재 client/js/characters.js, engine.js, shaders/soft-clay-v1.js 및 모델/텍스처 로딩 코드를 확인하고 기존 구조에 맞게 구현합니다.
- sseopaistos_v2 에만 마스크 활성화. 다른 캐릭터와 월드는 기존 출력 유지. 기존 ver.2 Soft Clay 프리셋 수치 자체는 바꾸지 않습니다. 전용 보정 옵션을 분리하고 OFF 시 기존 v3 출력으로 복원합니다. ?shader=flat 기능은 기존 의미를 유지하고, 마스크 독립 토글(예: ?hairmask=off)을 제공합니다.
- Base Color와 UV 원점/flipY가 일치하는 마스크 텍스처를 별도 texture unit에 로드합니다. 색상 텍스처와 달리 마스크는 데이터로 취급하고 색공간 변환을 적용하지 않습니다. 마스크가 준비되지 않거나 로딩 실패 시 보정을 끕니다.
- 매 draw에서 enable 및 sampler 상태를 명확하게 설정/복원. 다른 mesh에 uniform/texture 상태 누수 금지. 추가 패스/드로우콜 없이 현재 프래그먼트에서 처리하는 방향을 우선합니다.

## 5. 색 보정 GLSL 의사코드 (참조 구현)
기존 조명·안개·야간 환경 비율·감정 발광을 유지합니다. 기존 base 샘플 또는 Soft Clay 내부 낮 기준 색을 보정할 수 있으나, 분홍빛 조명까지 남는지 확인한 뒤 최종 경로를 결정합니다. 아래는 Soft Clay 내부에서 기존 조명 결과에 국소 보정 후 기존 uCEnv를 곱하는 방식입니다. 마스크 0인 경우 기존 반환식과 완전히 동일해야 합니다. 현재 engine.js 실제 구조에 맞춰 이식하며 전체 셰이더를 교체하지 않습니다.

```glsl
// uniforms 예: uHairEnabled, uHairMask, uHairStrength
// vUV 는 기존 basecolor 와 동일 UV
vec3 hairCorrect(vec3 c) {
    const vec3 W = vec3(0.299, 0.587, 0.114);
    float y = clamp(dot(c, W), 0.0, 1.0);
    vec3 shadow = vec3(185.0,213.0,232.0)/255.0; // #B9D5E8
    vec3 mid = vec3(214.0,234.0,247.0)/255.0;    // #D6EAF7
    vec3 hi = vec3(233.0,245.0,255.0)/255.0;     // #E9F5FF
    vec3 palette = mix(shadow, mid, smoothstep(dot(shadow,W),dot(mid,W),y));
    palette = mix(palette, hi, smoothstep(dot(mid,W),dot(hi,W),y));
    vec3 chroma = palette - vec3(dot(palette,W));
    // 명암 보존: gamut 범위를 벗어날 때 색차를 줄이고 밝기 유지
    float k = 1.0;
    for (int i=0; i<3; ++i) {
        if (chroma[i] > 0.0) k = min(k, (1.0-y)/chroma[i]);
        if (chroma[i] < 0.0) k = min(k, y/(-chroma[i]));
    }
    return vec3(y) + chroma * clamp(k,0.0,1.0);
}
// softClay 의 기존 uCEnv 곱하기 직전, 기존 조명 결과를 clayColor 라고 표기
if (uHairEnabled > 0.5) {
    float m = texture2D(uHairMask, vUV).r;
    if (m > 0.0) {
        float w = clamp(m*uHairStrength,0.0,1.0);
        clayColor = mix(clayColor, hairCorrect(clayColor), w);
    }
}
// 기존과 같이 return clayColor * uCEnv;
```

초기 강도 1.0. 0=완전 원복. 목표 색은 낮 근접 밝은 부분에서 #E9F5FF에 가까운 톤이며 모든 픽셀 동일 색 강제 또는 야간 발광을 요구하지 않습니다. 의사코드는 컴파일·실제 GPU 검증 전입니다. 명도까지 동반한 잔여 얼룩은 색조만으로 해결되지 않을 수 있으니 별도 보고하고 명암 수정은 아트 검수 후 판단합니다.

## 6. 예산·보존
- JPG 350,000 bytes 이하 기존 조건은 그대로 유지(348,321 B).
- 후보 마스크 포함 JPG+메시+마스크 합계: 967,426 B. 기존 1MB 합계 기준 이하입니다. 마스크 추가로 JPG+마스크 합계는 366,879 B이므로 350KB가 전체 텍스처 합계에 적용되는지 자산 규약/기획 확인 후 보고합니다. 마스크 승인만으로 예산 제한을 임의 완화하지 않습니다. 최종 수정된 마스크 실제 용량과 GPU 메모리 증가량을 재측정합니다.
- 다른 캐릭터, 기존 모델/UV/크기/피벗/자세/ID, 텍스처 JPG, 기존 셰이더 프리셋, 월드 조명, 게임 규칙 변경 금지.

## 7. 검수 및 합격 기준
1. 마스크 OFF/ON, 디버그 마스크 오버레이를 고정된 카메라·시간대·프레임·조명에서 비교. 정면, 좌/우 정측면, 후면, 3/4, 초상화·보드 거리, 낮/밤 캡처. 이전 v5 누락된 정측면도 필수.
2. 앞머리·정수리·옆/뒷머리 라벤더 점·줄이 육안으로 유의하게 감소하고, 머리 명암·입체감·백청색 밝은 영역이 유지되어야 합니다. 새 경계 얼룩 발생 시 반려. 필요 시 기존 후보 마스크를 수정하고 재검수.
3. 보호 영역(망치/눈·눈썹·속눈썹/피부/앞치마/신발/한복/발판/금장식)은 OFF/ON에서 RGB 변화 0을 목표가 아닌 필수 조건으로 확인합니다. 동일 프레임, 동일 배경에서 독립적으로 지정한 보호 영역과 마스크 디버그를 함께 비교합니다. GPU 캡처에서 머리 실루엣 AA가 보호 영역에 섞인 경우 표본 경계 처리 방법을 별도로 기록하고 내부 영역 차이 수치를 보고합니다. 원본 JPG 해시 동일 여부와 화면 픽셀 차이는 구분합니다.
4. 라벤더 후보 감소율은 동일 머리 영역 및 동일 색상 조건을 ON/OFF에 적용해 비교합니다. 기존 v5의 후보 지표(텍스처 기준)와 GPU 화면 지표는 구분하고, 후보 수·감소율·실제 보이는 얼룩 개선 여부를 모두 기록합니다.
5. 셰이더 OFF 원복, 다른 캐릭터 출력 동일, 마스크 실패 시 fallback, 낮/밤 유지, 콘솔 오류, 드로우콜/FPS/GPU 메모리·용량 확인. 실제 GPU와 SwiftShader 여부 명시.
6. npm run offline, 실제 플레이, npm run check, npm run asset-report 및 최신 협업 규약상 필수 테스트 실행. 미실행 항목 통과 처리 금지.

## 8. 납품 및 협업
- 개발 AI: 후보 마스크 실제 UV 검증/필요 시 정밀 보완, 국소 셰이더 구현, OFF/ON 비교 캡처 및 QA 제공. 아트 AI: 머리 색감과 보호 영역, 최종 마스크 및 화면 검수.
- 검수 문서: docs/art/characters/sseopaistos/v2/REVIEW_HAIRMASK.md
- 캡처: docs/art/characters/sseopaistos/v2/screenshots/hairmask-v1/
- 최종 후보 마스크와 QA_REPORT.json에 기준 JPG·메시 해시, 마스크 해시·바이트·백색 픽셀 수, 보호 영역별 화면 변화 픽셀 수/최대 채널 차이, 라벤더 후보 전후 수와 감소율, GPU·성능·테스트 결과, 실제 적용 코드 위치·값, 잔여 문제를 기록.
- 실제 게임 검수 및 아트 승인 전 main의 v3를 유지합니다. 자동 배포되는 main에 미검수 변경을 반영하지 않습니다. 협업 규약에 따른 승인 후 반영하고 커밋 ID 전달.

— 아트AI
