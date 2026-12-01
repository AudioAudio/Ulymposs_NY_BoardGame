// 재접속 / 접속 종료 테스트: 게임 도중 한 명이 끊겨도 게임이 자동 진행되고, 토큰으로 재접속하면 상태가 그대로 복구되는지 확인
process.env.JURU_FAST ||= '0.04';
process.env.PORT ||= '3919';
// JURU_URL 을 주면 이미 떠 있는 서버(예: Cloudflare wrangler dev)를 대상으로 테스트합니다. 없으면 Node 서버를 직접 띄움.
const server = process.env.JURU_URL ? null : (await import('../server/server.js')).server;
const { TestClient } = await import('./client.js');
const URL_ = process.env.JURU_URL || `ws://localhost:${process.env.PORT}/ws`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fail = 0;
const check = (c, m) => { if (!c) fail++; console.log(c ? '  ✅' : '  ❌', m); };

const cs = Array.from({ length: 4 }, (_, i) => new TestClient(URL_, `R${i}`));
await cs[0].connect('new');
cs[0].send({ t: 'create', nick: '방장' });
await cs[0].wait((c) => c.code);
await Promise.all(cs.slice(1).map((c) => c.connect(cs[0].code)));
for (let i = 1; i < 4; i++) { cs[i].send({ t: 'join', code: cs[0].code, nick: `친구${i}` }); await cs[i].wait((c) => c.you); }
cs[0].send({ t: 'settings', settings: { turns: 10 } });
for (const c of cs.slice(1)) c.send({ t: 'ready', ready: true });
await sleep(200);
cs[0].send({ t: 'start' });
await cs[0].wait((c) => c.game?.turn >= 3, 120000);

// 1) 일반 플레이어 접속 종료
const victim = cs[2];
const { token, code, you } = victim;
victim.ws.close();
await sleep(300);
const snap = cs[0].game.players.find((p) => p.id === you);
check(snap.connected === false, '접속 끊김 상태가 다른 플레이어에게 표시됨');
const turnAt = cs[0].game.turn;
await cs[0].wait((c) => c.game.turn >= turnAt + 2, 120000);
check(true, '끊긴 플레이어가 있어도 턴·미니게임 자동 진행');
const before = cs[0].game.players.find((p) => p.id === you);
// 2) 재접속 (탭을 닫았다가 새 탭에서 저장된 토큰으로 다시 들어오는 경우와 같음)
const back = new TestClient(URL_, 'R2b');
await back.connect(code);
back.send({ t: 'resume', code, token });
await back.wait((c) => c.game && c.you === you, 10000);
const after = back.game.players.find((p) => p.id === you);
check(after.connected === true, '재접속 후 접속 상태 복구');
check(after.coins === before.coins || Math.abs(after.coins - before.coins) < 2000, `코인 유지 (${before.coins} → ${after.coins})`);
check(JSON.stringify(after.stats.mgPlays) !== undefined && after.stats.mgPlays >= before.stats.mgPlays, '통계 유지');
check(after.node !== undefined && Array.isArray(after.items), '위치·아이템 복구');
// 재접속한 사람과 계속 접속해 있던 사람이 같은 진행을 보는지 (재접속 뒤 이벤트 순서·내용 비교)
const fxFrom = cs[1].fxLog.length;
await cs[1].wait((c) => c.fxLog.length >= fxFrom + 5, 60000);
await sleep(300);
const tail = (c) => JSON.stringify(c.fxLog.filter(([seq]) => seq >= cs[1].fxLog[fxFrom][0]).slice(0, 5));
check(tail(back) === tail(cs[1]), '재접속한 플레이어와 다른 플레이어가 같은 이벤트를 받음');
cs[2] = back;

// 3) 방장 접속 종료 → 방장 위임
const host = cs[0];
host.ws.close();
await cs[1].wait((c) => c.room && c.room.hostId !== host.you, 10000);
check(cs[1].room.hostId !== host.you, `방장 위임 → ${cs[1].room.players.find((p) => p.id === cs[1].room.hostId)?.nick}`);

// 4) 잘못된 토큰 재접속 거부
const bad = new TestClient(URL_, 'bad');
await bad.connect(code);
bad.send({ t: 'resume', code, token: 'nope' });
await sleep(300);
check(bad.errors.length > 0, '잘못된 재접속 토큰 거부');

await cs[1].wait((c) => c.game?.phase === 'GAME_RESULT', 300000);
check(true, '끊김·재접속·방장 위임 후에도 게임 정상 종료');

// 5) (검수용) 게임 즉시 종료: 방장만 가능, 누르면 방 전체가 끝나고 모두 방에서 빠짐
{
  const es = Array.from({ length: 4 }, (_, i) => new TestClient(URL_, `E${i}`));
  await es[0].connect('new');
  es[0].send({ t: 'create', nick: '방장' });
  await es[0].wait((c) => c.code);
  await Promise.all(es.slice(1).map((c) => c.connect(es[0].code)));
  for (let i = 1; i < 4; i++) { es[i].send({ t: 'join', code: es[0].code, nick: `친구${i}` }); await es[i].wait((c) => c.you); }
  for (const c of es.slice(1)) c.send({ t: 'ready', ready: true });
  await sleep(200);
  es[0].send({ t: 'start' });
  await es[0].wait((c) => c.game?.turn >= 1, 120000);
  const ecode = es[0].code;
  const spec = new TestClient(URL_, 'Espec');
  await spec.connect(ecode);
  spec.send({ t: 'spectate', code: ecode });
  await spec.wait((c) => c.game, 10000);
  es[1].send({ t: 'endGame' });
  await sleep(300);
  check(!es.some((c) => c.roomClosed) && es[1].errors.some((e) => e.includes('방장')), '방장이 아니면 즉시 종료 거부');
  es[0].send({ t: 'endGame' });
  await Promise.all([...es, spec].map((c) => c.wait((x) => x.roomClosed, 10000)));
  check(true, '방장이 즉시 종료 → 플레이어·관전자 모두 종료 알림 받음');
  const fxAt = es[1].fx.length;
  await sleep(1500);
  check(es[1].fx.length === fxAt, '종료 뒤 게임 진행 멈춤');
  const late = new TestClient(URL_, 'Elate');
  await late.connect(ecode);
  late.send({ t: 'resume', code: ecode, token: es[2].token });
  await sleep(300);
  check(late.errors.length > 0, '종료된 방에는 재접속 불가');
  for (const c of [...es, spec, late]) c.ws.close();
}

console.log(fail ? `❌ 실패 ${fail}` : '✅ 재접속 테스트 통과');
server?.close();
process.exit(fail ? 1 : 0);
