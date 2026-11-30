// 보드 맵 데이터 생성기 — 실행: npm run gen-board  →  shared/board-data.json 생성
// 생성된 JSON 을 직접 편집해도 됩니다. (칸 종류, 좌표, 연결, 통행 조건 등)
import fs from 'node:fs';

// 40칸 기본 순환 경로 칸 종류 (기획서 배치)
const MAIN_TYPES = [
  'start', 'coinGain', 'drink', 'golden', 'anju', 'item', 'coinLoss', 'target', 'drink', 'swap',
  'shop', 'coinGain', 'golden', 'drink', 'thief', 'rest', 'item', 'anju', 'coinLoss', 'extra',
  'island', 'coinGain', 'drink', 'golden', 'defense', 'target', 'anju', 'coinGain', 'item', 'drink',
  'jackpot', 'golden', 'teleport', 'coinLoss', 'anju', 'target', 'drink', 'coinGain', 'item', 'golden',
];
const zoneOf = (i) => (i <= 4 ? 'A' : i <= 11 ? 'B' : i <= 18 ? 'C' : i <= 26 ? 'E' : i <= 33 ? 'F' : 'D');

// 순환 경로 제어점 (x, y, z) — y 는 높이(산신당 언덕)
const CTRL = [
  [0, 0, 28], [12, 0, 29], [24, 0, 23], [31, 0, 11], [32, 0, -2], [28, 0, -14], [19, 0, -24], [7, 1.2, -29],
  [-5, 4, -30], [-14, 5, -26], [-21, 3.2, -18], [-27, 0.8, -8], [-30, 0, 3], [-27, 0, 14], [-19, 0, 22], [-10, 0, 27],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return p1.map((_, k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3));
}
// 촘촘하게 샘플링 후 호 길이 기준 40등분
const dense = [];
const n = CTRL.length;
for (let i = 0; i < n; i++) {
  for (let s = 0; s < 50; s++) dense.push(catmull(CTRL[(i - 1 + n) % n], CTRL[i], CTRL[(i + 1) % n], CTRL[(i + 2) % n], s / 50));
}
const cum = [0];
for (let i = 1; i <= dense.length; i++) {
  const a = dense[i - 1], b = dense[i % dense.length];
  cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[2] - a[2]));
}
const total = cum[cum.length - 1];
const mainPos = [];
for (let k = 0; k < 40; k++) {
  const target = (k / 40) * total;
  let j = 0;
  while (cum[j + 1] < target) j++;
  const f = (target - cum[j]) / (cum[j + 1] - cum[j] || 1);
  const a = dense[j], b = dense[(j + 1) % dense.length];
  mainPos.push(a.map((v, q) => +(v + (b[q] - v) * f).toFixed(2)));
}

const r2 = (v) => +v.toFixed(2);
const nodes = {};
const camFor = (p) => {
  const len = Math.hypot(p[0], p[2]) || 1;
  return [r2((p[0] / len) * 11), 13, r2((p[2] / len) * 11)];
};
for (let i = 1; i <= 40; i++) {
  const p = mainPos[i - 1];
  nodes[i] = {
    id: i, pos: p, type: MAIN_TYPES[i - 1], next: [i === 40 ? 1 : i + 1], zone: zoneOf(i),
    branch: false, route: 'main', cam: camFor(p), gates: {}, checkpoint: 0, npc: null, event: null,
  };
}
nodes[1].lapLine = true;
nodes[5].checkpoint = 1;
nodes[19].checkpoint = 2;
nodes[27].checkpoint = 3;
nodes[1].npc = 'innkeeper';
nodes[11].npc = 'merchant';
nodes[14].npc = 'dokkaebi'; nodes[14].event = 'dokkaebi';
nodes[23].npc = 'sansin'; nodes[23].event = 'sansin';
nodes[33].event = 'teleport';

