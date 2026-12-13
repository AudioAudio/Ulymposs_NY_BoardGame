// 공통 정의 (서버/클라이언트 공용)
export const PHASES = [
  'MAIN_MENU', 'LOBBY', 'CHARACTER_SELECT', 'GAME_START', 'TURN_START', 'ITEM_SELECT', 'DICE_ROLL',
  'PLAYER_MOVE', 'PATH_SELECT', 'TILE_EVENT', 'MISSION', 'PLAYER_TURN_END', 'MINIGAME_SELECT',
  'MINIGAME_INSTRUCTION', 'MINIGAME_READY', 'MINIGAME_COUNTDOWN', 'MINIGAME_PLAY', 'MINIGAME_RESULT',
  'REWARD', 'NEXT_TURN', 'GAME_RESULT',
];

export const TILE_TYPES = {
  start:    { name: '출발',     color: '#FFF6DC', rim: '#E8B84A', glyph: '출', desc: '게임 시작 및 완주 보너스' },
  drink:    { name: '술',       color: '#E5484D', glyph: '술', desc: '술 미션 발생' },
  anju:     { name: '안주',     color: '#F59A3C', glyph: '안', desc: '안주 먹기 미션' },
  coinGain: { name: '코인 획득', color: '#4C8EEA', glyph: '+', desc: '100C 획득' },
  coinLoss: { name: '코인 차감', color: '#9E1F2A', glyph: '−', desc: '100C 차감' },
  golden:   { name: '황금 열쇠', color: '#F2C230', glyph: '열', desc: '랜덤 이벤트' },
  item:     { name: '아이템',   color: '#9A5BD6', glyph: '템', desc: '랜덤 아이템 획득' },
  shop:     { name: '상점',     color: '#8B5A2B', glyph: '상', desc: '아이템 구매' },
  target:   { name: '지목',     color: '#F27BB0', glyph: '지', desc: '상대에게 방해 효과' },
  swap:     { name: '자리 교환', color: '#7A4FC0', glyph: '교', desc: '상대와 위치 교환' },
  extra:    { name: '한 번 더', color: '#7CC8EE', glyph: '또', desc: '주사위 한 번 추가' },
  thief:    { name: '도둑',     color: '#2B2B33', glyph: '도', desc: '상대 코인 100C 획득' },
  island:   { name: '무인도',   color: '#9AA0A6', glyph: '섬', desc: '다음 보드 행동 1회 쉬기' },
  teleport: { name: '순간이동', color: '#4FD1B5', glyph: '순', desc: '다른 칸으로 이동' },
  defense:  { name: '방어',     color: '#59B85C', glyph: '방', desc: '방어 효과 획득' },
  rest:     { name: '휴식',     color: '#E6D3B0', glyph: '휴', desc: '이벤트 없음' },
  jackpot:  { name: '잭팟',     color: '#FFD23F', rim: '#FF8A00', glyph: '잭', desc: '500C 획득' },
};

export const ZONES = {
  A: { name: '전통 주막' }, B: { name: '저잣거리' }, C: { name: '대나무 숲' },
  D: { name: '연꽃 연못' }, E: { name: '산신당' }, F: { name: '축제 광장' },
};

