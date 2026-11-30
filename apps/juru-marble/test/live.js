// 배포본(또는 이미 떠 있는 서버) 점검: 실제 속도로 짧게 플레이하며 핵심만 확인합니다.
//   실행: npm run test:live -- https://juru-marble.jinthesurge.workers.dev
//   확인: 방 만들기/참가 → 사람 2명 + 봇 2명 게임 시작 → 2턴 진행 →
//         두 사람이 같은 이벤트를 같은 순서로 받는지 → 한 명이 끊겼다가(탭 닫기) 토큰으로 재접속 → 같은 자리·같은 진행인지
//   배포본 서버는 빠른 모드가 아니라서 몇 분 걸립니다. 만든 방은 접속이 모두 끊기면 사라집니다.
import { TestClient } from './client.js';

const arg = process.argv[2] || process.env.JURU_LIVE_URL;
if (!arg) { console.error('사용법: npm run test:live -- https://<배포 주소>'); process.exit(2); }
const base = new URL(arg);
const WS = `${base.protocol === 'https:' ? 'wss' : 'ws'}://${base.host}/ws`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fail = 0;
const check = (c, m) => { if (!c) fail++; console.log(c ? '  ✅' : '  ❌', m); };
const step = (m) => console.log(`\n▶ ${m}`);

const health = await fetch(new URL('/health', base)).then((r) => r.json()).catch((e) => ({ error: String(e) }));
check(health.ok === true, `/health 응답 ${JSON.stringify(health)}`);
if (!health.ok) process.exit(1);

const A = new TestClient(WS, 'A'), B = new TestClient(WS, 'B');
try {
  step('방 만들기 / 참가');
  await A.connect('new');
  A.send({ t: 'create', nick: '점검A' });
  await A.wait((c) => c.code, 15000);
  check(/^[A-Z0-9]{5}$/.test(A.code), `방 코드 발급 (${A.code})`);
  await B.connect(A.code);
  B.send({ t: 'join', code: A.code, nick: '점검B' });
  await B.wait((c) => c.you, 15000);
  await A.wait((c) => c.room?.players.length === 2, 15000);
  check(true, 'B 가 A 의 대기실에 표시됨');

  step('봇 2명 추가 후 시작 (10턴)');
  A.send({ t: 'addBot' }); A.send({ t: 'addBot' });
  A.send({ t: 'settings', settings: { turns: 10 } });
  B.send({ t: 'ready', ready: true });
  await A.wait((c) => c.room?.players.length === 4 && c.room.players.every((p) => p.id === c.room.hostId || p.ready), 15000);
  A.send({ t: 'start' });
  await A.wait((c) => c.game, 30000);
  check(true, '게임 시작');

  step('2턴 진행 대기 (실제 속도, 수 분 걸릴 수 있음)');
  await A.wait((c) => c.game?.turn >= 2, 10 * 60 * 1000);
  // 같은 방송 메시지를 받은 시점에서 비교 (서버가 보낸 시각 serverNow 가 같을 때)
  for (let i = 0; i < 40 && A.game.serverNow !== B.game.serverNow; i++) await sleep(150);
  const n = Math.min(A.fxLog.length, B.fxLog.length);
  check(n > 5 && JSON.stringify(A.fxLog.slice(0, n)) === JSON.stringify(B.fxLog.slice(0, n)), `사람 2명이 같은 이벤트를 같은 순서로 받음 (${n}개)`);
  const pos = (c) => JSON.stringify(c.game.players.map((p) => [p.id, p.coins, p.node]));
  check(pos(A) === pos(B), '두 화면의 코인·말 위치 일치');

  step('B 연결 끊기(탭 닫기) → 토큰으로 재접속');
  const { token, code, you } = B;
  B.ws.close();
  await A.wait((c) => c.game.players.find((p) => p.id === you)?.connected === false, 15000);
  check(true, 'A 화면에 B 접속 끊김 표시');
  const before = A.game.players.find((p) => p.id === you);
  await sleep(3000);
  const B2 = new TestClient(WS, 'B2');
  await B2.connect(code);
  B2.send({ t: 'resume', code, token });
  await B2.wait((c) => c.game && c.you === you, 15000);
  check(B2.you === you, `같은 자리로 복귀 (${you})`);
  const after = B2.game.players.find((p) => p.id === you);
  check(after.connected === true && after.coins >= 0 && after.node !== undefined, `상태 복구 (코인 ${before.coins} → ${after.coins})`);
  const from = A.fxLog.length;
  await A.wait((c) => c.fxLog.length >= from + 3, 5 * 60 * 1000);
  await sleep(1500);
  const firstSeq = A.fxLog[from][0];
  const tail = (c) => JSON.stringify(c.fxLog.filter(([s]) => s >= firstSeq).slice(0, 3));
  check(tail(A) === tail(B2), '재접속 후 두 사람이 같은 이벤트를 받음');
  B2.ws.close();
} catch (e) {
  fail++;
  console.error('  ❌ 오류:', e.message);
}
A.ws?.close();
console.log(fail ? `\n❌ 배포본 점검 실패 ${fail}건` : '\n✅ 배포본 점검 통과');
process.exit(fail ? 1 : 0);
