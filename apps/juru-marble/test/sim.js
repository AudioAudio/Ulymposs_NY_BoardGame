// 풀게임 자동 테스트: 4인 / 5인 실제 WebSocket 클라이언트 + 설정 조합
//   실행: npm test   (빠른 모드로 서버를 띄우고 전체 게임을 끝까지 진행)
process.env.JURU_FAST ||= '0.04';
process.env.PORT ||= '3917';
// JURU_URL 을 주면 이미 떠 있는 서버(예: Cloudflare wrangler dev)를 대상으로 테스트합니다. 없으면 Node 서버를 직접 띄움.
const server = process.env.JURU_URL ? null : (await import('../server/server.js')).server;
const { TestClient } = await import('./client.js');
const { CONFIG } = await import('../shared/config.js');

const URL_ = process.env.JURU_URL || `ws://localhost:${process.env.PORT}/ws`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
const check = (cond, msg) => { if (!cond) { failures++; console.log('  ❌', msg); } else console.log('  ✅', msg); };

async function playGame(n, settings, label) {
  console.log(`\n▶ ${label}`);
  const cs = Array.from({ length: n }, (_, i) => new TestClient(URL_, `T${i}`));
  await cs[0].connect('new');
  cs[0].send({ t: 'create', nick: '방장' });
  await cs[0].wait((c) => c.code);
  await Promise.all(cs.slice(1).map((c) => c.connect(cs[0].code)));
  for (let i = 1; i < n; i++) { cs[i].send({ t: 'join', code: cs[0].code, nick: `친구${i}` }); await cs[i].wait((c) => c.you); }
  await cs[0].wait((c) => c.room?.players.length === n);
  // 중복 캐릭터 선택 방지 확인
  cs[1].send({ t: 'setChar', char: cs[0].room.players[0].char });
  await sleep(100);
  check(cs[1].errors.some((e) => e.includes('이미 다른')), '중복 캐릭터 선택 거부');
  // 준비 안 된 상태에서 시작 시도
  cs[0].send({ t: 'start' });
  await sleep(100);
  check(cs[0].errors.some((e) => e.includes('준비')), '미준비 플레이어 있을 때 시작 거부');
  // 방장 아닌 사람이 설정 변경 시도
  cs[1].send({ t: 'settings', settings: { turns: 20 } });
  await sleep(50);
  cs[0].send({ t: 'settings', settings });
  for (const c of cs.slice(1)) c.send({ t: 'ready', ready: true });
  await cs[0].wait((c) => c.room.players.filter((p) => p.ready).length >= n - 1);
  cs[0].send({ t: 'start' });
  const t0 = Date.now();
  await Promise.all(cs.map((c) => c.wait((x) => x.game?.phase === 'GAME_RESULT', 600000)));
  // 결과 상태 다음에 오는 마지막 이벤트(final)까지 모두 받은 뒤 비교 (Cloudflare 에서는 클라이언트마다 도착이 조금씩 늦음)
  await Promise.all(cs.map((c) => c.wait((x) => x.fx.some((f) => f.type === 'final'), 15000)));
  const g = cs[0].game;
  console.log(`  완료: ${((Date.now() - t0) / 1000).toFixed(1)}s, ${g.maxTurns}턴`);
  check(g.maxTurns === settings.turns, `턴 수 설정 반영 (${settings.turns})`);
  check(g.players.every((p) => p.coins >= 0), '모든 코인 ≥ 0');
  const st = g.result.standings;
  check(st.length === n, '최종 순위 인원');
  check(st.every((s, i) => i === 0 || s.coins <= st[i - 1].coins), '코인 내림차순 순위');
  check(st.every((s) => g.players.find((p) => p.id === s.pid).coins === s.coins), '순위 코인 = 보유 코인');
  const mgPlays = st.map((s) => s.mgPlays);
  check(mgPlays.every((v) => v === settings.turns), `매 턴 전원 미니게임 참가 (${mgPlays.join(',')})`);
  const mgSelects = cs[0].fx.filter((f) => f.type === 'mgSelect').map((f) => f.id);
  check(mgSelects.every((m, i) => i === 0 || m !== mgSelects[i - 1]), `미니게임 연속 반복 없음: ${mgSelects.join(' ')}`);
  check(mgSelects.every((m) => settings.minigames.includes(m)), '선택한 미니게임만 등장');
  const laps = cs[0].fx.filter((f) => f.type === 'lap');
  const byLap = {};
  for (const l of laps) (byLap[l.lap] ||= []).push(l);
  const lapOk = Object.values(byLap).every((arr) => arr.every((l, i) => l.place === i + 1 && l.bonus === CONFIG.lapBonus[i]));
  check(lapOk, `완주 보너스 순서 지급 (완주 ${laps.length}회)`);
  const lapsPerPlayer = Object.fromEntries(g.players.map((p) => [p.id, p.laps]));
  check(g.players.every((p) => laps.filter((l) => l.pid === p.id).length === p.laps), '완주 횟수 = 완주 이벤트 수 (중복 지급 없음)');
  const drinkFx = cs[0].fx.filter((f) => f.type === 'mission' && f.kind === 'drink');
  if (!settings.drink) check(drinkFx.length === 0, '술 미션 비활성화 시 술 미션 없음');
  else {
    const mgDrinks = cs[0].fx.filter((f) => f.type === 'mgResult').map((f) => f.ranking.filter((r) => r.drink).map((r) => r.rank));
    check(mgDrinks.every((rs) => rs.every((r) => r >= 4) && rs.length === n - 3), `미니게임 ${n === 4 ? '4등' : '4·5등'}만 술 미션`);
    const totalDone = st.reduce((s, x) => s + x.drinkDone + x.drinkSkipped, 0);
    check(totalDone === g.totalDrinkMissions, `술 미션 기록 합계 일치 (${g.totalDrinkMissions})`);
  }
  if (!settings.items) check(g.players.every((p) => p.items.length === 0 && p.stats.itemsUsed === 0), '아이템 꺼짐 → 아이템 없음');
  check(g.players.every((p) => p.items.length <= CONFIG.maxItems), '인벤토리 3개 이하');
  const mgr = cs[0].fx.filter((f) => f.type === 'mgResult');
  check(mgr.every((f) => f.ranking[0].coins === 300 && f.ranking[1].coins === 200 && f.ranking[2].coins === 100), '미니게임 보상 300/200/100');
  // 사람 플레이어 전원이 같은 진행을 봤는지: 이벤트(fx) 순서·내용과 최종 상태가 모든 클라이언트에서 같아야 함
  const fxRef = JSON.stringify(cs[0].fxLog);
  check(cs.every((c) => JSON.stringify(c.fxLog) === fxRef), `모든 플레이어가 같은 이벤트를 같은 순서로 받음 (${cs[0].fxLog.length}개)`);
  const fin = (c) => JSON.stringify(c.game.players.map((p) => [p.id, p.coins, p.node, p.laps, p.items, p.stats]));
  check(cs.every((c) => fin(c) === fin(cs[0])), '모든 화면의 최종 상태(코인·위치·아이템·통계) 일치');
  console.log('  최종:', st.map((s) => `${s.rank}위 ${g.players.find((p) => p.id === s.pid).nick} ${s.coins}C 완주${s.laps}`).join(' | '));
  console.log('  랩:', JSON.stringify(lapsPerPlayer), ' 미니게임 메시지 수:', cs[0].mgMsgs);
  // 결과 → 대기실 복귀
  cs[0].send({ t: 'backToLobby' });
  await cs[0].wait((c) => c.room.phase === 'LOBBY');
  check(true, '결과 화면 → 대기실 복귀');
  cs.forEach((c) => c.ws.close());
}

try {
  await playGame(4, { turns: 10, minigames: ['yut', 'alkkagi', 'jegi', 'tuho', 'top', 'marble', 'land', 'kite'], items: true, events: true, drink: true }, '4인 · 10턴 · 전체 옵션');
  await playGame(5, { turns: 15, minigames: ['yut', 'alkkagi', 'jegi', 'tuho', 'top', 'marble', 'land', 'kite'], items: true, events: true, drink: true }, '5인 · 15턴 · 전체 옵션');
  await playGame(4, { turns: 10, minigames: ['jegi', 'land'], items: false, events: false, drink: false }, '4인 · 10턴 · 아이템/이벤트/술 OFF, 미니게임 2종');
} catch (e) {
  failures++;
  console.error(e);
}
console.log(failures ? `\n❌ 실패 ${failures}건` : '\n✅ 모든 테스트 통과');
server?.close();
process.exit(failures ? 1 : 0);