// 캐릭터 정의 — modelUrl 에 변환된 메시(JSON) 경로(index.html 기준)를 지정하면 외부 모델로 교체
//   FBX → JSON 변환: node tools/fbx-to-mesh.js (로더: client/js/characters.js loadExternalModel)
//   portraitUrl 에 일러스트 얼굴 이미지를 지정하면 초상화(대기실·HUD·미니게임·결과)를 SVG 대신 그 이미지로 그림
export const CHARACTERS = {
  cat:     { name: '고양이', color: '#F7A8C4', accent: '#E86A9A', hanbok: '#FFD1E3', skirt: '#E86A9A', modelUrl: null, hidden: true }, // 숨김(기획 결정 2026-12-04): 동물 캐릭터 제거, 정의·파일은 남김
  dog:     { name: '강아지', color: '#F3DDB8', accent: '#7EC4EA', hanbok: '#BFE6FA', skirt: '#4FA7D8', modelUrl: null, hidden: true }, // 숨김(기획 결정 2026-12-04): 동물 캐릭터 제거, 정의·파일은 남김
  rabbit:  { name: '토끼',   color: '#FFFFFF', accent: '#B9A2E8', hanbok: '#DCCEF7', skirt: '#9B7FE0', modelUrl: 'assets/characters/rabbit/rabbit.json', hidden: true }, // 숨김(기획 결정 2026-12-04): 동물 캐릭터 제거, 정의·파일은 남김
  bear:    { name: '곰',     color: '#B9875A', accent: '#F4CD62', hanbok: '#FBE7A6', skirt: '#E7B533', modelUrl: null, hidden: true }, // 숨김(기획 결정 2026-12-04): 동물 캐릭터 제거, 정의·파일은 남김
  hamster: { name: '햄스터', color: '#F4C98F', accent: '#9CCB78', hanbok: '#D9EFC6', skirt: '#79B653', modelUrl: null, hidden: true }, // 숨김(기획 결정 2026-12-03): 묵아레스로 대체, 정의는 남김
  jeuls:   { name: '제울스', color: '#FFE3C8', accent: '#E8B230', hanbok: '#FBF1DC', skirt: '#E8B230', modelUrl: 'assets/characters/jeuls/jeuls.json', portraitUrl: 'assets/characters/jeuls/jeuls_portrait.jpg' },
  sseopaistos: { name: '써파이스토스', color: '#DCE3F5', accent: '#4F78D0', hanbok: '#F6EEDC', skirt: '#5B86D6', modelUrl: 'assets/characters/sseopaistos/sseopaistos.json', portraitUrl: 'assets/characters/sseopaistos/sseopaistos_portrait.jpg', hidden: true }, // 숨김(기획 결정 2026-12-03): 파일은 남기고 게임 선택지에서만 뺌
  sseopaistos_v2: { name: '써파이스토스', color: '#DCE3F5', accent: '#3E63B8', hanbok: '#F6EEDC', skirt: '#4A74C8', modelUrl: 'assets/characters/sseopaistos_v2/sseopaistos_v2.json', portraitUrl: 'assets/characters/sseopaistos_v2/sseopaistos_v2_portrait.jpg' },
  mugares: { name: '묵아레스', color: '#E9A86A', accent: '#D8A93A', hanbok: '#F6E7D0', skirt: '#9E1F2C', modelUrl: 'assets/characters/mugares/mugares.json', portraitUrl: 'assets/characters/mugares/mugares_portrait.jpg' },
  artemisjeong: { name: '아르테미스정', color: '#F2E6CF', accent: '#C0392B', hanbok: '#F6EEDC', skirt: '#6B3A24', modelUrl: 'assets/characters/artemisjeong/artemisjeong.json', portraitUrl: 'assets/characters/artemisjeong/artemisjeong_portrait.jpg' },
  poserkidon: { name: '포세르키돈', color: '#E4E0EE', accent: '#D9A62E', hanbok: '#F3E7CC', skirt: '#1F6E74', modelUrl: 'assets/characters/poserkidon/poserkidon.json', portraitUrl: 'assets/characters/poserkidon/poserkidon_portrait.jpg' },
  enjunisos: { name: '엔쥬니소스', color: '#F3E2DE', accent: '#D9A62E', hanbok: '#F6EBD0', skirt: '#6E1F4A', modelUrl: 'assets/characters/enjunisos/enjunisos.json', portraitUrl: 'assets/characters/enjunisos/enjunisos_portrait.jpg' },
  aphrodope: { name: '아프로도페', color: '#F6D9D6', accent: '#D9A62E', hanbok: '#F6EBD6', skirt: '#B8304F', modelUrl: 'assets/characters/aphrodope/aphrodope.json', portraitUrl: 'assets/characters/aphrodope/aphrodope_portrait.jpg', hidden: true }, // 숨김(기획 결정 2026-12-08): ver2 로 교체, 파일은 남김
  aphrodope_v2: { name: '아프로도페', color: '#F6D9D6', accent: '#D9A62E', hanbok: '#F6EBD6', skirt: '#C2405E', modelUrl: 'assets/characters/aphrodope_v2/aphrodope_v2.json', portraitUrl: 'assets/characters/aphrodope_v2/aphrodope_v2_portrait.jpg' },
  menheragong: { name: '멘헤라공', color: '#F2D3DF', accent: '#D9A62E', hanbok: '#F7E6D6', skirt: '#2A1F7A', modelUrl: 'assets/characters/menheragong/menheragong.json', portraitUrl: 'assets/characters/menheragong/menheragong_portrait.jpg' },
  menheragong_c02: { name: '멘헤라공 C02', color: '#F4E6EC', accent: '#D9A62E', hanbok: '#F7E6D6', skirt: '#2A3A9A', modelUrl: 'assets/characters/menheragong_c02/menheragong_c02.json', portraitUrl: 'assets/characters/menheragong/menheragong_portrait.jpg', hidden: true }, // 숨김(기획 결정 2026-12-10): 멘헤라공은 Candidate03 으로 확정, 파일은 남김
  athenayul: { name: '아테나율', color: '#FDE1D2', accent: '#F6C24B', hanbok: '#FFF3E7', skirt: '#7A3BB9', modelUrl: 'assets/characters/athenayul/athenayul.json', portraitUrl: 'assets/characters/athenayul/athenayul_portrait.jpg' },
  chaemeter: { name: '체메테르', color: '#F6D6CC', accent: '#2F3A9E', hanbok: '#FBEFDC', skirt: '#F0B43C', modelUrl: 'assets/characters/chaemeter/chaemeter.json', portraitUrl: 'assets/characters/chaemeter/chaemeter_portrait.jpg' },
  yupolon: { name: '유폴론', color: '#FBE3C8', accent: '#E8B93A', hanbok: '#FFF3E4', skirt: '#E8706A', modelUrl: 'assets/characters/yupolon/yupolon.json', portraitUrl: 'assets/characters/yupolon/yupolon_portrait.jpg' },
};
// 게임에서 고를 수 있는 캐릭터 (hidden: true 는 저장소에만 남기고 선택·배정에서 제외)
export const CHARACTER_IDS = Object.keys(CHARACTERS).filter((id) => !CHARACTERS[id].hidden);
export const MINIGAME_IDS = ['yut', 'alkkagi', 'jegi', 'tuho', 'top', 'marble', 'land', 'kite'];

