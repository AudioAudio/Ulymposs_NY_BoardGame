// 방 하나를 맡는 Durable Object.
// server/room.js 의 RoomManager 를 그대로 띄우고, Cloudflare WebSocket 을 RoomManager 가 기대하는
// conn 인터페이스(send / close / on('message'|'close') / open)로 감싸서 넘깁니다.
//
// 현재 방식: 게임 상태는 Durable Object 메모리에 있고, 접속이 하나라도 있는 동안 유지됩니다.
//   (WebSocket Hibernation 은 쓰지 않음 — 게임 진행이 setTimeout 기반이라 객체가 계속 살아 있어야 함)
//   모두 나간 뒤 Cloudflare 가 객체를 내리면 그 방은 사라집니다. 상태 저장(storage)은 다음 단계 작업입니다.

class DOConn {
  constructor(ws) {
    this.ws = ws;
    this.open = true;
    this.handlers = { message: [], close: [] };
    ws.addEventListener('message', (ev) => {
      const data = typeof ev.data === 'string' ? ev.data : new TextDecoder().decode(ev.data);
      if (data.length > 256 * 1024) { this.close(); return; }
      for (const f of this.handlers.message) f(data);
    });
    ws.addEventListener('close', () => this._closed());
    ws.addEventListener('error', () => this._closed());
  }
  on(type, fn) { (this.handlers[type] ||= []).push(fn); }
  _closed() {
    if (!this.open) return;
    this.open = false;
    for (const f of this.handlers.close) f();
  }
  send(str) {
    if (!this.open) return;
    try { this.ws.send(str); } catch { this._closed(); }
  }
  close() {
    if (!this.open) return;
    try { this.ws.close(1000, 'bye'); } catch {}
    this._closed();
  }
}

let roomModule = null;
// 게임 모듈은 환경 변수(테스트용 시간 배율 등)를 읽은 뒤에 불러옵니다. (모듈이 로드될 때 값을 읽기 때문)
async function loadRoomModule(env) {
  if (roomModule) return roomModule;
  const pe = (globalThis.process ??= { env: {} }).env ??= {};
  for (const k of ['JURU_FAST', 'JURU_MIN_PLAYERS']) if (env[k] !== undefined && env[k] !== '') pe[k] = String(env[k]);
  roomModule = await import('../server/room.js');
  return roomModule;
}

export class JuruRoom {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.mgr = null;
  }

  async fetch(request) {
    const code = request.headers.get('X-Juru-Room');
    if (!code) return new Response('missing room', { status: 400 });
    if (!this.mgr) {
      const { RoomManager } = await loadRoomModule(this.env);
      this.mgr = new RoomManager({ fixedCode: code });
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    this.mgr.onConnection(new DOConn(server));
    return new Response(null, { status: 101, webSocket: client });
  }
}
