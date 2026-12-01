// 서버 연결 — 자동 재접속(같은 탭 새로고침 포함), 서버 시계 동기화
//
// 접속 주소는 방 단위입니다:  /ws?room=new (방 만들기)  /ws?room=ABCDE (참가·관전·재접속)
//   - Cloudflare 서버(최종): 방 하나가 Durable Object 하나라서, 방 코드로 어느 객체에 붙을지 정합니다.
//   - Node 임시 서버: room 값을 무시하고 /ws 하나로 처리합니다. (같은 클라이언트로 두 서버 모두 동작)
// 그래서 방을 고르기 전(메뉴 화면)에는 소켓을 열지 않고, create/join/spectate/resume 을 보낼 때
// 그 방으로 연결한 뒤 메시지를 보냅니다. 나머지 코드는 예전처럼 on / send / connect 만 쓰면 됩니다.
//
// 재접속 정보(방 코드 + 토큰) 저장:
//   - sessionStorage: 이 탭의 현재 자리 (새로고침하면 그대로 복귀)
//   - localStorage  : 최근 자리 목록 (탭을 닫았다가 새 탭으로 열어도 복귀)
//   같은 브라우저에서 탭 2개로 서로 다른 플레이어를 할 수 있도록, 새 탭은 BroadcastChannel 로
//   "지금 다른 탭이 쓰고 있는 자리"를 물어보고 아무도 쓰지 않는 자리만 이어받습니다.
const CODE_RE = /^[A-Z0-9]{4,8}$/;
const ROOM_MSGS = new Set(['create', 'join', 'spectate', 'resume']);
const SS_KEY = 'juru.session';
const LS_KEY = 'juru.sessions';
const LS_TTL = 6 * 60 * 60 * 1000; // 6시간 지난 자리는 버림
const TAB_ASK_MS = 250;

const store = {
  list() {
    try {
      const all = JSON.parse(localStorage.getItem(LS_KEY) || '[]');
      return Array.isArray(all) ? all.filter((s) => s && s.code && s.token && Date.now() - (s.ts || 0) < LS_TTL) : [];
    } catch { return []; }
  },
  save(list) { try { localStorage.setItem(LS_KEY, JSON.stringify(list.slice(0, 8))); } catch {} },
  remember(s) { this.save([{ code: s.code, token: s.token, ts: Date.now() }, ...this.list().filter((x) => x.token !== s.token)]); },
  forget(token) { this.save(this.list().filter((x) => x.token !== token)); },
};

