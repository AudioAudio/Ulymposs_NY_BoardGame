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

// 묵아레스 v1 — 아트 AI Developer_Handoff 납품값 그대로 (art-src/characters/mugares/Shader/Mugares_Preset.js)
//   비교 검수: docs/art/characters/mugares/v1/REVIEW.md
export const SOFT_CLAY_V1_MUGARES = {
  shadingMix: 1, ambK: 0.80, sunK: 0.25, toonAmt: 0.08, bands: 3, th: 0.12, soft: 0.22, wrap: 0.44,
  shadowColor: '#C8AFB5', shadowStr: 0.10, rimK: 0.045, rimPow: 3.2, rimColor: '#FFF3ED', rimLitOnly: true,
  outline: 0, outlineColor: '#4a2c2a', texBright: 1.04, texSat: 0.91,
  sunAz: -30, sunEl: 50, sun: '#FFF1DA', sky: '#FFF5F3', ground: '#F3DAD0',
};

// 아르테미스정 v1 — 아트 AI ArtTune v1 납품값 그대로 (art-src/characters/artemisjeong/ArtTune_v1 ZIP 의 Shader/ArtemisJeong_Preset.js)
//   검수: docs/art/characters/artemisjeong/v1/REVIEW.md
export const SOFT_CLAY_V1_ARTEMISJEONG = {
  shadingMix: 1, ambK: 0.80, sunK: 0.25,
  toonAmt: 0.08, bands: 3, th: 0.12, soft: 0.22, wrap: 0.43,
  shadowColor: '#C3AEB8', shadowStr: 0.10,
  rimK: 0.045, rimPow: 3.2, rimColor: '#FFF3ED', rimLitOnly: true,
  outline: 0, outlineColor: '#4a2c2a',
  texBright: 1.02, texSat: 0.90,
  sunAz: -30, sunEl: 50, sun: '#FFF1DA', sky: '#FFF7F4', ground: '#EEDCD9',
};

// 포세르키돈 v1 — 아트 AI ArtTune v1 납품값 그대로 (art-src/characters/poserkidon/ArtTune_v1 ZIP 의 Shader/Poserkidon_Preset.js)
//   검수: docs/art/characters/poserkidon/v1/REVIEW.md
export const SOFT_CLAY_V1_POSERKIDON = {
  shadingMix: 1, ambK: 0.79, sunK: 0.25,
  toonAmt: 0.08, bands: 3, th: 0.12, soft: 0.22, wrap: 0.45,
  shadowColor: '#BFC0DC', shadowStr: 0.10,
  rimK: 0.045, rimPow: 3.2, rimColor: '#FFF3ED', rimLitOnly: true,
  outline: 0, outlineColor: '#4a2c2a',
  texBright: 1.02, texSat: 0.91,
  sunAz: -30, sunEl: 50, sun: '#FFF1DA', sky: '#F3F6FF', ground: '#EFE1E5',
};

// 엔쥬니소스 v1 — 아트 AI ArtTune v1 납품값 그대로 (art-src/characters/enjunisos/ArtTune_v1 ZIP 의 Shader/Enjunisos_Preset.js)
//   검수: docs/art/characters/enjunisos/v1/REVIEW.md
export const SOFT_CLAY_V1_ENJUNISOS = {
  shadingMix: 1, ambK: 0.79, sunK: 0.24,
  toonAmt: 0.08, bands: 3, th: 0.12, soft: 0.22, wrap: 0.46,
  shadowColor: '#C7B0C5', shadowStr: 0.10,
  rimK: 0.045, rimPow: 3.2, rimColor: '#FFF3ED', rimLitOnly: true,
  outline: 0, outlineColor: '#4a2c2a',
  texBright: 1.025, texSat: 0.91,
  sunAz: -30, sunEl: 50, sun: '#FFF1DA', sky: '#FAF4FC', ground: '#F1DEDF',
};