export const MINIGAME_HELP = {
  yut:     { bg: '한옥 사랑방', controls: '스페이스바 / 버튼: 윷 던지기 (내 차례에)', goal: '20칸 윷판을 먼저 완주! 상대 말을 잡으면 출발로 돌려보내고 한 번 더. 윷·모도 한 번 더. 시간 종료 시 완주 순서 → 진행도 순.' },
  alkkagi: { bg: '대형 나무 바둑판', controls: '내 알을 클릭 → 반대 방향으로 드래그(힘·방향) → 놓기. 매 라운드 모두 동시에 1번씩 튕김', goal: '상대 알을 판 밖으로! 마지막까지 남은 알 수 → 탈락 순서로 순위.' },
  jegi:    { bg: '한옥 마당', controls: '제기가 발 높이(금색 원)에 올 때 스페이스바', goal: 'PERFECT / GOOD 판정으로 점수, 연속 성공 시 콤보 보너스. 최고 점수 순.' },
  tuho:    { bg: '전통 축제 거리', controls: '마우스로 방향 조준, 마우스 버튼을 누르고 있다가 놓으면 투척(누른 시간=힘)', goal: '멀리 있는 항아리일수록 고득점! 제한 시간 내 최고 점수 순.' },
  top:     { bg: '원형 팽이 경기장', controls: 'WASD / 방향키로 이동', goal: '상대 팽이와 부딪혀 회전력을 깎고 밖으로 밀어내기! 생존 순서와 남은 회전력으로 순위.' },
  marble:  { bg: '모래 놀이터', controls: '내 구슬을 끌어당겼다 놓아서 발사 (새총 방식)', goal: '목표 구슬을 원 밖으로 쳐내면 +10, 구멍에 넣으면 +30. 획득 점수 순.' },
  land:    { bg: '전통 문양 경기장', controls: 'WASD / 방향키로 이동', goal: '내 땅 밖으로 나가 선을 그리고 돌아오면 그 안이 내 땅! 상대 선을 밟으면 상대는 선을 잃습니다. 면적 순.' },
  kite:    { bg: '한옥 마을 위 하늘', controls: 'WASD / 방향키로 연 조종 (바람 주의!)', goal: '엽전을 모으고 까마귀·먹구름을 피하세요. 획득 점수 순.' },
};
