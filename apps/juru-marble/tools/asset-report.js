// 에셋 리포트: 지금 게임에 들어간 3D 모델(도형 조립 + 외부 모델)의 폴리곤(삼각형) 수·드로우콜·텍스처를
// 항목별로 세고, docs/art/ASSET_BUDGET.md 의 예산과 비교합니다. 브라우저·GPU 없이 Node 로 실행합니다.
//   실행: npm run asset-report            (표 출력)
//        npm run asset-report -- --json  (JSON 출력)
// 아트 에셋을 교체한 뒤 이 리포트로 예산을 넘지 않았는지 확인하세요. (예산 표는 아래 BUDGET, 설명은 문서)
import fs from 'node:fs';
import path from 'node:path';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// 브라우저 경로 '/shared/...' 를 실제 폴더로 연결
register('data:text/javascript,' + encodeURIComponent(`
const SHARED = ${JSON.stringify(pathToFileURL(path.join(ROOT, 'shared')).href)};
export async function resolve(spec, ctx, next) {
  if (spec.startsWith('/shared/')) return next(SHARED + spec.slice(7), ctx);
  return next(spec, ctx);
}`));

// 최소 DOM 흉내 (텍스처용 캔버스만 필요)
const ctx2d = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({})), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => ctx2d }) };

const { Engine, Node, StaticBatch } = await import(pathToFileURL(path.join(ROOT, 'client/js/engine.js')).href);
const { World, TERRAIN } = await import(pathToFileURL(path.join(ROOT, 'client/js/world.js')).href);
const { buildCreature, NPCS } = await import(pathToFileURL(path.join(ROOT, 'client/js/characters.js')).href);
const { CHARACTERS } = await import(pathToFileURL(path.join(ROOT, 'shared/defs.js')).href);
const { CONFIG } = await import(pathToFileURL(path.join(ROOT, 'shared/config.js')).href).catch(() => ({}));
const board = JSON.parse(fs.readFileSync(path.join(ROOT, 'shared/board-data.json'), 'utf8'));

// ---- 예산 (docs/art/ASSET_BUDGET.md 와 같은 값) ----
export const BUDGET = {
  character: { tris: 8000, verts: 6000, tex: 1024, texPx: 1024 * 1024, parts: 1, partsMax: 4, fileKB: 1024, bones: 32 },
  npc: { tris: 4000, tex: 512 },
  sceneTris: 300000,      // 보드 화면 한 장면 전체 (캐릭터 6 + NPC + 월드 + 이펙트)
  worldTris: 200000,      // 보드 월드(정적) 전체
  drawCalls: 150,
};

// ---- 가짜 엔진 (GPU 대신 개수만 셈) ----
const E = Object.create(Engine.prototype);
E.geoCache = new Map();
E.root = new Node();
E.env = {};
E.upload = (geo) => ({ count: geo.idx.length, verts: geo.pos.length / 3 });
E.texFromCanvas = (c) => ({ w: c.width, h: c.height });

