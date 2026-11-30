// 서버 연결 — 자동 재접속(같은 탭 새로고침 포함), 서버 시계 동기화
export class Net {
  constructor() {
    this.handlers = {};
    this.offset = 0; this.rtt = 100; this.bestRtt = 1e9;
    this.ws = null; this.wantOpen = false; this.connected = false;
    this.session = JSON.parse(sessionStorage.getItem('juru.session') || 'null');
  }
  on(t, fn) { (this.handlers[t] ||= []).push(fn); }
  emit(t, m) { for (const f of this.handlers[t] || []) f(m); }
  url() { return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`; }
  connect() {
    this.wantOpen = true;
    return new Promise((res) => {
      const ws = new WebSocket(this.url());
      this.ws = ws;
      ws.onopen = () => { this.connected = true; this.emit('open'); this.pingLoop(); res(); };
      ws.onmessage = (ev) => {
        let m; try { m = JSON.parse(ev.data); } catch { return; }
        if (m.t === 'pong') {
          const now = Date.now(), rtt = now - m.ct;
          this.rtt = this.rtt * 0.7 + rtt * 0.3;
          if (rtt <= this.bestRtt * 1.3) { this.offset = m.st - (m.ct + rtt / 2); this.bestRtt = Math.min(this.bestRtt, rtt); }
          return;
        }
        if (m.t === 'sping') { this.send({ t: 'spong', st: m.st }); return; }
        if (m.t === 'joined') { if (m.token) { this.session = { code: m.code, token: m.token }; sessionStorage.setItem('juru.session', JSON.stringify(this.session)); } }
        if (m.t === 'kicked') this.clearSession();
        this.emit(m.t, m);
        this.emit('*', m);
      };
      ws.onclose = () => {
        this.connected = false;
        clearInterval(this.pingTimer);
        this.emit('close');
        if (this.wantOpen) setTimeout(() => this.reconnect(), 1500);
      };
      ws.onerror = () => {};
    });
  }
  async reconnect() {
    await this.connect();
    if (this.session) this.send({ t: 'resume', code: this.session.code, token: this.session.token });
  }
  clearSession() { this.session = null; sessionStorage.removeItem('juru.session'); }
  pingLoop() {
    const ping = () => this.send({ t: 'ping', ct: Date.now() });
    ping(); setTimeout(ping, 300); setTimeout(ping, 700);
    this.pingTimer = setInterval(ping, 3000);
  }
  send(o) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); }
  now() { return Date.now() + this.offset; } // 서버 기준 현재 시각
}
