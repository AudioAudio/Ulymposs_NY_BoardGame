// Cloudflare 서버 테스트: wrangler dev 로 Worker + Durable Object 를 로컬에서 띄우고
// 풀게임 테스트(sim.js)와 재접속 테스트(reconnect.js)를 그대로 실행합니다. (배포·로그인 불필요)
//   실행: npm run test:cf
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = process.env.CF_TEST_PORT || '8799';
const FAST = process.env.JURU_FAST || '0.04';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const wrangler = spawn('npx', ['wrangler', 'dev', '--port', PORT, '--ip', '127.0.0.1', '--var', `JURU_FAST:${FAST}`, '--show-interactive-dev-session=false'], {
  cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32', shell: process.platform === 'win32',
});
let log = '';
wrangler.stdout.on('data', (d) => { log += d; });
wrangler.stderr.on('data', (d) => { log += d; });
const stop = () => { try { process.platform === 'win32' ? wrangler.kill() : process.kill(-wrangler.pid); } catch {} };

let ok = false;
for (let i = 0; i < 90 && !ok; i++) {
  await sleep(1000);
  try { ok = (await fetch(`http://127.0.0.1:${PORT}/health`)).ok; } catch {}
}
if (!ok) { console.error('wrangler dev 가 뜨지 않았습니다:\n' + log); stop(); process.exit(1); }
console.log(`☁️  wrangler dev 실행됨 (포트 ${PORT}, JURU_FAST=${FAST})`);

const run = (file) => new Promise((res) => {
  const p = spawn(process.execPath, [path.join(ROOT, 'test', file)], {
    cwd: ROOT, stdio: 'inherit', env: { ...process.env, JURU_URL: `ws://127.0.0.1:${PORT}/ws` },
  });
  p.on('exit', (code) => res(code ?? 1));
});

let fail = 0;
for (const f of ['sim.js', 'reconnect.js']) {
  console.log(`\n===== [Cloudflare] ${f} =====`);
  if (await run(f)) fail++;
}
stop();
console.log(fail ? `\n❌ Cloudflare 테스트 실패 (${fail})` : '\n✅ Cloudflare 테스트 통과');
process.exit(fail ? 1 : 0);
