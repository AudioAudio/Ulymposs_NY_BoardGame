// 오프라인 준비 테스트: 게임이 인터넷(CDN·외부 글꼴·외부 스크립트) 없이 도는지 확인합니다.
//   1) client/·shared/ 안에서 외부 주소(http/https)를 불러오는 코드가 없는지 검사
//   2) Node 서버를 띄워 화면에 필요한 파일(html·css·js·글꼴·캐릭터 모델·텍스처)이 모두 내 PC 에서 나오는지 확인
//   실행: npm run test:offline
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0;
const bad = (m) => { fail++; console.log('  ❌ ' + m); };
const ok = (m) => console.log('  ✅ ' + m);

// ---- 1) 외부 주소 불러오기 검사 ----
console.log('\n[1] 외부 주소 사용 검사 (client/, shared/)');
const LOAD_PATTERNS = [
  /\b(?:src|href)\s*=\s*["']\s*(?:https?:)?\/\/[^"']+/gi,       // <script src>, <link href>, <img src>
  /url\(\s*["']?\s*(?:https?:)?\/\/[^)"']+/gi,                  // CSS url(...)
  /@import\s+(?:url\()?\s*["']\s*(?:https?:)?\/\/[^"']+/gi,     // CSS @import
  /\b(?:fetch|import|importScripts|new\s+(?:WebSocket|EventSource|Worker|URL))\s*\(\s*[`"']\s*(?:https?:)?\/\/[^`"']+/gi,
  /\bfrom\s+["']\s*(?:https?:)?\/\/[^"']+/gi,                   // import ... from 'https://'
];
const scan = (dir) => {
  const hits = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const f = path.join(d, e.name);
      if (e.isDirectory()) { walk(f); continue; }
      if (!/\.(html|js|mjs|css|json)$/.test(e.name)) continue;
      const src = fs.readFileSync(f, 'utf8');
      for (const re of LOAD_PATTERNS) for (const m of src.matchAll(re)) {
        if (/xmlns|w3\.org\/2000\/svg/.test(m[0])) continue; // SVG 이름공간은 주소를 불러오지 않음
        hits.push(`${path.relative(ROOT, f)}: ${m[0].slice(0, 90)}`);
      }
    }
  };
  walk(dir);
  return hits;
};
const hits = [...scan(path.join(ROOT, 'client')), ...scan(path.join(ROOT, 'shared'))];
if (hits.length) hits.forEach((h) => bad('외부 주소를 불러옴 → ' + h));
else ok('외부 CDN·글꼴·스크립트 주소 없음');

// ---- 2) 필요한 파일이 모두 로컬에서 나오는지 ----
console.log('\n[2] 화면에 필요한 파일이 로컬 서버에서 모두 나오는지');
const PORT = 3900 + Math.floor(Math.random() * 90);
const srv = spawn(process.execPath, [path.join(ROOT, 'server/server.js')], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
const base = `http://127.0.0.1:${PORT}`;
for (let i = 0; i < 50; i++) { await new Promise((r) => setTimeout(r, 100)); try { if ((await fetch(base + '/health')).ok) break; } catch {} }

const need = new Set(['/', '/style.css', '/js/main.js', '/shared/board-data.json', '/shared/defs.js', '/shared/config.js']);
const html = await (await fetch(base + '/')).text();
for (const m of html.matchAll(/(?:src|href)="([^"#:]+)"/g)) need.add('/' + m[1].replace(/^\.?\//, ''));
const css = fs.readFileSync(path.join(ROOT, 'client/style.css'), 'utf8');
for (const m of css.matchAll(/url\('([^'):]+)'\)/g)) need.add('/' + m[1]);
// JS 모듈 import 를 따라가며 모두 확인
const jsQueue = ['/js/main.js'];
const seen = new Set();
while (jsQueue.length) {
  const u = jsQueue.shift();
  if (seen.has(u)) continue;
  seen.add(u); need.add(u);
  const r = await fetch(base + u);
  if (!r.ok) continue;
  const src = await r.text();
  for (const m of src.matchAll(/(?:^|\n)\s*(?:import|export)\s[^'";]*?from\s+'([^']+)'/g)) {
    const spec = m[1];
    const abs = spec.startsWith('/') ? spec : path.posix.normalize(path.posix.join(path.posix.dirname(u), spec));
    if (abs.endsWith('.js')) jsQueue.push(abs); else need.add(abs);
  }
}
// 캐릭터 외부 모델 + 텍스처 + 일러스트 초상화
const { CHARACTERS } = await import(new URL('../shared/defs.js', import.meta.url));
for (const def of Object.values(CHARACTERS)) {
  if (def.portraitUrl) need.add('/' + def.portraitUrl.replace(/^\.?\//, ''));
  if (!def.modelUrl) continue;
  const u = '/' + def.modelUrl.replace(/^\.?\//, '');
  need.add(u);
  try {
    const d = await (await fetch(base + u)).json();
    for (const p of d.format === 'juru-mesh-2' ? d.parts : [d]) if (p.texture) need.add(path.posix.join(path.posix.dirname(u), p.texture));
  } catch {}
}
let served = 0;
for (const u of need) {
  const r = await fetch(base + u).catch(() => null);
  if (r?.ok) served++; else bad(`로컬에서 못 찾음: ${u} (${r?.status ?? '연결 실패'})`);
}
ok(`${served}/${need.size}개 파일이 로컬 서버에서 나옴 (글꼴 ${[...need].filter((u) => u.endsWith('.woff2')).length}개 포함)`);
if (![...need].some((u) => u.endsWith('.woff2'))) bad('글꼴 파일(woff2)이 연결되어 있지 않음 — 오프라인에서 글꼴이 바뀝니다');
srv.kill();

console.log(fail ? `\n❌ 오프라인 준비 테스트 실패 (${fail})` : '\n✅ 오프라인 준비 테스트 통과 — 인터넷 없이 실행 가능');
process.exit(fail ? 1 : 0);