export class Net {
  constructor() {
    this.handlers = {};
    this.offset = 0; this.rtt = 100; this.bestRtt = 1e9;
    this.ws = null; this.wantOpen = false; this.connected = false;
    try { this.session = JSON.parse(sessionStorage.getItem(SS_KEY) || 'null'); } catch { this.session = null; }
    this.room = this.session?.code || null; // 현재(또는 연결할) 방 코드, 'new' = 새 방
    // 다른 탭이 "누가 어떤 자리를 쓰고 있나" 물으면 내 자리를 알려 줌
    this.tabs = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('juru.tabs') : null;
    if (this.tabs) this.tabs.onmessage = (ev) => {
      if (ev.data?.q === 'who' && this.session) this.tabs.postMessage({ a: 'mine', ask: ev.data.ask, token: this.session.token });
    };
  }
  // 이어받을 수 있는 자리가 있을 수도 있는지 (시작 화면에서 메뉴 대신 "재접속 중" 을 보여줄지 판단)
  hasSaved() { return !!this.session || store.list().length > 0; }
  // 시작할 때 이어받을 자리 찾기: 이 탭의 자리(새로고침) → 다른 탭이 쓰지 않는 최근 자리(탭을 닫았던 경우)
  async restore() {
    if (this.session) return this.session;
    const cands = store.list();
    if (!cands.length) return null;
    const busy = new Set();
    if (this.tabs) {
      const ask = Math.random().toString(36).slice(2);
      const prev = this.tabs.onmessage;
      this.tabs.onmessage = (ev) => { if (ev.data?.a === 'mine' && ev.data.ask === ask) busy.add(ev.data.token); else prev(ev); };
      this.tabs.postMessage({ q: 'who', ask });
      await new Promise((r) => setTimeout(r, TAB_ASK_MS));
      this.tabs.onmessage = prev;
    }
    const s = cands.find((c) => !busy.has(c.token));
    if (!s) return null;
    this.setSession({ code: s.code, token: s.token });
    this.room = s.code;
    return s;
  }
  setSession(s) {
    this.session = s;
    try { sessionStorage.setItem(SS_KEY, JSON.stringify(s)); } catch {}
    store.remember(s);
  }
  on(t, fn) { (this.handlers[t] ||= []).push(fn); }
  emit(t, m) { for (const f of this.handlers[t] || []) f(m); }
  url(room) { return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?room=${encodeURIComponent(room)}`; }
  connect(room = this.room) {
    this.wantOpen = true;
    this.room = room;
    if (!room) { // 아직 방을 고르지 않음 → 소켓 없이 대기
      this.connected = true; this.emit('open');
      return Promise.resolve();
    }
    return new Promise((res) => {
      const ws = new WebSocket(this.url(room));
      this.ws = ws;
      ws.onopen = () => { if (this.ws !== ws) return; this.connected = true; this.emit('open'); this.pingLoop(); res(); };
      ws.onmessage = (ev) => {
        if (this.ws !== ws) return;
        let m; try { m = JSON.parse(ev.data); } catch { return; }
        if (m.t === 'pong') {
          const now = Date.now(), rtt = now - m.ct;
          this.rtt = this.rtt * 0.7 + rtt * 0.3;
          if (rtt <= this.bestRtt * 1.3) { this.offset = m.st - (m.ct + rtt / 2); this.bestRtt = Math.min(this.bestRtt, rtt); }
          return;
        }
        if (m.t === 'sping') { this.send({ t: 'spong', st: m.st }); return; }
        if (m.t === 'joined') {
          this.room = m.code;
          if (m.token) this.setSession({ code: m.code, token: m.token });
        }
        if (m.t === 'kicked' || m.t === 'roomClosed') this.clearSession();
        this.emit(m.t, m);
        this.emit('*', m);
      };
      ws.onclose = () => {
        if (this.ws !== ws) return; // 다른 방으로 옮기면서 닫은 소켓
        this.connected = false;
        clearInterval(this.pingTimer);
        this.ws = null;
        this.emit('close');
        if (!this.wantOpen) return;
        if (this.session) setTimeout(() => this.reconnect(), 1500);
        else { this.room = null; setTimeout(() => { this.connected = true; this.emit('open'); }, 0); } // 방에 못 들어간 채 끊김 → 메뉴 상태로
      };
      ws.onerror = () => {};
    });
  }
  async reconnect() {
    if (!this.session) return;
    await this.connect(this.session.code);
    this.send({ t: 'resume', code: this.session.code, token: this.session.token });
  }
  clearSession() {
    if (this.session) store.forget(this.session.token);
    this.session = null;
    try { sessionStorage.removeItem(SS_KEY); } catch {}
  }
  pingLoop() {
    clearInterval(this.pingTimer);
    const ping = () => this.send({ t: 'ping', ct: Date.now() });
    ping(); setTimeout(ping, 300); setTimeout(ping, 700);
    this.pingTimer = setInterval(ping, 3000);
  }
  // 방 관련 메시지면 해당 방 소켓으로 옮긴 뒤 전송
  send(o) {
    if (ROOM_MSGS.has(o.t)) {
      const target = o.t === 'create' ? 'new' : String(o.code ?? '').trim().toUpperCase();
      if (target !== 'new' && !CODE_RE.test(target)) {
        setTimeout(() => this.emit('error', { code: 'NO_ROOM', msg: '존재하지 않는 방 코드입니다.' }), 0);
        return;
      }
      if (target === 'new' || target !== this.room || !this.ws || this.ws.readyState > 1) {
        this.switchRoom(target).then(() => this.rawSend(o.code !== undefined ? { ...o, code: target } : o));
        return;
      }
    }
    this.rawSend(o);
  }
  switchRoom(room) {
    const old = this.ws;
    this.ws = null;
    clearInterval(this.pingTimer);
    if (old && old.readyState <= 1) old.close();
    return this.connect(room);
  }
  rawSend(o) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); }
  now() { return Date.now() + this.offset; } // 서버 기준 현재 시각
}