// 아프로도페 Candidate01·ver2(Remodel Fresh01) 공용 — 아트 AI 프리셋이 아직 없어 엔쥬니소스 납품값을 임시로 씀 (그림자만 분홍 계열로).
//   아트 AI 가 ArtTune 프리셋을 주면 그 값으로 교체. 원본: art-src/characters/aphrodope/
export const SOFT_CLAY_V1_APHRODOPE = { ...SOFT_CLAY_V1_ENJUNISOS, shadowColor: '#D2B0B6' };

// 멘헤라공 Candidate01 — 아트 AI ArtTune v1 납품값 (포세르키돈 기반, 2026-12-09). 원본: art-src/characters/menheragong/
export const SOFT_CLAY_V1_MENHERAGONG = {
  shadingMix: 1, ambK: 0.81, sunK: 0.24, toonAmt: 0.08, bands: 3, th: 0.12, soft: 0.22, wrap: 0.46,
  shadowColor: '#C5C1D5', shadowStr: 0.1, rimK: 0.045, rimPow: 3.2, rimColor: '#FFF3ED', rimLitOnly: true,
  outline: 0, outlineColor: '#4a2c2a', texBright: 1.04, texSat: 0.86,
  sunAz: -30, sunEl: 50, sun: '#FFF1DA', sky: '#F3F6FF', ground: '#F0E8E5',
};

// 멘헤라공 Candidate02 — 아트 AI Soft Clay Preset v2 (2026-12-09, 더 부드럽고 매트하게). bg·tile 은 미리보기용이라 뺌
export const SOFT_CLAY_V1_MENHERAGONG_V2 = {
  shadingMix: 1, ambK: 0.83, sunK: 0.22, toonAmt: 0.06, bands: 3, th: 0.11, soft: 0.26, wrap: 0.49,
  shadowColor: '#CEC8DC', shadowStr: 0.085, rimK: 0.04, rimPow: 3.2, rimColor: '#FFF4EE', rimLitOnly: true,
  outline: 0, outlineColor: '#4A2C2A', texBright: 1.05, texSat: 0.84,
  sunAz: -30, sunEl: 50, sun: '#FFF1DA', sky: '#F5F7FF', ground: '#F3ECE8',
};

// 멘헤라공 (게임 ID menheragong = Candidate03 + ColorFix v1, 2026-12-10~) — C01 프리셋을 포세르키돈 수준 밝기로 올림 (오디오 요청 2026-12-10: 전체 톤 밝게).
//   texBright 1.04→1.10, ambK 0.81→0.86, shadowStr 0.10→0.07, wrap 0.46→0.50. 낮 평균 밝기 147→161 (포세르키돈 160)
export const SOFT_CLAY_V1_MENHERAGONG_C03 = { ...SOFT_CLAY_V1_MENHERAGONG, texBright: 1.10, ambK: 0.86, shadowStr: 0.07, wrap: 0.50 };

// 아테나율 Candidate01 — ArtTune v2 (아트 AI, 2026-12-11, 오디오 확정 2026-12-13). 피부 마스크 없이 곡면 양감과 명암 대비를 조정.
//   검수: docs/art/characters/athenayul/c01/REVIEW_ARTTUNE_V2.md (낮 피부 L 178→200.6, S 0.35→0.31, 색조 H 4.5 는 그대로)
export const SOFT_CLAY_V1_ATHENAYUL = {
  ...SOFT_CLAY_V1_ENJUNISOS,
  ambK: 0.81, sunK: 0.36, texBright: 1.08, texSat: 0.80,
  shadowColor: '#C5B8C9', shadowStr: 0.09, wrap: 0.37,
  toonAmt: 0.04, soft: 0.30, rimK: 0.065, rimPow: 2.8,
};