// ---- 월드: 어느 항목이 몇 삼각형을 만드는지 기록 ----
const worldSrc = fs.readFileSync(path.join(ROOT, 'client/js/world.js'), 'utf8').split('\n');
const sectionOf = (line) => { // 그 줄 위쪽의 가장 가까운 '// ' 주석을 구역 이름으로
  for (let i = line - 1; i >= 0; i--) {
    const m = worldSrc[i].match(/^\s*\/\/\s*(.+)$/);
    if (m) return m[1].trim();
    if (/^\s{2}\w+\(.*\)\s*\{\s*$/.test(worldSrc[i])) break; // 메서드 시작을 넘어가지 않음
  }
  return `world.js:${line}`;
};
const stack = [];
const stats = new Map(); // label → {tris, verts, parts}
const bump = (label, tris, verts) => {
  const s = stats.get(label) || { tris: 0, verts: 0, parts: 0 };
  s.tris += tris; s.verts += verts; s.parts++; stats.set(label, s);
};
const calls = new Map();
const wrap = (name, label = () => name) => {
  const orig = World.prototype[name];
  World.prototype[name] = function (...a) {
    const l = label(a);
    if (!stack.length) calls.set(l, (calls.get(l) || 0) + 1);
    stack.push(l);
    try { return orig.apply(this, a); } finally { stack.pop(); }
  };
};
const LABELS = { hanok: '한옥 (지붕·기둥·창호, 처마 초롱 포함)', onggi: '장독대 (받침 + 독)', lantern: '초롱 (길가·광장)', flag: '체크포인트 깃발', signpost: '갈림길 표지판', startGate: '출발 문 (기둥·현판·초롱)' };
for (const k of Object.keys(LABELS)) wrap(k, () => LABELS[k]);
wrap('tree', (a) => ({ pine: '나무: 소나무', blossom: '나무: 꽃나무(벚/매화)', round: '나무: 둥근 활엽수' })[a[3]] || '나무');
const origAdd = StaticBatch.prototype.add;
StaticBatch.prototype.add = function (geo, m, c, sway) {
  let label = stack[0];
  if (!label) {
    const fr = new Error().stack.split('\n').find((l) => l.includes('world.js'));
    const line = Number(fr?.match(/world\.js:(\d+)/)?.[1] || 0);
    label = sectionOf(line);
  }
  bump(label, geo.idx.length / 3, geo.pos.length / 3);
  return origAdd.call(this, geo, m, c, sway);
};
const world = new World(E, board);

// 동적 오브젝트(NPC·배·물고기·반딧불) 세기
const countNode = (n, onlyVisible = false) => {
  let tris = 0, draws = 0;
  const walk = (x) => { if (onlyVisible && !x.visible) return; if (x.mesh) { tris += x.mesh.gpu.count / 3; draws++; } x.children.forEach(walk); };
  walk(n);
  return { tris, draws };
};

// ---- 결과 모으기 ----
let rows = [...stats].map(([label, s]) => ({ label, tris: Math.round(s.tris), verts: s.verts, instances: calls.get(label) || null, parts: s.parts }));
// 지형 메시가 연결되어 있으면 게임에서는 기본 도형 지면·언덕 대신 그것을 그림 → 리포트도 지형 메시 값으로 바꿔 셈
let terrainInfo = null;
if (TERRAIN?.modelUrl) {
  const file = path.join(ROOT, 'client', TERRAIN.modelUrl);
  if (fs.existsSync(file)) {
    const d = JSON.parse(fs.readFileSync(file, 'utf8'));
    const parts = d.format === 'juru-mesh-2' ? d.parts : [d];
    const tris = parts.reduce((a, p) => a + p.idx.length / 3, 0), verts = parts.reduce((a, p) => a + p.pos.length / 3, 0);
    const texs = [...new Set(parts.map((p) => p.texture).filter(Boolean))].map((t) => ({ file: t, ...imageSize(path.join(path.dirname(file), t)), kb: Math.round(fs.statSync(path.join(path.dirname(file), t)).size / 1024) }));
    terrainInfo = { file: TERRAIN.modelUrl, tris, verts, parts: parts.length, textures: texs, fileKB: Math.round(fs.statSync(file).size / 1024) };
    rows = rows.filter((r) => !['지면 (기본 도형)', '산신당 언덕'].includes(r.label));
    rows.push({ label: `지형 메시 (지면 + 산신당 언덕, ${path.basename(file)})`, tris, verts, instances: 1, parts: parts.length });
  }
}
rows.sort((a, b) => b.tris - a.tris);
const worldTris = rows.reduce((a, r) => a + r.tris, 0);
const staticDraws = world.statics.length;

const npcRows = Object.entries(NPCS).map(([k, spec]) => { const { root } = buildCreature(E, spec); const c = countNode(root); return { id: k, name: spec.name, ...c }; });
const dyn = { boat: countNode(world.boat.node), fish: world.fish.length ? countNode(world.fish[0].n).tris * world.fish.length : 0, fireflies: world.fireflies.length ? countNode(world.fireflies[0].n).tris * world.fireflies.length : 0 };

// 이미지 크기 읽기 (PNG / JPEG)
function imageSize(file) {
  const b = fs.readFileSync(file);
  if (b[0] === 0x89 && b.toString('ascii', 1, 4) === 'PNG') return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (b[0] === 0xff && b[1] === 0xd8) {
    let o = 2;
    while (o < b.length) {
      if (b[o] !== 0xff) { o++; continue; }
      const mk = b[o + 1], len = b.readUInt16BE(o + 2);
      if (mk >= 0xc0 && mk <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mk)) return { w: b.readUInt16BE(o + 7), h: b.readUInt16BE(o + 5) };
      o += 2 + len;
    }
  }
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return { w: null, h: null, note: 'webp' };
  return null;
}
const charRows = Object.entries(CHARACTERS).map(([id, def]) => {
  if (!def.modelUrl) {
    const { root } = buildCreature(E, { ears: id, fur: '#fff', inner: '#fff', muzzle: '#fff', hanbok: '#fff', skirt: '#fff' });
    return { id, name: def.name, kind: '도형 조립(임시)', ...countNode(root), tex: null, fileKB: 0 };
  }
  const file = path.join(ROOT, 'client', def.modelUrl);
  const d = JSON.parse(fs.readFileSync(file, 'utf8'));
  const parts = d.format === 'juru-mesh-2' ? d.parts : [d]; // juru-mesh-1 = 파트 1개
  let tris = 0, verts = 0, bytes = fs.statSync(file).size, texPx = 0;
  const texs = [];
  for (const p of parts) {
    tris += p.idx.length / 3; verts += p.pos.length / 3;
    if (!p.texture) continue;
    const tf = path.join(path.dirname(file), p.texture);
    const sz = imageSize(tf);
    bytes += fs.statSync(tf).size;
    if (sz?.w) { texs.push(`${sz.w}`); texPx += sz.w * sz.h; }
  }
  // 텍스처 영상 메모리: RGBA 4바이트 × 밉맵 4/3
  const vramMB = texPx * 4 * 4 / 3 / 1048576;
  return { id, name: def.name, kind: `외부 모델 (${path.basename(file)}, 파트 ${parts.length})`, tris, verts, draws: parts.length, texCount: texs.length, texSizes: texs, texPx, vramMB, fileKB: Math.round(bytes / 1024) };
});

