// 단일 HTML 체험판 빌드: 서버 로직까지 브라우저에서 실행 (봇 대전, 설치/서버 불필요)
//   실행: npm run build:standalone  →  dist/juru-marble-standalone.html
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHIMS = {
  'node:crypto': `const randomInt = (a, b) => { if (b === undefined) { b = a; a = 0; } return a + Math.floor(Math.random() * (b - a)); };
    const randomBytes = (n) => ({ toString: () => Array.from({ length: n }, () => Math.floor(Math.random() * 256).toString(16).padStart(2, '0')).join('') });
    return { default: { randomInt, randomBytes }, randomInt, randomBytes };`,
  'node:fs': `const readFileSync = () => JSON.stringify(window.__JURU_BOARD__); return { default: { readFileSync }, readFileSync };`,
};
const ALIAS = { 'client/js/net.js': 'client/js/net-local.js' };
const mods = new Map();

function resolve(fromId, spec) {
  if (SHIMS[spec]) return spec;
  let id;
  if (spec.startsWith('/')) id = spec.slice(1);
  else id = path.posix.normalize(path.posix.join(path.posix.dirname(fromId), spec));
  return ALIAS[id] || id;
}

function transform(id) {
  if (mods.has(id) || SHIMS[id]) return;
  mods.set(id, null);
  let src = fs.readFileSync(path.join(ROOT, id), 'utf8');
  const exportsList = [];
  // JSON import (보드 데이터) → 페이지에 넣어 둔 값을 사용
  src = src.replace(/^import\s+(\w+)\s+from\s+'[^']*board-data\.json'\s+with\s*\{[^}]*\};?/gm, (_, name) => `const ${name} = window.__JURU_BOARD__;`);
  src = src.replace(/^import\s+(?:\*\s+as\s+(\w+)|(\w+)|\{([^}]*)\})\s+from\s+'([^']+)';?/gm, (_, star, def, named, spec) => {
    const dep = resolve(id, spec);
    transform(dep);
    if (star) return `const ${star} = __req(${JSON.stringify(dep)});`;
    if (def) return `const ${def} = __req(${JSON.stringify(dep)}).default;`;
    const parts = named.split(',').map((x) => x.trim()).filter(Boolean).map((x) => x.replace(/\s+as\s+/, ': '));
    return `const { ${parts.join(', ')} } = __req(${JSON.stringify(dep)});`;
  });
  src = src.replace(/^export\s+(class|function|async function|const|let)\s+([\w$]+)/gm, (_, kw, name) => { exportsList.push(name); return `${kw} ${name}`; });
  src = src.replace(/^export\s+\{([^}]*)\};?/gm, (_, names) => { names.split(',').map((x) => x.trim()).filter(Boolean).forEach((n) => exportsList.push(n)); return ''; });
  src = src.replace(/import\.meta\.url/g, "'http://local/server/x.js'");
  src = src.replace(/\)\.unref\(\);/g, ');');
  mods.set(id, `function(){\n${src}\nreturn { ${exportsList.join(', ')} };\n}`);
}

transform('client/js/main.js');
const board = fs.readFileSync(path.join(ROOT, 'shared/board-data.json'), 'utf8');
const css = fs.readFileSync(path.join(ROOT, 'client/style.css'), 'utf8');
let html = fs.readFileSync(path.join(ROOT, 'client/index.html'), 'utf8');
const bundle = `
window.__JURU_LOCAL__ = true;
window.__JURU_BOARD__ = ${board.replace(/\s+/g, ' ')};
var process = { env: {} };
(function(){
  const __defs = {
${Object.entries(SHIMS).map(([k, v]) => `    ${JSON.stringify(k)}: function(){ ${v} },`).join('\n')}
${[...mods].map(([k, v]) => `    ${JSON.stringify(k)}: ${v},`).join('\n')}
  };
  const __cache = {};
  function __req(id) { if (!(id in __cache)) { __cache[id] = __defs[id](); } return __cache[id]; }
  __req('client/js/main.js');
})();`.replace(/<\/script/gi, '<\\/script');
html = html.replace('<link rel="stylesheet" href="style.css" />', `<style>\n${css}\n</style>`);
html = html.replace('<script type="module" src="js/main.js"></script>', `<script>${bundle}</script>`);
html = html.replace('<title>주루마블 JURU MARBLE</title>', '<title>주루마블 JURU MARBLE (체험판)</title>');
fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
const out = path.join(ROOT, 'dist/juru-marble-standalone.html');
fs.writeFileSync(out, html);
console.log('생성:', out, (html.length / 1024).toFixed(0) + 'KB', '모듈', mods.size);
