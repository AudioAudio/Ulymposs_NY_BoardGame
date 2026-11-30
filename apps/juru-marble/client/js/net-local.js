// 체험판(단일 HTML / Claude 아티팩트)용 네트워크 대체 모듈
// 서버(RoomManager/Game/미니게임)를 브라우저 안에서 그대로 실행하고, WebSocket 대신 메모리로 메시지를 주고받습니다.
import { RoomManager } from '../../server/room.js';

class Emitter {
  on(t, f) { ((this.h ||= {})[t] ||= []).push(f); }
  emit(t, ...a) { for (const f of this.h?.[t] || []) f(...a); }
}
class LocalConn extends Emitter {
  constructor(client) { super(); this.client = client; this.open = true; }
  send(str) { if (this.open) setTimeout(() => this.client._deliver(str), 0); }
  close() { if (!this.open) return; this.open = false; this.emit('close'); }
}
let mgr = null;

export class Net {
  constructor() {
    this.handlers = {}; this.offset = 0; this.rtt = 0; this.session = null;
    this.connected = false; this.wantOpen = false; this.local = true; this.autoBots = 0;
  }
  on(t, fn) { (this.handlers[t] ||= []).push(fn); }
  emit(t, m) { for (const f of this.handlers[t] || []) f(m); }
  async connect() {
    mgr ||= new RoomManager();
    this.conn = new LocalConn(this);
    this.ws = { readyState: 1, close: () => this.conn.close() };
    mgr.onConnection(this.conn);
    this.connected = true;
    this.emit('open');
  }
  _deliver(str) {
    const m = JSON.parse(str);
    if (m.t === 'sping') { this.send({ t: 'spong', st: m.st }); return; }
    if (m.t === 'joined' && this.autoBots) {
      const n = this.autoBots; this.autoBots = 0;
      for (let i = 0; i < n; i++) setTimeout(() => this.send({ t: 'addBot' }), 60 * (i + 1));
    }
    this.emit(m.t, m);
    this.emit('*', m);
  }
  send(o) {
    if (!this.conn?.open) return;
    if (o.t === 'join' || o.t === 'spectate') {
      setTimeout(() => this.emit('error', { msg: '체험판에서는 봇과 함께 플레이합니다. 친구와 온라인 대전은 서버 버전(npm start)을 실행하세요.' }), 0);
      return;
    }
    if (o.t === 'create') this.autoBots = 3;
    const s = JSON.stringify(o);
    setTimeout(() => this.conn.emit('message', s), 0);
  }
  clearSession() {}
  reconnect() {}
  now() { return Date.now(); }
}
