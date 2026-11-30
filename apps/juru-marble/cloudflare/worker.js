// 주루마블 Cloudflare Worker 진입점 (최종 서버)
//   GET /ws?room=new      → 새 방 코드를 만들고 그 방의 Durable Object 로 WebSocket 연결
//   GET /ws?room=ABCDE    → 해당 방의 Durable Object 로 WebSocket 연결 (참가·관전·재접속)
//   GET /health
//   /shared/*             → shared/ 정적 파일 (config.js, defs.js, board-data.json)
//   그 외                  → client/ 정적 파일 (index.html, js, css)
// 방 하나 = Durable Object 하나. 게임 로직은 server/room.js·game.js·minigames 를 Node 서버와 똑같이 사용합니다.
export { JuruRoom } from './room-do.js';

// 헷갈리는 글자(0/O, 1/I) 제외 — server/room.js 의 newCode 와 같은 글자 집합
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_RE = /^[A-Z0-9]{4,8}$/;

function newRoomCode(len = 5) {
  const b = new Uint8Array(len);
  for (;;) {
    crypto.getRandomValues(b);
    // 32글자라 256 % 32 == 0 → 편향 없음
    const code = Array.from(b, (x) => CODE_ALPHABET[x % CODE_ALPHABET.length]).join('');
    if (CODE_RE.test(code)) return code;
  }
}

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === '/health') return json({ ok: true, server: 'cloudflare' });

    if (path === '/ws') {
      if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') return json({ error: 'expected_websocket' }, 426);
      const want = (url.searchParams.get('room') || '').toUpperCase();
      const code = want === 'NEW' ? newRoomCode() : want;
      if (!CODE_RE.test(code)) return json({ error: 'bad_room_code' }, 400);
      const stub = env.JURU_ROOM.get(env.JURU_ROOM.idFromName(code));
      const headers = new Headers(request.headers);
      headers.set('X-Juru-Room', code);
      return stub.fetch(new Request(request.url, { headers }));
    }

    // 정적 파일: /shared/* 는 그대로, 나머지는 client/ 아래에서 찾음
    if (!env.ASSETS) return new Response('Not found', { status: 404 });
    let assetPath;
    if (path.startsWith('/shared/')) assetPath = path;
    else assetPath = '/client' + (path === '/' ? '/index.html' : path);
    const res = await env.ASSETS.fetch(new Request(new URL(assetPath, url), request));
    if (res.status === 404 && !path.startsWith('/shared/') && !/\.[a-z0-9]+$/i.test(path)) {
      // 확장자 없는 경로는 index.html 로 (예: /?room=... 이 아닌 /lobby 같은 주소)
      return env.ASSETS.fetch(new Request(new URL('/client/index.html', url), request));
    }
    return res;
  },
};