// 체메테르 Candidate01 ArtTune v1 — 아트 AI 제안값 그대로 (텍스처 변경 없음, 이전 = 포세르키돈 복사본). 원본: art-src/characters/chaemeter/
//   검수: docs/art/characters/chaemeter/c01/REVIEW_ARTTUNE_V1.md — 낮 볼 V223→250, 머리 S.25→.16, 밤 얼굴 V100→112
export const SOFT_CLAY_V1_CHAEMETER = {
  shadingMix: 1, ambK: 0.84, sunK: 0.28,
  toonAmt: 0.06, bands: 3, th: 0.10, soft: 0.27, wrap: 0.52,
  shadowColor: '#C9CAE6', shadowStr: 0.08,
  rimK: 0.060, rimPow: 2.8, rimColor: '#FFF7F1', rimLitOnly: true,
  outline: 0, outlineColor: '#4a2c2a',
  texBright: 1.08, texSat: 0.84,
  sunAz: -30, sunEl: 50, sun: '#FFF2DE', sky: '#F5F8FF', ground: '#EEE5D8',
};

// 유폴론 Candidate01 + ColorFix v2 텍스처 (오디오 채택 2026-12-13). 프리셋은 아트 참고 렌더에 쓴 멘헤라공 C03 값. 원본: art-src/characters/yupolon/
//   검수: docs/art/characters/yupolon/c01/REVIEW_COLORFIX_V2.md
export const SOFT_CLAY_V1_YUPOLON = { ...SOFT_CLAY_V1_MENHERAGONG_C03 };

// 캐릭터 → 셰이더 프리셋. 여기서 빼면 기존 평면 조명(mode 3)으로 돌아갑니다.
export const CHARACTER_SHADERS = { rabbit: SOFT_CLAY_V1, jeuls: SOFT_CLAY_V1_JEULS, sseopaistos: SOFT_CLAY_V1_SSEOPAISTOS, sseopaistos_v2: SOFT_CLAY_V1_SSEOPAISTOS_V2, mugares: SOFT_CLAY_V1_MUGARES, artemisjeong: SOFT_CLAY_V1_ARTEMISJEONG, poserkidon: SOFT_CLAY_V1_POSERKIDON, enjunisos: SOFT_CLAY_V1_ENJUNISOS, aphrodope: SOFT_CLAY_V1_APHRODOPE, aphrodope_v2: SOFT_CLAY_V1_APHRODOPE, menheragong: SOFT_CLAY_V1_MENHERAGONG_C03, menheragong_c02: SOFT_CLAY_V1_MENHERAGONG_V2, athenayul: SOFT_CLAY_V1_ATHENAYUL, chaemeter: SOFT_CLAY_V1_CHAEMETER, yupolon: SOFT_CLAY_V1_YUPOLON };

// 헤어 마스크 보정 (캐릭터 전용, 셰이더 프리셋 값과 별개) — 마스크 흰 곳의 최종 클레이 색을 밝기 유지 + 헤어 팔레트 색조로 바꿈.
//   써파이스토스 ver.2: HairFix v3 JPG 는 그대로 두고 머리카락의 라벤더 얼룩만 지움 (아트 AI HairMask v1, 기획 승인 2026-12-03)
//   검수: docs/art/characters/sseopaistos/v2/REVIEW_HAIRMASK.md · 끄기: 주소에 ?hairmask=off · 마스크 확인: ?hairmask=debug
//   마스크를 못 불러오면 보정 없이 기존 v3 출력 그대로. strength 0 = 완전 원복.
export const CHARACTER_HAIRMASKS = {
  sseopaistos_v2: {
    url: 'assets/characters/sseopaistos_v2/sseopaistos_v2_hairmask.png',
    // HairMask v2 (아트 2026-12-03): 흰색에 가까운 아주 연한 은청색. v1 값 = shadow #B9D5E8, mid #D6EAF7
    // lift: 밝은 머리(명도 0.65~0.92)만 최대 +lift 밝힘 (B안 0.03, A안 0)
    strength: 1, shadow: '#C9D9E6', mid: '#E1EDF7', hi: '#E9F5FF', lift: 0.03, // B안 확정 (기획 결정 2026-12-03)
  },
};