// 장면 합계 (보드 화면, 캐릭터 6명 기준 — 외부 모델 예산 상한으로 계산)
const maxPlayers = 6;
const npcTris = npcRows.reduce((a, r) => a + r.tris, 0);
const scene = {
  world: worldTris, npc: npcTris, dynamic: dyn.boat.tris + dyn.fish + dyn.fireflies,
  charsNow: charRows.reduce((a, r) => Math.max(a, r.tris), 0) * maxPlayers,
  charsBudget: BUDGET.character.tris * maxPlayers,
};

// 에셋 폴더 용량
const dirSize = (d) => !fs.existsSync(d) ? 0 : fs.readdirSync(d, { withFileTypes: true }).reduce((a, e) => a + (e.isDirectory() ? dirSize(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0);
const assetsMB = dirSize(path.join(ROOT, 'client/assets')) / 1048576;

const out = { worldTris, staticDraws, rows, terrain: terrainInfo, npcRows, dyn, charRows, scene, assetsMB, budget: BUDGET, maxPlayersConfig: CONFIG?.maxPlayers };
if (process.argv.includes('--json')) { console.log(JSON.stringify(out, null, 2)); process.exit(0); }

const f = (n) => Math.round(n).toLocaleString('en-US');
const warn = (v, max) => (v > max ? ' ⚠️ 예산 초과' : '');
console.log('\n=== 보드 월드 (정적, 병합 배치) — 항목별 삼각형 ===');
console.log('| 항목 | 개수 | 삼각형 합계 | 1개당 |');
console.log('|---|---:|---:|---:|');
for (const r of rows) console.log(`| ${r.label} | ${r.instances ?? '-'} | ${f(r.tris)} | ${r.instances ? f(r.tris / r.instances) : '-'} |`);
console.log(`| **월드 합계** | | **${f(worldTris)}** | |  (정적 드로우콜 ${staticDraws}, 예산 ${f(BUDGET.worldTris)}${warn(worldTris, BUDGET.worldTris)})`);
if (terrainInfo) console.log(`지형 메시: ${terrainInfo.file} — 삼각형 ${f(terrainInfo.tris)} (예산 9,000${warn(terrainInfo.tris, 9000)}), 파트 ${terrainInfo.parts}, 텍스처 ${terrainInfo.textures.map((t) => `${t.file} ${t.w}×${t.h} ${t.kb}KB`).join(', ')}, 파일 ${terrainInfo.fileKB}KB`);
console.log('\n=== 캐릭터 (플레이어) ===');
for (const r of charRows) {
  const ext = r.kind.startsWith('외부');
  const w = [];
  if (ext && r.tris > BUDGET.character.tris) w.push('삼각형 초과');
  if (ext && r.draws > BUDGET.character.partsMax) w.push(`파트(머티리얼) ${r.draws}개 — 권장 ${BUDGET.character.parts}, 상한 ${BUDGET.character.partsMax}`);
  if (ext && r.texPx > BUDGET.character.texPx) w.push(`텍스처 합계 ${(r.texPx / 1048576).toFixed(1)}×(1024²) — 상한 1장 분량`);
  if (ext && r.fileKB > BUDGET.character.fileKB) w.push('파일 1MB 초과');
  console.log(`- ${r.id} ${r.name}: ${r.kind}, 삼각형 ${f(r.tris)}, 드로우콜 ${r.draws}`
    + (ext ? `, 텍스처 ${r.texCount}장 (${r.texSizes.join('·')}px, 영상 메모리 ${r.vramMB.toFixed(1)}MB), 파일 ${r.fileKB}KB` : ' (교체 예정)')
    + (w.length ? `  ⚠️ ${w.join(' / ')}` : ''));
}
console.log('\n=== NPC ===');
for (const r of npcRows) console.log(`- ${r.id} ${r.name}: 삼각형 ${f(r.tris)}, 드로우콜 ${r.draws}`);
console.log(`\n=== 움직이는 소품 === 나룻배 ${f(dyn.boat.tris)} · 물고기 6마리 ${f(dyn.fish)} · 반딧불 40개 ${f(dyn.fireflies)}`);
console.log(`\n=== 장면 합계 (캐릭터 ${maxPlayers}명) ===`);
console.log(`지금: 월드 ${f(scene.world)} + NPC ${f(scene.npc)} + 소품 ${f(scene.dynamic)} + 캐릭터 ${f(scene.charsNow)} = ${f(scene.world + scene.npc + scene.dynamic + scene.charsNow)}`);
console.log(`예산 상한: ${f(BUDGET.sceneTris)} (캐릭터 몫 ${f(scene.charsBudget)})`);
console.log(`client/assets 용량: ${assetsMB.toFixed(2)} MB\n`);
