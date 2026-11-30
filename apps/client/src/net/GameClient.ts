/**
 * 서버 WebSocket 연결. 끊기면 자동 재접속하고, resumeToken 으로 같은 자리에 복귀한다.
 */
import { PROTOCOL_VERSION, type ClientMessage, type ServerMessage } from '@ulymposs/shared';

type Listener = (msg: ServerMessage) => void;

const TOKEN_KEY = (room: string) => `ulymposs.resume.${room}`;

export class GameClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();
  private retry = 0;
  private closedByUser = false;
  onConnectionChange: (connected: boolean) => void = () => {};

  constructor(
    readonly roomCode: string,
    private name: string,
  ) {}

  on(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  connect(): void {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${proto}://${location.host}/api/rooms/${this.roomCode}/ws`);
    this.ws = ws;
    ws.onopen = () => {
      this.retry = 0;
      this.onConnectionChange(true);
      this.send({
        type: 'join',
        name: this.name,
        resumeToken: sessionStorage.getItem(TOKEN_KEY(this.roomCode)) ?? undefined,
        protocol: PROTOCOL_VERSION,
      });
    };
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data as string) as ServerMessage;
      if (msg.type === 'welcome') sessionStorage.setItem(TOKEN_KEY(this.roomCode), msg.resumeToken);
      for (const l of this.listeners) l(msg);
    };
    ws.onclose = (ev) => {
      if (this.ws !== ws) return;
      this.onConnectionChange(false);
      // 4000 = 같은 사람이 다른 탭에서 다시 접속해 이 연결이 대체됨 → 재접속하지 않음
      if (this.closedByUser || ev.code === 4000) return;
      const delay = Math.min(5000, 500 * 2 ** this.retry++);
      setTimeout(() => this.connect(), delay);
    };
  }

  send(msg: ClientMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  close(): void {
    this.closedByUser = true;
    this.ws?.close();
  }
}

export async function createRoom(): Promise<string> {
  const res = await fetch('/api/rooms', { method: 'POST' });
  if (!res.ok) throw new Error(`방 생성 실패 (${res.status})`);
  return ((await res.json()) as { code: string }).code;
}
