/**
 * 방 하나 = Durable Object 하나.
 * 모든 게임 상태 변경은 여기서만 일어나고(서버 권위), 결과를 접속한 모든 클라이언트에 방송한다.
 *
 * WebSocket Hibernation API 를 사용한다: 메시지가 없을 때 DO 가 메모리에서 내려가도
 * 연결은 유지되며, 깨어날 때 storage 에서 상태를 다시 읽는다.
 */
import { DurableObject } from 'cloudflare:workers';
import {
  PROTOCOL_VERSION,
  addPlayer,
  createGame,
  rollDice,
  isCurrentPlayerAway,
  setConnected,
  skipDisconnectedTurn,
  startGame,
  type ClientMessage,
  type ErrorCode,
  type GameEvent,
  type PublicGameState,
  type RuleResult,
  type ServerMessage,
} from '@ulymposs/shared';
import type { Env } from './index';
import { rollDie } from './dice';

/** 차례인 사람이 끊겼을 때 기다려주는 시간 (새로고침/일시적 끊김 대비) */
const AWAY_TURN_GRACE_MS = 15_000;

interface SocketAttachment {
  playerId: string | null;
}

interface Persisted {
  state: PublicGameState;
  /** playerId → 재접속 토큰 (클라이언트에게는 본인 것만 전달) */
  tokens: Record<string, string>;
}

export class GameRoom extends DurableObject<Env> {
  private data: Persisted | null = null;

  private async load(roomCode: string): Promise<Persisted> {
    if (this.data) return this.data;
    const stored = await this.ctx.storage.get<Persisted>('room');
    if (stored) {
      this.data = stored;
    } else {
      this.data = { state: createGame(roomCode), tokens: {} };
      await this.save();
    }
    return this.data;
  }

  private async save(): Promise<void> {
    if (this.data) await this.ctx.storage.put('room', this.data);
  }

  async fetch(request: Request): Promise<Response> {
    const roomCode = new URL(request.url).pathname.slice(1);
    await this.load(roomCode);
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ playerId: null } satisfies SocketAttachment);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    const data = await this.load('');
    let msg: ClientMessage;
    try {
      msg = JSON.parse(typeof raw === 'string' ? raw : new TextDecoder().decode(raw));
    } catch {
      return this.sendError(ws, 'bad_message', 'JSON 이 아닙니다');
    }
    const att = ws.deserializeAttachment() as SocketAttachment;

    switch (msg.type) {
      case 'ping':
        return this.send(ws, { type: 'pong', t: msg.t });

      case 'join': {
        if (msg.protocol !== PROTOCOL_VERSION) {
          return this.sendError(ws, 'protocol_mismatch', '클라이언트를 새로고침 해주세요');
        }
        if (att.playerId) return; // 이미 참가함

        // 재접속: 토큰이 맞으면 같은 자리로 복귀
        const resumeId = msg.resumeToken
          ? Object.keys(data.tokens).find((id) => data.tokens[id] === msg.resumeToken)
          : undefined;
        if (resumeId && data.state.players.some((p) => p.id === resumeId)) {
          // 같은 플레이어의 이전 소켓이 남아 있으면 정리
          for (const other of this.ctx.getWebSockets()) {
            if (other !== ws && (other.deserializeAttachment() as SocketAttachment).playerId === resumeId) {
              other.serializeAttachment({ playerId: null } satisfies SocketAttachment);
              other.close(4000, 'replaced');
            }
          }
          ws.serializeAttachment({ playerId: resumeId } satisfies SocketAttachment);
          this.send(ws, { type: 'welcome', playerId: resumeId, resumeToken: msg.resumeToken!, state: data.state });
          await this.apply(setConnected(data.state, resumeId, true), ws);
          return;
        }

        const playerId = crypto.randomUUID();
        const result = addPlayer(data.state, playerId, msg.name);
        if (!result.ok) return this.sendError(ws, result.error, '참가할 수 없습니다');
        const token = crypto.randomUUID();
        data.tokens[playerId] = token;
        ws.serializeAttachment({ playerId } satisfies SocketAttachment);
        this.send(ws, { type: 'welcome', playerId, resumeToken: token, state: result.state });
        await this.apply(result, ws);
        return;
      }

      case 'start':
        if (!att.playerId) return this.sendError(ws, 'not_joined', '먼저 참가하세요');
        return this.apply(startGame(data.state, att.playerId), ws);

      case 'roll':
        if (!att.playerId) return this.sendError(ws, 'not_joined', '먼저 참가하세요');
        // 주사위 값은 반드시 서버에서 만든다. 클라이언트가 보낸 값은 받지 않는다.
        return this.apply(rollDice(data.state, att.playerId, rollDie()), ws);

      default:
        return this.sendError(ws, 'bad_message', '알 수 없는 메시지');
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    await this.handleDisconnect(ws);
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.handleDisconnect(ws);
  }

  private async handleDisconnect(ws: WebSocket): Promise<void> {
    const att = ws.deserializeAttachment() as SocketAttachment | null;
    if (!att?.playerId) return;
    const data = await this.load('');
    ws.serializeAttachment({ playerId: null } satisfies SocketAttachment);
    const result = setConnected(data.state, att.playerId, false);
    if (result.ok && data.state.phase === 'lobby') delete data.tokens[att.playerId];
    await this.apply(result, null);
  }

  /** 규칙 결과를 저장하고 방송. 실패면 요청한 소켓에만 에러. */
  private async apply(result: RuleResult, origin: WebSocket | null): Promise<void> {
    if (!result.ok) {
      if (origin) this.sendError(origin, result.error, result.error);
      return;
    }
    const data = this.data!;
    data.state = result.state;
    await this.save();
    this.onEvents(result.events);
    this.broadcast({ type: 'events', events: result.events, state: result.state });
    if (isCurrentPlayerAway(result.state) && (await this.ctx.storage.getAlarm()) === null) {
      await this.ctx.storage.setAlarm(Date.now() + AWAY_TURN_GRACE_MS);
    }
  }

  /** 유예 시간이 지났는데도 차례인 사람이 없으면 넘긴다. */
  async alarm(): Promise<void> {
    const data = await this.load('');
    const result = skipDisconnectedTurn(data.state);
    if (result.ok && result.events.length > 0) await this.apply(result, null);
  }

  /**
   * 이벤트 훅. 다음 마일스톤 연결 지점:
   *  - roundCompleted → 미니게임 시작 (phase = 'minigame')
   *  - 외부(SOOP 후원) 이벤트 → 별도 엔드포인트에서 규칙 함수 호출 후 apply()
   */
  private onEvents(_events: GameEvent[]): void {}

  private broadcast(msg: ServerMessage): void {
    const text = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(text);
      } catch {
        /* 닫히는 중인 소켓 무시 */
      }
    }
  }

  private send(ws: WebSocket, msg: ServerMessage): void {
    ws.send(JSON.stringify(msg));
  }

  private sendError(ws: WebSocket, code: ErrorCode, message: string): void {
    this.send(ws, { type: 'error', code, message });
  }
}
