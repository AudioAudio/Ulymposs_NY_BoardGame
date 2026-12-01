// 오프라인 내부 테스트용 실행기 — 인터넷 없이 내 PC 에서 게임 전체(서버 + 클라이언트)를 띄웁니다.
//   npm run offline              Cloudflare 최종 서버와 같은 구조(Worker + Durable Object)를 내 PC 에서 실행 → http://localhost:8787
//   npm run offline -- --open    실행 후 브라우저 창도 열기 (start-offline.bat / start-offline.sh 가 이렇게 실행)
//   npm run offline -- --node    wrangler 대신 Node 임시 서버로 실행 → http://localhost:3000 (npm install 없이도 됨)
//   npm run offline -- --lan     같은 공유기의 다른 PC·폰에서도 접속 (내 PC IP 로 열기)
//   npm run offline -- --fast    연출 시간 30% (빠른 확인용)
// 준비: 인터넷이 될 때 한 번만 `npm install` (wrangler 설치). 그 뒤로는 인터넷이 없어도 됩니다.
// 실제 배포(Cloudflare)에는 아무것도 올리지 않습니다. 원격 바인딩·로그인·통계 전송을 모두 끕니다.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const useNode = has('--node');
const lan = has('--lan');
const PORT = String(process.env.PORT || (useNode ? 3000 : 8787));
const IP = lan ? '0.0.0.0' : '127.0.0.1';

const [maj, min] = process.versions.node.split('.').map(Number);
if (maj < 20 || (maj === 20 && min < 10)) { console.error(`Node.js 20.10 이상이 필요합니다 (지금 ${process.versions.node}). https://nodejs.org`); process.exit(1); }

const wranglerBin = path.join(ROOT, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
if (!useNode && !fs.existsSync(wranglerBin)) {
  console.error('wrangler 가 설치되어 있지 않습니다. 인터넷이 될 때 apps/juru-marble 에서 `npm install` 을 한 번 실행하세요.');
  console.error('(급하면 `npm run offline -- --node` 로 Node 임시 서버를 쓸 수 있습니다.)');
  process.exit(1);
}

// 인터넷을 쓰지 않도록: 통계 전송·업데이트 확인 끄기, 프록시 무시
const env = { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true', NO_UPDATE_NOTIFIER: '1', CI: process.env.CI || '' };
for (const k of ['HTTP_PROXY', 'HTTPS_PROXY', 'http_proxy', 'https_proxy']) delete env[k];

let child;
if (useNode) {
  child = spawn(process.execPath, [path.join(ROOT, 'server', 'server.js')], { cwd: ROOT, env: { ...env, PORT }, stdio: 'inherit' });
} else {
  const wArgs = [wranglerBin, 'dev', '--local', '--ip', IP, '--port', PORT, '--show-interactive-dev-session=false'];
  const fast = process.env.JURU_FAST || (has('--fast') ? '0.3' : '');
  if (fast) wArgs.push('--var', `JURU_FAST:${fast}`);
  child = spawn(process.execPath, wArgs, { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  // wrangler 로그는 그대로 보여 주되, 요청 로그는 줄여서
  const pipe = (s, out) => s.on('data', (d) => { for (const line of String(d).split('\n')) if (line.trim() && !/^\[wrangler:info\] (GET|POST) |\/cdn-cgi\//.test(line)) out.write(line + '\n'); });
  pipe(child.stdout, process.stdout); pipe(child.stderr, process.stderr);
}
child.on('exit', (code) => process.exit(code ?? 0));
const stop = () => { try { child.kill(); } catch {} };
process.on('SIGINT', stop); process.on('SIGTERM', stop);

// 뜰 때까지 기다린 뒤 주소 안내
const url = `http://localhost:${PORT}`;
for (let i = 0; i < 90; i++) {
  await new Promise((r) => setTimeout(r, 1000));
  try { if ((await fetch(`http://127.0.0.1:${PORT}/health`)).ok) break; } catch {}
}
const lanIps = Object.values(os.networkInterfaces()).flat().filter((x) => x && x.family === 'IPv4' && !x.internal).map((x) => x.address);
console.log(`
==============================================
 🏮 주루마블 오프라인 테스트 서버 (${useNode ? 'Node 임시 서버' : 'Cloudflare 로컬 = Worker + Durable Object'})
   내 PC:  ${url}
${lan ? lanIps.map((ip) => `   같은 공유기: http://${ip}:${PORT}`).join('\n') + '\n' : ''}   여러 명: 창을 여러 개(일반 + 시크릿 창) 열어 한 창은 방 만들기, 나머지는 방 코드로 참가
   혼자: 방 만들기 → 대기실에서 🤖 봇 추가 → 시작
   종료: 이 창에서 Ctrl+C
==============================================`);

if (has('--open')) {
  const cmd = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]]
    : process.platform === 'darwin' ? ['open', [url]]
      : ['xdg-open', [url]];
  try { spawn(cmd[0], cmd[1], { stdio: 'ignore', detached: true }).unref(); } catch {}
}
