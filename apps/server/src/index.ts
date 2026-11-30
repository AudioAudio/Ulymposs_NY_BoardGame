/**
 * Worker 진입점.
 *   POST /api/rooms              → 새 방 코드 발급
 *   GET  /api/rooms/:code/ws     → 해당 방(Durable Object)에 WebSocket 연결
 *   GET  /api/health
 * 그 외 경로는 정적 에셋(클라이언트 빌드)으로 넘긴다.
 */
export { GameRoom } from './GameRoom';

export interface Env {
  GAME_ROOM: DurableObjectNamespace;
  ASSETS?: Fetcher;
}

const ROOM_CODE_RE = /^[A-Z0-9]{4,8}$/;
// 헷갈리는 글자(0/O, 1/I/L) 제외
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function newRoomCode(len = 5): string {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const parts = url.pathname.split('/').filter(Boolean);

    if (parts[0] === 'api') {
      if (parts[1] === 'health') return json({ ok: true });

      if (parts[1] === 'rooms' && parts.length === 2 && request.method === 'POST') {
        return json({ code: newRoomCode() });
      }

      if (parts[1] === 'rooms' && parts[3] === 'ws' && parts.length === 4) {
        const code = parts[2]!.toUpperCase();
        if (!ROOM_CODE_RE.test(code)) return json({ error: 'bad_room_code' }, 400);
        if (request.headers.get('Upgrade') !== 'websocket') return json({ error: 'expected_websocket' }, 426);
        const stub = env.GAME_ROOM.get(env.GAME_ROOM.idFromName(code));
        const fwd = new Request(`https://room/${code}`, request);
        return stub.fetch(fwd);
      }

      return json({ error: 'not_found' }, 404);
    }

    if (env.ASSETS) return env.ASSETS.fetch(request);
    return new Response('Not found', { status: 404 });
  },
} satisfies ExportedHandler<Env>;
