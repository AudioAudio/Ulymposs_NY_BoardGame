// 방 / 대기실 관리
import { randomInt, randomHex, ENV } from './rand.js';
import { CONFIG } from '../shared/config.js';
import { CHARACTER_IDS, MINIGAME_IDS } from '../shared/defs.js';
import { Game } from './game.js';

const MIN_PLAYERS = Number(ENV.JURU_MIN_PLAYERS || CONFIG.minPlayers);
const ROOM_IDLE_MS = 15 * 60 * 1000;
const BOT_NAMES = ['봇돌이', '봇순이', '봇냥이', '봇멍이', '봇곰이'];

const clean = (s, n = 12) => String(s ?? '').replace(/[<>&"'`\n\r\t]/g, '').trim().slice(0, n);

export class RoomManager {
  // fixedCode: Cloudflare Durable Object 처럼 "방 하나 = 인스턴스 하나" 인 환경에서 쓸 방 코드.
  //            지정하면 이 매니저는 그 코드의 방만 만들 수 있습니다. (Node 서버는 지정하지 않음)
  constructor({ fixedCode = null } = {}) {
    this.rooms = new Map();
    this.fixedCode = fixedCode;
    this.cleanupTimer = setInterval(() => this.cleanup(), 60 * 1000);
    this.cleanupTimer?.unref?.();
  }
  newCode() {
    if (this.fixedCode) return this.rooms.has(this.fixedCode) ? null : this.fixedCode;
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (;;) {
      let c = '';
      for (let i = 0; i < 5; i++) c += A[randomInt(A.length)];
      if (!this.rooms.has(c)) return c;
    }
  }
  cleanup() {
    const now = Date.now();
    for (const [code, r] of this.rooms) {
      if (r.connectedHumans().length === 0 && now - r.lastActive > ROOM_IDLE_MS) { r.destroy(); this.rooms.delete(code); }
    }
  }
  onConnection(conn) {
    const ctx = { conn, room: null, pid: null, spectator: false };
    conn.on('message', (raw) => {
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }
      if (!msg || typeof msg.t !== 'string') return;
      try { this.handle(ctx, msg); } catch (e) { console.error('handle error', e); }
    });
    conn.on('close', () => { if (ctx.room) ctx.room.onDisconnect(ctx); });
  }
  send(conn, obj) { conn.send(JSON.stringify(obj)); }
  handle(ctx, msg) {
    const { conn } = ctx;
    if (msg.t === 'ping') { this.send(conn, { t: 'pong', ct: msg.ct, st: Date.now() }); return; }
    if (msg.t === 'create') {
      if (ctx.room) return;
      const code = this.newCode();
      if (!code) { this.send(conn, { t: 'error', code: 'CODE_TAKEN', msg: '방 코드가 겹쳤습니다. 다시 만들어 주세요.' }); return; }
      const room = new Room(code, this);
      this.rooms.set(code, room);
      room.addHuman(ctx, msg.nick, msg.char);
      return;
    }
    if (msg.t === 'join' || msg.t === 'resume' || msg.t === 'spectate') {
      if (ctx.room) return;
      const code = clean(msg.code, 8).toUpperCase();
      const room = this.rooms.get(code);
      if (!room) { this.send(conn, { t: 'error', code: 'NO_ROOM', msg: '존재하지 않는 방 코드입니다.' }); return; }
      if (msg.t === 'resume') {
        if (!room.resume(ctx, msg.token)) this.send(conn, { t: 'error', code: 'RESUME_FAIL', msg: '재접속 정보가 만료되었습니다.' });
        return;
      }
      if (msg.t === 'spectate') { room.addSpectator(ctx); return; }
      room.addHuman(ctx, msg.nick, msg.char);
      return;
    }
    if (!ctx.room) return;
    ctx.room.lastActive = Date.now();
    ctx.room.onMessage(ctx, msg);
  }
}

export class Room {
  constructor(code, mgr) {
    this.code = code;
    this.mgr = mgr;
    this.players = []; // 입장 순서
    this.spectators = new Set();
    this.hostId = null;
    this.phase = 'LOBBY';
    this.game = null;
    this.lastActive = Date.now();
    this.settings = {
      turns: CONFIG.defaultTurns,
      minigames: [...MINIGAME_IDS],
      items: true, events: true, drink: true,
    };
    this.pingTimer = setInterval(() => this.pingAll(), 2000);
    this.pingTimer.unref?.();
    this.seq = 1;
  }
  destroy() { clearInterval(this.pingTimer); this.game?.abort(); }
  connectedHumans() { return this.players.filter((p) => !p.isBot && p.connected); }
  byId(id) { return this.players.find((p) => p.id === id); }
  freeChar() { return CHARACTER_IDS.find((c) => !this.players.some((p) => p.char === c)); }

  error(ctx, msg) { this.mgr.send(ctx.conn, { t: 'error', msg }); }

  addHuman(ctx, nick, char) {
    if (this.phase !== 'LOBBY') { this.error(ctx, '이미 게임이 진행 중입니다. 관전자로 입장하거나 재접속 정보를 사용하세요.'); return; }
    if (this.players.length >= CONFIG.maxPlayers) { this.error(ctx, '방이 가득 찼습니다. (최대 5명)'); return; }
    const p = {
      id: 'p' + this.seq++, token: randomHex(16),
      nick: clean(nick) || `플레이어${this.seq - 1}`, char: null, ready: false, connected: true, isBot: false,
      ctx, rtt: 80, lastPing: 0,
    };
    p.char = CHARACTER_IDS.includes(char) && !this.players.some((q) => q.char === char) ? char : this.freeChar();
    this.players.push(p);
    if (!this.hostId) this.hostId = p.id;
    ctx.room = this; ctx.pid = p.id;
    this.mgr.send(ctx.conn, { t: 'joined', code: this.code, you: p.id, token: p.token, spectator: false });
    this.broadcastRoom();
  }
  addSpectator(ctx) {
    ctx.room = this; ctx.spectator = true;
    this.spectators.add(ctx);
    this.mgr.send(ctx.conn, { t: 'joined', code: this.code, you: null, spectator: true });
    this.sendRoom(ctx);
    if (this.game) this.game.sendFull(ctx);
  }
  resume(ctx, token) {
    const p = this.players.find((q) => q.token === token && !q.isBot);
    if (!p) return false;
    if (p.ctx && p.ctx !== ctx && p.ctx.conn.open) p.ctx.conn.close();
    p.ctx = ctx; p.connected = true;
    ctx.room = this; ctx.pid = p.id;
    this.mgr.send(ctx.conn, { t: 'joined', code: this.code, you: p.id, token: p.token, spectator: false, resumed: true });
    if (!this.hostId || !this.byId(this.hostId)?.connected) this.hostId = p.id;
    this.broadcastRoom();
    if (this.game) { this.game.onReconnect(p.id); this.game.sendFull(ctx); }
    return true;
  }
  onDisconnect(ctx) {
    if (ctx.spectator) { this.spectators.delete(ctx); return; }
    const p = this.byId(ctx.pid);
    if (!p || p.ctx !== ctx) return;
    p.connected = false;
    if (this.phase === 'LOBBY') {
      this.players = this.players.filter((q) => q !== p);
    }
    if (this.hostId === p.id) {
      const nh = this.players.find((q) => !q.isBot && q.connected);
      this.hostId = nh ? nh.id : (this.players.find((q) => !q.isBot)?.id ?? null);
    }
    if (this.game) this.game.onDisconnect(p.id);
    this.broadcastRoom();
  }
  pingAll() {
    for (const p of this.players) {
      if (p.isBot || !p.connected) continue;
      this.mgr.send(p.ctx.conn, { t: 'sping', st: Date.now() });
    }
  }

  // ---- 송신 ----
  roomState() {
    return {
      t: 'room', code: this.code, phase: this.phase, hostId: this.hostId, settings: this.settings, minPlayers: MIN_PLAYERS,
      players: this.players.map((p) => ({ id: p.id, nick: p.nick, char: p.char, ready: p.ready, connected: p.connected, isBot: p.isBot })),
      spectators: this.spectators.size,
    };
  }
  sendRoom(ctx) { this.mgr.send(ctx.conn, this.roomState()); }
  broadcastRoom() { this.broadcast(this.roomState()); }
  broadcast(obj) {
    const s = JSON.stringify(obj);
    for (const p of this.players) if (!p.isBot && p.connected) p.ctx.conn.send(s);
    for (const c of this.spectators) c.conn.send(s);
  }
  sendTo(pid, obj) {
    const p = this.byId(pid);
    if (p && !p.isBot && p.connected) p.ctx.conn.send(JSON.stringify(obj));
  }

  // ---- 수신 ----
  onMessage(ctx, msg) {
    if (msg.t === 'spong') {
      const p = this.byId(ctx.pid);
      if (p && typeof msg.st === 'number') p.rtt = Math.max(0, Math.min(1000, Date.now() - msg.st)) * 0.3 + p.rtt * 0.7;
      return;
    }
    if (ctx.spectator) return;
    const me = this.byId(ctx.pid);
    if (!me) return;
    const isHost = this.hostId === me.id;
    if (this.phase === 'LOBBY') {
      switch (msg.t) {
        case 'setNick': me.nick = clean(msg.nick) || me.nick; break;
        case 'setChar':
          if (!CHARACTER_IDS.includes(msg.char)) return this.error(ctx, '알 수 없는 캐릭터입니다.');
          if (this.players.some((q) => q !== me && q.char === msg.char)) return this.error(ctx, '이미 다른 플레이어가 선택한 캐릭터입니다.');
          me.char = msg.char; break;
        case 'ready': me.ready = !!msg.ready; break;
        case 'settings': {
          if (!isHost) return this.error(ctx, '방장만 설정을 바꿀 수 있습니다.');
          const s = msg.settings || {};
          if (CONFIG.turnOptions.includes(s.turns)) this.settings.turns = s.turns;
          if (Array.isArray(s.minigames)) {
            const mg = s.minigames.filter((m) => MINIGAME_IDS.includes(m));
            if (mg.length) this.settings.minigames = [...new Set(mg)];
          }
          for (const k of ['items', 'events', 'drink']) if (typeof s[k] === 'boolean') this.settings[k] = s[k];
          for (const p of this.players) if (p.id !== this.hostId && !p.isBot) p.ready = false;
          break;
        }
        case 'addBot': {
          if (!isHost) return;
          if (this.players.length >= CONFIG.maxPlayers) return this.error(ctx, '방이 가득 찼습니다.');
          const id = 'b' + this.seq++;
          this.players.push({ id, token: null, nick: BOT_NAMES.find((n) => !this.players.some((q) => q.nick === n)) || '봇', char: this.freeChar(), ready: true, connected: true, isBot: true, ctx: null, rtt: 0 });
          break;
        }
        case 'kick': {
          if (!isHost) return;
          const t = this.byId(msg.id);
          if (!t || t.id === me.id) return;
          this.players = this.players.filter((q) => q !== t);
          if (!t.isBot) { this.mgr.send(t.ctx.conn, { t: 'kicked' }); t.ctx.room = null; }
          break;
        }
        case 'start': {
          if (!isHost) return this.error(ctx, '방장만 시작할 수 있습니다.');
          const err = this.canStart();
          if (err) return this.error(ctx, err);
          // mgTest: 미니게임 단위 테스트(주소 ?mg=<id>) — 보드 진행 없이 그 미니게임만 반복
          this.startGame(MINIGAME_IDS.includes(msg.mgTest) ? msg.mgTest : null);
          return;
        }
        case 'leave':
          this.players = this.players.filter((q) => q !== me);
          ctx.room = null;
          if (this.hostId === me.id) this.hostId = this.players.find((q) => !q.isBot)?.id ?? null;
          if (!this.players.some((q) => !q.isBot)) { this.destroy(); this.mgr.rooms.delete(this.code); return; }
          break;
        default: return;
      }
      this.broadcastRoom();
      return;
    }
    if (this.phase === 'GAME' && this.game) {
      if (msg.t === 'backToLobby' && isHost && this.game.phase === 'GAME_RESULT') { this.toLobby(); return; }
      if (msg.t === 'rematch' && isHost && this.game.phase === 'GAME_RESULT') {
        this.toLobby(true);
        const err = this.canStart();
        if (err) return this.error(ctx, err);
        this.startGame();
        return;
      }
      if (msg.t === 'hostSkip' && isHost) { this.game.hostForce(); return; }
      if (msg.t === 'endGame') {
        if (!isHost) return this.error(ctx, '방장만 게임을 즉시 종료할 수 있습니다.');
        this.closeNow(me.nick);
        return;
      }
      this.game.onInput(me.id, msg);
    }
  }
  // (검수용) 게임 즉시 종료: 진행 중인 게임을 멈추고 방을 닫은 뒤, 모든 참가자·관전자를 메인 화면으로 돌려보냄
  closeNow(byNick) {
    this.broadcast({ t: 'roomClosed', by: byNick });
    this.destroy();
    for (const p of this.players) if (!p.isBot && p.ctx) p.ctx.room = null;
    for (const c of this.spectators) c.room = null;
    this.players = [];
    this.spectators.clear();
    this.hostId = null;
    if (this.mgr.rooms.get(this.code) === this) this.mgr.rooms.delete(this.code);
  }
  canStart() {
    if (this.players.length < MIN_PLAYERS) return `최소 ${MIN_PLAYERS}명이 필요합니다. (현재 ${this.players.length}명)`;
    if (this.players.some((p) => !p.connected)) return '접속이 끊긴 플레이어가 있습니다.';
    const notReady = this.players.filter((p) => p.id !== this.hostId && !p.ready);
    if (notReady.length) return `준비하지 않은 플레이어: ${notReady.map((p) => p.nick).join(', ')}`;
    const chars = this.players.map((p) => p.char);
    if (new Set(chars).size !== chars.length) return '캐릭터가 중복되었습니다.';
    return null;
  }
  startGame(mgTest = null) {
    this.phase = 'GAME';
    const settings = mgTest ? { ...this.settings, minigames: [mgTest], drink: false, mgTest } : { ...this.settings, minigames: [...this.settings.minigames] };
    this.game = new Game(this, settings);
    this.broadcastRoom();
    const g = this.game;
    g.run().catch((e) => {
      if (e?.message === 'aborted') return;
      console.error('game error', e);
      if (this.game === g) {
        this.broadcast({ t: 'error', msg: '게임 진행 중 서버 오류가 발생해 대기실로 돌아갑니다.' });
        this.toLobby(true);
      }
    });
  }
  toLobby(keepReady = false) {
    this.game?.abort();
    this.game = null;
    this.phase = 'LOBBY';
    this.players = this.players.filter((p) => p.isBot || p.connected);
    for (const p of this.players) p.ready = p.isBot || keepReady;
    this.broadcastRoom();
  }
}
