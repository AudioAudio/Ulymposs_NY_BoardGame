// 테스트용 자동 플레이 클라이언트 (실제 WebSocket 접속)
export class TestClient {
  constructor(url, name, opts = {}) {
    this.url = url; this.name = name; this.opts = opts;
    this.room = null; this.game = null; this.you = null; this.token = null; this.code = null;
    this.answered = new Set(); this.errors = []; this.fx = []; this.fxLog = []; this.mgMsgs = 0;
    this.handlers = [];
  }
  // room: 'new'(방 만들기) 또는 방 코드. Cloudflare 서버는 방마다 접속 주소가 다르고, Node 서버는 무시합니다.
  connect(room = 'new') {
    return new Promise((res, rej) => {
      this.ws = new WebSocket(`${this.url}?room=${encodeURIComponent(room)}`);
      this.ws.onopen = () => res();
      this.ws.onerror = (e) => rej(e);
      this.ws.onmessage = (ev) => this.onMsg(JSON.parse(ev.data));
      this.ws.onclose = () => { this.closed = true; };
    });
  }
  send(o) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); }
  wait(pred, ms = 60000) {
    return new Promise((res, rej) => {
      if (pred(this)) return res();
      const h = () => { if (pred(this)) { clearTimeout(t); this.handlers = this.handlers.filter((x) => x !== h); res(); } };
      const t = setTimeout(() => { this.handlers = this.handlers.filter((x) => x !== h); rej(new Error(`${this.name} wait timeout`)); }, ms);
      this.handlers.push(h);
    });
  }
  onMsg(m) {
    if (m.t === 'joined') { this.you = m.you; this.token = m.token; this.code = m.code; }
    if (m.t === 'room') this.room = m;
    if (m.t === 'game') { this.game = m; this.autoplay(); }
    if (m.t === 'fx') { this.fx.push(m.fx); this.fxLog.push([m.seq, m.fx]); }
    if (m.t === 'mg') { this.mgMsgs++; this.mgPlay(m); }
    if (m.t === 'error') this.errors.push(m.msg);
    if (m.t === 'roomClosed') this.roomClosed = m;
    if (m.t === 'sping') this.send({ t: 'spong', st: m.st });
    for (const h of [...this.handlers]) h();
  }
  autoplay() {
    if (this.opts.passive) return;
    for (const pr of this.game.prompts) {
      if (pr.pid !== this.you || this.answered.has(pr.id)) continue;
      this.answered.add(pr.id);
      const ans = this.decide(pr);
      const delay = 5 + Math.random() * 30;
      setTimeout(() => {
        // 일부러 잘못된 입력 + 중복 입력도 보냄 (서버 검증 테스트)
        if (Math.random() < 0.15) this.send({ t: 'answer', promptId: pr.id, answer: { slot: 99, target: 'zz', to: -5, buy: ['nope'] } });
        this.send({ t: 'answer', promptId: pr.id, answer: ans });
        if (Math.random() < 0.2) this.send({ t: 'answer', promptId: pr.id, answer: ans });
      }, delay);
    }
  }
  decide(pr) {
    const me = this.game.players.find((p) => p.id === this.you);
    const others = this.game.players.filter((p) => p.id !== this.you).map((p) => p.id);
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    switch (pr.kind) {
      case 'item': {
        const idx = me.items.map((k, i) => [k, i]).filter(([k]) => !['shield', 'reflect', 'secretKey'].includes(k));
        if (!idx.length || Math.random() < 0.4) return { slot: null, roll: Math.random() < 0.5 };
        const [, slot] = pick(idx);
        return { slot, target: pick(others), number: 1 + Math.floor(Math.random() * 6), roll: true };
      }
      case 'path': { const en = pr.data.options.filter((o) => !o.disabled); return { to: pick(en).to }; }
      case 'target': return pick(pr.data.candidates);
      case 'number': return 1 + Math.floor(Math.random() * 6);
      case 'shop': {
        const aff = pr.data.catalog.filter((c) => c.price <= pr.data.coins);
        return { buy: aff.length && pr.data.space > 0 && Math.random() < 0.6 ? [pick(aff).key] : [] };
      }
      case 'mission': return Math.random() < 0.6 ? 'done' : 'skip';
      default: return true;
    }
  }
  mgPlay(m) {
    if (this.opts.passive || !this.game || this.game.phase !== 'MINIGAME_PLAY') return;
    const s = m.s, id = m.id;
    const r = Math.random;
    if (r() < 0.5) return;
    switch (id) {
      case 'yut': if (s.cur === this.you) this.send({ t: 'mg', d: { a: 'throw' } }); break;
      case 'alkkagi': {
        const mine = s.stones.filter((st) => st[1] === this.you && st[4]);
        if (s.stage === 'aim' && mine.length && !s.aimed.includes(this.you)) this.send({ t: 'mg', d: { a: 'aim', stone: mine[0][0], angle: r() * 6.28, power: r() } });
        break;
      }
      case 'jegi': this.send({ t: 'mg', d: { a: 'kick' } }); break;
      case 'tuho': this.send({ t: 'mg', d: { a: 'throw', angle: r() - 0.5, power: r() } }); break;
      case 'top': case 'kite': case 'land': this.send({ t: 'mg', d: { a: 'dir', x: Math.round(r() * 2 - 1), y: Math.round(r() * 2 - 1) } }); break;
      case 'marble': this.send({ t: 'mg', d: { a: 'shoot', angle: -Math.PI / 2 + (r() - 0.5), power: r() } }); break;
      default:
    }
  }
}
