// 서버 스모크 테스트: wrangler dev 가 떠 있는 상태에서 `npm run smoke`
// 3명이 접속 → 시작 → 2라운드 동안 주사위를 굴리고, 차례 위반이 거부되는지 확인한다.
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:8787';
const WS_BASE = BASE.replace(/^http/, 'ws');

function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL:', msg);
    process.exit(1);
  }
}

class Bot {
  constructor(name) {
    this.name = name;
    this.inbox = [];
    this.waiters = [];
  }
  open(code) {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(`${WS_BASE}/api/rooms/${code}/ws`);
      this.ws.onopen = () => resolve();
      this.ws.onerror = reject;
      this.ws.onmessage = (ev) => {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'welcome') this.id = msg.playerId;
        if ('state' in msg) this.state = msg.state;
        this.inbox.push(msg);
        this.waiters = this.waiters.filter((w) => !w(msg));
      };
    });
  }
  send(m) {
    this.ws.send(JSON.stringify(m));
  }
  waitFor(pred, ms = 3000) {
    const hit = this.inbox.find(pred);
    if (hit) {
      this.inbox.splice(this.inbox.indexOf(hit), 1);
      return Promise.resolve(hit);
    }
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error(`${this.name}: timeout`)), ms);
      this.waiters.push((m) => {
        if (!pred(m)) return false;
        clearTimeout(t);
        this.inbox.splice(this.inbox.indexOf(m), 1);
        resolve(m);
        return true;
      });
    });
  }
}

const { code } = await (await fetch(`${BASE}/api/rooms`, { method: 'POST' })).json();
console.log('room', code);
const bots = ['하나', '둘', '셋'].map((n) => new Bot(n));
for (const b of bots) {
  await b.open(code);
  b.send({ type: 'join', name: b.name, protocol: 1 });
  await b.waitFor((m) => m.type === 'welcome');
}
await new Promise((r) => setTimeout(r, 200));
assert(bots[0].state.players.length === 3, 'three players joined');
assert(bots[0].state.hostId === bots[0].id, 'first player is host');

bots[1].send({ type: 'start' });
await bots[1].waitFor((m) => m.type === 'error' && m.code === 'not_host');
bots[0].send({ type: 'start' });
await bots[2].waitFor((m) => m.type === 'events' && m.events.some((e) => e.kind === 'gameStarted'));

bots[2].send({ type: 'roll' });
await bots[2].waitFor((m) => m.type === 'error' && m.code === 'not_your_turn');

let rounds = 0;
for (let i = 0; i < 6; i++) {
  const b = bots[i % 3];
  b.send({ type: 'roll' });
  const ev = await bots[0].waitFor((m) => m.type === 'events' && m.events.some((e) => e.kind === 'diceRolled'));
  const roll = ev.events.find((e) => e.kind === 'diceRolled');
  assert(roll.playerId === b.id, 'correct roller');
  assert(roll.value >= 1 && roll.value <= 6, 'die in range');
  if (ev.events.some((e) => e.kind === 'roundCompleted')) rounds++;
  console.log(`${b.name} rolled ${roll.value} → tile ${roll.path.at(-1)}`);
}
assert(rounds === 2, `two rounds completed (got ${rounds})`);
assert(bots[1].state.round === 3, 'round counter advanced');
const s0 = JSON.stringify(bots[0].state), s2 = JSON.stringify(bots[2].state);
assert(s0 === s2, 'all clients see identical state');

console.log('OK: smoke test passed');
for (const b of bots) b.ws.close();
process.exit(0);
