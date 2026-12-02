// 설날 파스텔 클레이 셰이더 v1 (토끼 전용 후보) — 아트 납품 docs/art/shader/soft-clay-v1/Rabbit_Game_Preset.json 의 값 그대로
// 엔진 mode 4 로 그립니다 (client/js/engine.js). 공통 셰이더로 확정되기 전까지는 CHARACTER_SHADERS 에 등록된 캐릭터에만 씁니다.
// bg / tile / outline / outlineColor 는 실험실 미리보기용 값이라 게임에서는 쓰지 않습니다.
export const SOFT_CLAY_V1 = {
  shadingMix: 1, ambK: 0.81, sunK: 0.32, toonAmt: 0.08, bands: 3, th: 0.12, soft: 0.22, wrap: 0.35,
  shadowColor: '#D49BAE', shadowStr: 0.1, rimK: 0.045, rimPow: 3.2, rimColor: '#FFF3ED', rimLitOnly: true,
  outline: 0, outlineColor: '#4a2c2a', texBright: 1.08, texSat: 0.58,
  sunAz: -30, sunEl: 50, sun: '#FFF1DA', sky: '#FFF2F5', ground: '#F6CCC7',
};

// 제울스 v1 — soft-clay-v1 을 그대로 쓰되 채도·밝기 보정만 완화 (토끼 값 texSat 0.58 은 아이보리 한복·금장식·얼굴이 흐려짐)
//   비교 검수: docs/art/characters/jeuls/v1/REVIEW.md
export const SOFT_CLAY_V1_JEULS = { ...SOFT_CLAY_V1, texBright: 1.04, texSat: 0.85 };

// 써파이스토스 v1 — 아트 AI ArtTune v1 납품값 그대로 (art-src/characters/sseopaistos/ArtTune_v1/Shader/Sseopaistos_Preset.js)
//   비교 검수: docs/art/characters/sseopaistos/v1/REVIEW.md
export const SOFT_CLAY_V1_SSEOPAISTOS = {
  shadingMix: 1, ambK: 0.79, sunK: 0.24, toonAmt: 0.08, bands: 3, th: 0.12, soft: 0.22, wrap: 0.46,
  shadowColor: '#B5B8DD', shadowStr: 0.1, rimK: 0.045, rimPow: 3.2, rimColor: '#FFF3ED', rimLitOnly: true,
  outline: 0, outlineColor: '#4a2c2a', texBright: 1.03, texSat: 0.96,
  sunAz: -30, sunEl: 50, sun: '#FFF1DA', sky: '#F1F4FF', ground: '#EEDDE0',
};

// 써파이스토스 ver.2 (별도 캐릭터) — 아트 AI v2 ArtTune 납품값 그대로 (art-src/characters/sseopaistos_v2/ArtTune/Shader/Sseopaistos_v2_Preset.js)
//   비교 검수: docs/art/characters/sseopaistos/v2/REVIEW.md
export const SOFT_CLAY_V1_SSEOPAISTOS_V2 = {
  shadingMix: 1, ambK: 0.76, sunK: 0.24, toonAmt: 0.08, bands: 3, th: 0.12, soft: 0.22, wrap: 0.41,
  shadowColor: '#C0B5D5', shadowStr: 0.1, rimK: 0.045, rimPow: 3.2, rimColor: '#FFF3ED', rimLitOnly: true,
  outline: 0, outlineColor: '#4a2c2a', texBright: 1.02, texSat: 0.92,
  sunAz: -30, sunEl: 50, sun: '#FFF1DA', sky: '#F4F5FF', ground: '#F1DFE5',
};

// 캐릭터 → 셰이더 프리셋. 여기서 빼면 기존 평면 조명(mode 3)으로 돌아갑니다.
export const CHARACTER_SHADERS = { rabbit: SOFT_CLAY_V1, jeuls: SOFT_CLAY_V1_JEULS, sseopaistos: SOFT_CLAY_V1_SSEOPAISTOS, sseopaistos_v2: SOFT_CLAY_V1_SSEOPAISTOS_V2 };
