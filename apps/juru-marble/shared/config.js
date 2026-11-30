// =============================================================
//  주루마블 게임 규칙 / 밸런스 설정 파일
//  - 숫자만 바꾸면 서버·클라이언트에 모두 반영됩니다. (서버 재시작 필요)
// =============================================================
export const CONFIG = {
  minPlayers: 4,            // 게임 시작 최소 인원 (환경변수 JURU_MIN_PLAYERS 로 테스트 시 낮출 수 있음)
  maxPlayers: 5,
  turnOptions: [10, 15, 20],
  defaultTurns: 15,
  startCoins: 300,

  // 한 바퀴 완주 보너스 (해당 바퀴 완주 순서별)
  lapBonus: [1000, 700, 400, 200, 100],

  // 보드 칸 수치
  tile: { coinGain: 100, coinLoss: 100, thief: 100, jackpot: 500 },
  shortcutToll: 100,        // 연못 지름길(나룻배) 통행료
  maxItems: 3,

  // 미니게임 순위 보상 (1등, 2등, 3등). 4등 이하는 술 미션
  minigameRewards: [300, 200, 100],
  drinkMissionFromRank: 4,  // 이 순위부터 술 미션

  dayNightEvery: 3,         // N턴마다 낮/밤 전환

  // 행동 제한 시간(ms) — 초과 시 기본 행동 자동 실행
  timeouts: {
    orderRoll: 12000, item: 20000, roll: 15000, path: 15000, target: 15000,
    choice: 15000, shop: 25000, mission: 45000, mgReady: 25000,
    disconnectedAuto: 2000,  // 접속 끊긴 플레이어는 이 시간 후 자동 처리
  },
  // 연출 시간(ms) — 서버가 이 시간만큼 기다려 클라이언트 애니메이션과 맞춥니다
  anim: { step: 320, dice: 1500, event: 1500, card: 2400, intro: 3500, mgSelect: 3200, mgResult: 4500, countdown: 3000 },

  // NPC
  npc: {
    sansinBless: [100, 300],  // 산신령 축복 코인 범위
    sansinCurse: [50, 200],   // 산신령 저주 코인 범위
    dokkaebiCoin: [50, 150],  // 도깨비 코인 범위 (밤에는 2배)
  },

  // 황금 열쇠 이벤트 수치
  key: { stealLeaderMax: 300, coinFlip: 500, eachTakeMax: 50, lastPlaceGift: 500, taxRate: 0.2, loan: 300 },

  // 지목 칸 방해 효과 후보
  targetEffects: ['banana', 'curse', 'coin'],
  targetCoinLoss: 100,

  // 아이템 (가격·효과 설명)
  items: {
    double:    { name: '더블 주사위',  price: 300, icon: '🎲', glyph: '쌍', desc: '주사위 2개 굴리기', target: false },
    golden:    { name: '황금 주사위',  price: 500, icon: '✨', glyph: '金', desc: '1~6 중 원하는 숫자 선택', target: false, number: true },
    banana:    { name: '바나나 껍질',  price: 150, icon: '🍌', glyph: '미', desc: '상대 다음 이동 2칸 감소', target: true, attack: true },
    curse:     { name: '저주 주사위',  price: 200, icon: '👿', glyph: '저', desc: '상대 다음 주사위 1~3 제한', target: true, attack: true },
    swap:      { name: '자리 교환권',  price: 600, icon: '🔄', glyph: '교', desc: '원하는 상대와 위치 교환', target: true, attack: true },
    shield:    { name: '방어 부적',    price: 150, icon: '🛡', glyph: '방', desc: '상대 공격 1회 방어 (자동)', target: false, passive: true },
    reflect:   { name: '반사 부적',    price: 300, icon: '🪞', glyph: '반', desc: '상대 공격 1회 반사 (자동)', target: false, passive: true },
    warp5:     { name: '순간이동권',   price: 400, icon: '🌀', glyph: '순', desc: '이번 이동 +5칸', target: false },
    hand:      { name: '도깨비 손',    price: 200, icon: '✋', glyph: '손', desc: '상대 코인 최대 300C 가져오기', target: true, attack: true, amount: 300 },
    itemThief: { name: '아이템 도둑',  price: 300, icon: '🎒', glyph: '도', desc: '상대 아이템 1개 가져오기', target: true, attack: true },
    secretKey: { name: '비밀 열쇠',    price: 250, icon: '🗝', glyph: '열', desc: '대나무 숲 비밀 통로 개방 (갈림길에서 자동 표시)', target: false, passive: true },
  },
  bananaMinus: 2,

  // 미니게임 (진행 시간 초)
  minigames: {
    yut:     { name: '윷놀이',   seconds: 45 },
    alkkagi: { name: '알까기',   seconds: 60 },
    jegi:    { name: '제기차기', seconds: 35 },
    tuho:    { name: '투호',     seconds: 40 },
    top:     { name: '팽이치기', seconds: 45 },
    marble:  { name: '구슬치기', seconds: 45 },
    land:    { name: '땅따먹기', seconds: 45 },
    kite:    { name: '연날리기', seconds: 40 },
  },
};