// 갈림길 정의: from → [새 노드들] → to
let nextId = 41;
const BRANCHES = [
  { key: 'market', label: '저잣거리 골목길', from: 6, to: 10, types: ['item', 'coinGain', 'anju'], bulge: 6, lift: 0, zone: 'B' },
  { key: 'secret', label: '대나무 숲 비밀 통로', from: 12, to: 17, types: ['jackpot', 'golden'], bulge: -3, lift: 0, zone: 'C', gate: { kind: 'secretKey' } },
  { key: 'stairs', label: '산신당 돌계단', from: 21, to: 25, types: ['golden', 'defense', 'coinLoss'], bulge: 5, lift: 2.2, zone: 'E' },
  { key: 'pond', label: '연못 나룻배 지름길', from: 29, to: 36, types: ['coinGain', 'golden'], bulge: -8, lift: 0, zone: 'D', gate: { kind: 'toll', cost: 100 }, boat: true },
];
const routes = {};
for (const br of BRANCHES) {
  const A = nodes[br.from].pos, B = nodes[br.to].pos;
  const mid = [(A[0] + B[0]) / 2, (A[2] + B[2]) / 2];
  const ml = Math.hypot(mid[0], mid[1]) || 1;
  const out = [mid[0] / ml, mid[1] / ml];
  const ids = [];
  const k = br.types.length;
  for (let j = 0; j < k; j++) {
    const t = (j + 1) / (k + 1);
    const bump = Math.sin(t * Math.PI);
    const p = [
      r2(A[0] + (B[0] - A[0]) * t + out[0] * br.bulge * bump),
      br.boat ? 0.35 : r2(A[1] + (B[1] - A[1]) * t + br.lift * bump),
      r2(A[2] + (B[2] - A[2]) * t + out[1] * br.bulge * bump),
    ];
    const id = nextId++;
    ids.push(id);
    nodes[id] = {
      id, pos: p, type: br.types[j], next: [], zone: br.zone, branch: false, route: br.key,
      cam: camFor(p), gates: {}, checkpoint: 0, npc: null, event: null, boat: !!br.boat,
    };
  }
  for (let j = 0; j < ids.length; j++) nodes[ids[j]].next = [j === ids.length - 1 ? br.to : ids[j + 1]];
  nodes[br.from].next.push(ids[0]);
  nodes[br.from].branch = true;
  if (br.gate) nodes[br.from].gates[ids[0]] = br.gate;
  routes[br.key] = { label: br.label, from: br.from, to: br.to, nodes: ids, gate: br.gate || null };
  if (br.key === 'secret') nodes[ids[0]].hidden = true;
}

// 구역 중심 (장식 배치용)
const zones = {};
for (const z of 'ABCDEF') {
  const list = Object.values(nodes).filter((n) => n.zone === z && n.route === 'main');
  const c = [0, 0, 0];
  list.forEach((n) => { c[0] += n.pos[0]; c[1] += n.pos[1]; c[2] += n.pos[2]; });
  zones[z] = { center: c.map((v) => r2(v / list.length)) };
}
const pondA = nodes[29].pos, pondB = nodes[36].pos;
const pn = routes.pond.nodes.map((id) => nodes[id].pos);
const pondMid = [(pn[0][0] + pn[1][0]) / 2, (pn[0][2] + pn[1][2]) / 2];
const decor = {
  pond: { center: [r2(pondMid[0]), 0, r2(pondMid[1])], radius: 7.5 },
  hill: { center: [r2(((nodes[22].pos[0] + nodes[25].pos[0]) / 2) * 0.9), 0, r2(((nodes[22].pos[2] + nodes[25].pos[2]) / 2) * 0.9)], radius: 15, height: 5 },
};

const data = {
  version: 1,
  name: '주루마을',
  startNode: 1,
  checkpoints: 3,
  routes,
  zones,
  decor,
  nodes: Object.values(nodes),
};
fs.writeFileSync(new URL('../shared/board-data.json', import.meta.url), JSON.stringify(data, null, 1));
console.log('board-data.json 생성:', data.nodes.length, '칸');
