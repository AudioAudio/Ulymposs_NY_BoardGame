// 주루마블 서버 — 정적 파일 + WebSocket 게임 서버 (외부 의존성 없음)
//   실행: node server/server.js   (PORT 환경변수로 포트 변경, 기본 3000)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { attachWebSocket } from './ws.js';
import { RoomManager } from './room.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 3000);
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
  '.woff2': 'font/woff2', '.webp': 'image/webp', '.ktx2': 'image/ktx2', '.txt': 'text/plain; charset=utf-8',
};
const STATIC = [['/shared/', path.join(ROOT, 'shared')], ['/', path.join(ROOT, 'client')]];

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.rooms.size }));
    return;
  }
  let p = decodeURIComponent(url.pathname);
  if (p === '/') p = '/index.html';
  for (const [prefix, dir] of STATIC) {
    if (!p.startsWith(prefix)) continue;
    const file = path.join(dir, p.slice(prefix.length));
    if (!file.startsWith(dir)) break;
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); res.end('Not found'); return; }
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
      res.end(buf);
    });
    return;
  }
  res.writeHead(404); res.end('Not found');
});

const rooms = new RoomManager();
attachWebSocket(server, '/ws', (conn) => rooms.onConnection(conn));

server.listen(PORT, () => {
  console.log(`\n  🏮 주루마블 서버 실행 중:  http://localhost:${PORT}`);
  console.log('  같은 네트워크/인터넷의 친구는 http://<이 PC의 IP 또는 도메인>:' + PORT + ' 로 접속\n');
});

export { server, rooms };
