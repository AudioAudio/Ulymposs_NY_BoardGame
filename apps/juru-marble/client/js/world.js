// 주루마을 3D 월드 — board-data.json 의 노드/구역 정보를 읽어 마을 전체를 자동 배치
import { Node, StaticBatch, M4, hex, geoBox, geoSphere, geoCyl, geoRoof, lerp } from './engine.js';
import { TILE_TYPES } from '/shared/defs.js';
import { buildCreature, NPCS, fetchModel } from './characters.js';

function seeded(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
const TILE_KEYS = Object.keys(TILE_TYPES);

export function makeTileAtlas() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  TILE_KEYS.forEach((k, i) => {
    const t = TILE_TYPES[k];
    const cx = (i % 8) * 128 + 64, cy = Math.floor(i / 8) * 128 + 64;
    g.fillStyle = t.color; g.beginPath(); g.arc(cx, cy, 64, 0, Math.PI * 2); g.fill();
    g.strokeStyle = t.rim || 'rgba(255,255,255,0.85)'; g.lineWidth = 9; g.beginPath(); g.arc(cx, cy, 52, 0, Math.PI * 2); g.stroke();
    g.font = 'bold 66px "Jua","Malgun Gothic","Apple SD Gothic Neo","Noto Sans CJK KR",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 8; g.strokeStyle = 'rgba(60,35,20,0.75)'; g.strokeText(t.glyph, cx, cy + 4);
    g.fillStyle = k === 'start' || k === 'rest' || k === 'jackpot' || k === 'golden' ? '#6B3E1F' : '#FFFFFF';
    g.fillText(t.glyph, cx, cy + 4);
  });
  // 주사위 눈 (셀 24~29)
  const pips = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
  for (let v = 1; v <= 6; v++) {
    const i = 23 + v, x = (i % 8) * 128, y = Math.floor(i / 8) * 128;
    g.fillStyle = '#FFF8EC'; g.fillRect(x, y, 128, 128);
    g.strokeStyle = '#E8C9A0'; g.lineWidth = 8; g.strokeRect(x + 4, y + 4, 120, 120);
    for (const [px, py] of pips[v]) { g.fillStyle = v === 1 ? '#E5484D' : '#3A2A2A'; g.beginPath(); g.arc(x + 64 + px * 32, y + 64 + py * 32, v === 1 ? 20 : 13, 0, Math.PI * 2); g.fill(); }
  }
  return c;
}
function cellUV(i) { return [(i % 8) / 8, Math.floor(i / 8) / 4, 1 / 8, 1 / 4]; }

function geoTileTop(cell) {
  const g = geoCyl(1, 1, 0.02, 28, true);
  const [u0, v0, du, dv] = cellUV(cell);
  for (let i = 0; i < g.uv.length / 2; i++) {
    g.uv[i * 2] = u0 + g.uv[i * 2] * du;
    g.uv[i * 2 + 1] = v0 + g.uv[i * 2 + 1] * dv;
  }
  return g;
}
export function geoDice() {
  const g = geoBox(1, 1, 1);
  const faceVal = [3, 4, 1, 6, 2, 5]; // +x,-x,+y,-y,+z,-z
  for (let f = 0; f < 6; f++) {
    const [u0, v0, du, dv] = cellUV(23 + faceVal[f]);
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      g.uv[i * 2] = u0 + g.uv[i * 2] * du;
      g.uv[i * 2 + 1] = v0 + g.uv[i * 2 + 1] * dv;
    }
  }
  return g;
}
// 해당 눈이 위(+y)로 오는 회전
export const DICE_TOP = { 1: [0, 0, 0], 6: [Math.PI, 0, 0], 3: [0, 0, Math.PI / 2], 4: [0, 0, -Math.PI / 2], 2: [-Math.PI / 2, 0, 0], 5: [Math.PI / 2, 0, 0] };

const DAY = { sun: '#FFF1D6', sky: '#BFE3F5', ground: '#D8C49A', fog: '#CFEAF7', sunDir: [0.4, 0.9, 0.3] };
// 지형 메시 (지면 + 산신당 언덕, 게임 좌표 그대로). 원본·검수: art-src/world/terrain/ , 변환: tools/glb-to-mesh.js --keep
// mode: 엔진 셰이더 모드 (0 = 기본 조명). variants: 비교용 후보들, use: 기본으로 쓸 후보 (주소 ?terrain=old|03|04 로 바꿔 보기)
export const TERRAIN = {
  use: '03', mode: 0,
  variants: { '03': 'assets/world/terrain/terrain.json', '04': 'assets/world/terrain_c04/terrain.json' },
  get modelUrl() { return this.variants[this.use] || null; },
};
const NIGHT = { sun: '#7E8FD0', sky: '#3B4C86', ground: '#2E2A40', fog: '#1E2748', sunDir: [-0.3, 0.8, -0.4] };

export class World {
  constructor(E, board) {
    this.E = E; this.board = board;
    this.nodes = new Map(board.nodes.map((n) => [n.id, n]));
    this.rand = seeded(20251130);
    this.statics = [];
    this.dyn = new Node();
    E.root.add(this.dyn);
    this.night = 0; this.nightTarget = 0;
    this.npcs = {};
    this.fireflies = [];
    this.fish = [];
    this.atlasCanvas = makeTileAtlas();
    this.atlas = E.texFromCanvas(this.atlasCanvas);
    this.diceGpu = E.upload(geoDice());
    this.segs = [];
    for (const n of board.nodes) for (const to of n.next) this.segs.push([n.pos, this.nodes.get(to).pos, n.id, to]);
    this.build();
  }
  // 경로/칸과 겹치지 않는지
  clear(x, z, r) {
    for (const [a, b] of this.segs) {
      const dx = b[0] - a[0], dz = b[2] - a[2];
      const L = dx * dx + dz * dz || 1;
      let t = ((x - a[0]) * dx + (z - a[2]) * dz) / L; t = Math.max(0, Math.min(1, t));
      if (Math.hypot(x - (a[0] + dx * t), z - (a[2] + dz * t)) < r) return false;
    }
    const pd = this.board.decor.pond;
    if (Math.hypot(x - pd.center[0], z - pd.center[2]) < pd.radius + r * 0.6) return false;
    return true;
  }
  groundY(x, z) {
    const h = this.board.decor.hill;
    const d = Math.hypot(x - h.center[0], z - h.center[2]) / h.radius;
    return d < 1 ? h.height * Math.sqrt(1 - d * d) * 0.92 : 0;
  }
  build() {
    const E = this.E, B = new StaticBatch(), G = new StaticBatch(), W = new StaticBatch(), T = new StaticBatch();
    const R = this.rand;
    const mat = (p, r = [0, 0, 0], s = [1, 1, 1]) => M4.trs(p, r, s);
    const sph = geoSphere(0.5, 14, 10), box = geoBox(1, 1, 1);
    const cylCache = {};
    const cyl = (rt, rb, seg = 14) => (cylCache[`${rt},${rb},${seg}`] ||= geoCyl(rt, rb, 1, seg));
    const roofCache = {};
    this.B = B;

    // 기본 도형 지면(원판 2 + 풀밭 패치 26 + 아래 산신당 언덕 구)은 Gd 배치에 따로 모읍니다.
    // 지형 메시(TERRAIN.modelUrl)를 불러오면 이 배치만 지형 메시로 바꿉니다 (loadTerrain). 높이 계산(groundY)은 그대로.
    const Gd = new StaticBatch();
    // 지면 (기본 도형)
    Gd.add(cyl(1, 1, 48), mat([0, -0.6, 0], [0, 0, 0], [78, 1.2, 78]), '#ACCF8C');
    Gd.add(cyl(1, 1, 48), mat([0, -0.62, 0], [0, 0, 0], [95, 1.2, 95]), '#8FBF6E');
    for (let i = 0; i < 26; i++) {
      const a = R() * Math.PI * 2, r = 10 + R() * 55;
      Gd.add(cyl(1, 1, 18), mat([Math.cos(a) * r, -0.02, Math.sin(a) * r], [0, 0, 0], [3 + R() * 5, 0.05, 3 + R() * 5]), R() < 0.5 ? '#B8D89A' : '#A3C985');
    }
    // 먼 산
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + R() * 0.2, r = 105 + R() * 15, h = 18 + R() * 16;
      B.add(cyl(0, 1, 9), mat([Math.cos(a) * r, h / 2 - 2, Math.sin(a) * r], [0, R(), 0], [22 + R() * 10, h, 22 + R() * 10]), R() < 0.5 ? '#8DB79A' : '#9CC3A8');
    }
    // 산신당 언덕
    const hill = this.board.decor.hill;
    Gd.add(sph, mat([hill.center[0], -0.4, hill.center[2]], [0, 0, 0], [hill.radius * 2, hill.height * 2 + 0.6, hill.radius * 2]), '#9CC77E');
    // 연못
    const pond = this.board.decor.pond;
    B.add(cyl(1, 1, 36), mat([pond.center[0], 0.02, pond.center[2]], [0, 0, 0], [pond.radius + 1.1, 0.1, pond.radius + 1.1]), '#E9D9B3');
    W.add(cyl(1, 1, 36), mat([pond.center[0], 0.1, pond.center[2]], [0, 0, 0], [pond.radius, 0.06, pond.radius]), '#8ACBE9');
    for (let i = 0; i < 16; i++) {
      const a = R() * Math.PI * 2, r = 1.5 + R() * (pond.radius - 2.2);
      const x = pond.center[0] + Math.cos(a) * r, z = pond.center[2] + Math.sin(a) * r;
      if (!this.clearSeg(x, z, 1.4)) continue;
      B.add(cyl(1, 1, 12), mat([x, 0.16, z], [0, R() * 6, 0], [0.55 + R() * 0.3, 0.02, 0.55 + R() * 0.3]), '#5FAE5A');
      if (R() < 0.6) {
        B.add(cyl(0, 0.3, 6), mat([x + 0.1, 0.35, z], [0, R(), 0], [1, 0.35, 1]), '#FF9EC4');
        B.add(sph, mat([x + 0.1, 0.3, z], [0, 0, 0], [0.18, 0.12, 0.18]), '#FFE27A');
      }
    }
    // 길
    for (const [a, b, from, to] of this.segs) {
      const route = this.nodes.get(to).route !== 'main' ? this.nodes.get(to).route : this.nodes.get(from).route;
      const dx = b[0] - a[0], dz = b[2] - a[2], dy = b[1] - a[1];
      const len = Math.hypot(dx, dz);
      const ang = Math.atan2(dx, dz);
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      const pitch = -Math.atan2(dy, len);
      if (route === 'pond') {
        for (let k = 0; k < len; k += 0.7) {
          const t = k / len;
          B.add(box, mat([a[0] + dx * t, lerp(a[1], b[1], t) + 0.05, a[2] + dz * t], [0, ang, 0], [2.0, 0.12, 0.5]), k % 1.4 < 0.7 ? '#C49365' : '#B5844F');
        }
        for (const s of [-1, 1]) B.add(box, mat([mid[0] + Math.cos(ang) * s * 1.05, mid[1] + 0.35, mid[2] - Math.sin(ang) * s * 1.05], [pitch, ang, 0], [0.12, 0.12, len]), '#8B5A2B');
      } else {
        const col = route === 'stairs' ? '#C9C2B4' : route === 'secret' ? '#7E9B62' : route === 'market' ? '#E3C9A0' : '#EAD6AE';
        B.add(box, mat([mid[0], mid[1] + 0.02, mid[2]], [pitch, ang, 0], [route === 'secret' ? 1.3 : 1.9, 0.1, len + 0.3]), col);
        if (route === 'stairs') for (let k = 0.8; k < len; k += 0.9) {
          const t = k / len;
          B.add(box, mat([a[0] + dx * t, lerp(a[1], b[1], t) + 0.1, a[2] + dz * t], [0, ang, 0], [2.1, 0.18, 0.3]), '#B3AB9C');
        }
      }
    }
    // 칸
    for (const n of this.board.nodes) {
      const t = TILE_TYPES[n.type];
      const [x, y, z] = n.pos;
      const gy = this.groundY(x, z);
      if (y - gy > 0.4 || n.route === 'pond') B.add(cyl(0.6, 0.8, 10), mat([x, (y + Math.min(gy, y)) / 2 - 0.2, z], [0, 0, 0], [1, Math.max(0.4, y - Math.min(gy, y) + 0.4), 1]), n.route === 'pond' ? '#8B5A2B' : '#BDB7AA');
      B.add(cyl(1.25, 1.35, 22), mat([x, y + 0.12, z], [0, 0, 0], [1, 0.3, 1]), t.rim || '#FFF6E6');
      T.add(geoTileTop(TILE_KEYS.indexOf(n.type)), mat([x, y + 0.29, z], [0, Math.atan2(x, z), 0], [1.08, 1, 1.08]), '#FFFFFF');
      if (n.checkpoint) this.flag(B, [x + 1.4, y, z + 0.4], '#ACCF8C');
      if (n.lapLine) this.startGate(B, G, n);
      if (n.branch) this.signpost(B, n);
    }
    this.decorate(B, G, cyl, sph, box, mat, roofCache);
    this.groundStatics = Gd.build(E);
    this.statics = [...this.groundStatics, ...B.build(E), ...W.build(E, { mode: 1, alpha: 0.88 }), ...G.build(E, { mode: 2 }), ...T.build(E, { tex: this.atlas })];
    this.loadTerrain();
    this.buildDynamic();
  }
  clearSeg(x, z, r) {
    for (const [a, b] of this.segs) {
      const dx = b[0] - a[0], dz = b[2] - a[2];
      const L = dx * dx + dz * dz || 1;
      let t = ((x - a[0]) * dx + (z - a[2]) * dz) / L; t = Math.max(0, Math.min(1, t));
      if (Math.hypot(x - (a[0] + dx * t), z - (a[2] + dz * t)) < r) return false;
    }
    return true;
  }
  out(n, d) {
    const l = Math.hypot(n.pos[0], n.pos[2]) || 1;
    return [n.pos[0] + (n.pos[0] / l) * d, n.pos[2] + (n.pos[2] / l) * d];
  }
  flag(B, p, col) {
    B.add(geoCyl(0.06, 0.06, 1, 6), M4.trs([p[0], p[1] + 1.2, p[2]], [0, 0, 0], [1, 2.4, 1]), '#8B5A2B');
    B.add(geoBox(1, 1, 1), M4.trs([p[0] + 0.4, p[1] + 2.1, p[2]], [0, 0, 0], [0.8, 0.5, 0.05]), col, 1.2);
  }
  signpost(B, n) {
    const [x, z] = this.out(n, 2.0);
    const y = n.pos[1];
    B.add(geoCyl(0.08, 0.08, 1, 6), M4.trs([x, y + 0.8, z], [0, 0, 0], [1, 1.6, 1]), '#8B5A2B');
    B.add(geoBox(1, 1, 1), M4.trs([x, y + 1.45, z], [0, Math.atan2(x, z), 0.1], [1.2, 0.35, 0.08]), '#C49365');
    B.add(geoBox(1, 1, 1), M4.trs([x, y + 1.1, z], [0, Math.atan2(x, z) + 0.5, -0.1], [1.0, 0.3, 0.08]), '#D9A877');
  }
  startGate(B, G, n) {
    const [x, y, z] = n.pos;
    const ang = Math.atan2(this.nodes.get(n.next[0]).pos[0] - x, this.nodes.get(n.next[0]).pos[2] - z);
    const c = Math.cos(ang), s = Math.sin(ang);
    for (const k of [-1, 1]) B.add(geoCyl(0.18, 0.2, 1, 10), M4.trs([x + c * 1.9 * k, y + 1.6, z - s * 1.9 * k], [0, 0, 0], [1, 3.2, 1]), '#E5484D');
    B.add(geoBox(1, 1, 1), M4.trs([x, y + 3.2, z], [0, ang + Math.PI / 2, 0], [0.4, 0.3, 4.8]), '#E5484D');
    B.add(geoBox(1, 1, 1), M4.trs([x, y + 3.55, z], [0, ang + Math.PI / 2, 0], [0.5, 0.18, 5.4]), '#3A3A44');
    B.add(geoBox(1, 1, 1), M4.trs([x, y + 2.75, z], [0, ang, 0], [1.6, 0.5, 0.1]), '#F4CD62');
    for (const k of [-1, 1]) this.lantern(B, G, [x + c * 1.9 * k, y + 2.7, z - s * 1.9 * k], 0.28);
  }
  lantern(B, G, p, r = 0.3, col = '#EB7771') {
    G.add(geoSphere(0.5, 10, 8), M4.trs(p, [0, 0, 0], [r * 2, r * 2.4, r * 2]), col);
    B.add(geoCyl(1, 1, 1, 8), M4.trs([p[0], p[1] + r * 1.25, p[2]], [0, 0, 0], [r * 0.6, 0.08, r * 0.6]), '#3A3A44');
    B.add(geoCyl(1, 1, 1, 8), M4.trs([p[0], p[1] - r * 1.25, p[2]], [0, 0, 0], [r * 0.6, 0.08, r * 0.6]), '#3A3A44');
  }
  hanok(B, G, x, z, rot, s = 1, opt = {}) {
    const y = this.groundY(x, z);
    const w = 5 * s, d = 3.4 * s, h = 2.1 * s;
    const m = (p, sc, r = [0, 0, 0]) => {
      const c = Math.cos(rot), sn = Math.sin(rot);
      return M4.trs([x + p[0] * c + p[2] * sn, y + p[1], z - p[0] * sn + p[2] * c], [r[0], rot + r[1], r[2]], sc);
    };
    B.add(geoBox(1, 1, 1), m([0, 0.25 * s, 0], [w + 0.6 * s, 0.5 * s, d + 0.6 * s]), '#C9C2B4');
    B.add(geoBox(1, 1, 1), m([0, 0.5 * s + h / 2, 0], [w, h, d]), opt.wall || '#FFF1D6');
    for (const px of [-1, -0.33, 0.33, 1]) for (const pz of [-1, 1]) B.add(geoBox(1, 1, 1), m([px * w / 2, 0.5 * s + h / 2, pz * d / 2], [0.22 * s, h, 0.22 * s]), opt.post || '#C49365');
    B.add(geoBox(1, 1, 1), m([0, 0.5 * s + h - 0.15 * s, d / 2 + 0.01], [w, 0.25 * s, 0.05]), opt.post || '#C49365');
    for (const px of [-0.66, 0, 0.66]) B.add(geoBox(1, 1, 1), m([px * w / 2, 0.5 * s + h * 0.45, d / 2 + 0.03], [0.9 * s, h * 0.6, 0.04]), '#F9E7C4');
    B.add(geoRoof(w, d, 1.5 * s, 0.9 * s), m([0, 0.5 * s + h, 0], [1, 1, 1]), opt.roof || '#55606E');
    B.add(geoBox(1, 1, 1), m([0, 0.5 * s + h + 1.5 * s, 0], [Math.max(0.3, (w - d)) + 0.6, 0.25 * s, 0.35 * s]), '#3F4752');
    if (opt.lanterns) for (const k of [-1, 1]) this.lantern(B, G, (() => { const c = Math.cos(rot), sn = Math.sin(rot); const px = k * w * 0.35, pz = d / 2 + 0.6 * s; return [x + px * c + pz * sn, y + 0.5 * s + h - 0.1, z - px * sn + pz * c]; })(), 0.25 * s);
  }
  tree(B, x, z, kind) {
    const R = this.rand, y = this.groundY(x, z);
    if (kind === 'pine') {
      B.add(geoCyl(0.18, 0.25, 1, 6), M4.trs([x, y + 0.8, z], [0, 0, 0], [1, 1.6, 1]), '#8B5A2B');
      for (let k = 0; k < 3; k++) B.add(geoCyl(0, 1, 1, 8), M4.trs([x, y + 1.6 + k * 0.9, z], [0, R(), 0], [1.5 - k * 0.35, 1.6, 1.5 - k * 0.35]), k % 2 ? '#4F9A5E' : '#5BAA67', 0.8);
    } else if (kind === 'blossom') {
      B.add(geoCyl(0.16, 0.24, 1, 6), M4.trs([x, y + 0.9, z], [0, 0, 0.1], [1, 1.8, 1]), '#8B5A2B');
      for (let k = 0; k < 4; k++) B.add(geoSphere(0.5, 10, 8), M4.trs([x + (R() - 0.5) * 1.2, y + 2.2 + R() * 0.8, z + (R() - 0.5) * 1.2], [0, 0, 0], [1.6, 1.3, 1.6]), R() < 0.5 ? '#FFC2D6' : '#FFD8E4', 0.7);
    } else {
      B.add(geoCyl(0.18, 0.26, 1, 6), M4.trs([x, y + 0.8, z], [0, 0, 0], [1, 1.6, 1]), '#8B5A2B');
      B.add(geoSphere(0.5, 12, 9), M4.trs([x, y + 2.3, z], [0, 0, 0], [2.4, 2.1, 2.4]), R() < 0.5 ? '#7DBE6B' : '#8CCB74', 0.8);
      B.add(geoSphere(0.5, 10, 8), M4.trs([x + 0.5, y + 2.9, z + 0.2], [0, 0, 0], [1.4, 1.2, 1.4]), '#9AD47F', 0.8);
    }
  }
  onggi(B, x, z, n = 5) {
    const R = this.rand, y = this.groundY(x, z);
    B.add(geoBox(1, 1, 1), M4.trs([x, y + 0.15, z], [0, R(), 0], [2.6, 0.3, 1.8]), '#C9C2B4');
    for (let i = 0; i < n; i++) {
      const px = x + (i % 3 - 1) * 0.8, pz = z + (Math.floor(i / 3) - 0.5) * 0.8, s = 0.6 + R() * 0.3;
      B.add(geoSphere(0.5, 12, 9), M4.trs([px, y + 0.3 + s * 0.45, pz], [0, 0, 0], [s, s * 0.95, s]), '#7A4A2E');
      B.add(geoCyl(1, 1, 1, 10), M4.trs([px, y + 0.3 + s * 0.92, pz], [0, 0, 0], [s * 0.32, 0.08, s * 0.32]), '#5E3A22');
    }
  }
  decorate(B, G, cyl, sph, box, mat) {
    const R = this.rand, N = (id) => this.nodes.get(id);
    const Z = this.board.zones;
    // A 전통 주막
    const st = N(1);
    this.hanok(B, G, st.pos[0] - 1, st.pos[2] + 7.5, Math.PI, 1.25, { lanterns: true, roof: '#6A5A4E', wall: '#FFF1D6' });
    B.add(box, mat([st.pos[0] + 5.5, 0.45, st.pos[2] + 4], [0, 0.1, 0], [3.2, 0.25, 2.2]), '#C49365'); // 평상
    for (const [dx, dz] of [[-1.4, -0.9], [1.4, -0.9], [-1.4, 0.9], [1.4, 0.9]]) B.add(box, mat([st.pos[0] + 5.5 + dx, 0.2, st.pos[2] + 4 + dz], [0, 0, 0], [0.18, 0.45, 0.18]), '#8B5A2B');
    B.add(sph, mat([st.pos[0] + 5.0, 0.8, st.pos[2] + 4], [0, 0, 0], [0.5, 0.55, 0.5]), '#F2EEE8'); // 막걸리 주전자
    B.add(cyl(0.05, 0.08, 6), mat([st.pos[0] + 5.35, 0.85, st.pos[2] + 4], [0, 0, -1.0], [1, 0.4, 1]), '#F2EEE8');
    for (const k of [0, 1]) B.add(cyl(0.18, 0.13, 10), mat([st.pos[0] + 6 + k * 0.5, 0.67, st.pos[2] + 3.7], [0, 0, 0], [1, 0.18, 1]), '#FFFFFF');
    this.onggi(B, st.pos[0] - 7, st.pos[2] + 5, 6);
    this.onggi(B, st.pos[0] + 9, st.pos[2] + 7, 4);
    // B 저잣거리 노점
    const stallCols = ['#EB7771', '#8ACBE9', '#F4CD62', '#ACCF8C', '#F7A8C4'];
    [5, 7, 8, 9, 10, 41, 43].forEach((id, i) => {
      const n = N(id);
      const [x, z] = this.out(n, id > 40 ? 3.2 : 3.6);
      if (!this.clear(x, z, 1.6)) return;
      const rot = Math.atan2(n.pos[0] - x, n.pos[2] - z);
      const m = (p, s, r = [0, 0, 0]) => { const c = Math.cos(rot), sn = Math.sin(rot); return M4.trs([x + p[0] * c + p[2] * sn, p[1], z - p[0] * sn + p[2] * c], [r[0], rot + r[1], r[2]], s); };
      B.add(box, m([0, 0.5, 0], [2.6, 1, 1.4]), '#C49365');
      for (const [px, pz] of [[-1.2, -0.6], [1.2, -0.6], [-1.2, 0.6], [1.2, 0.6]]) B.add(box, m([px, 1.3, pz], [0.12, 2.6, 0.12]), '#8B5A2B');
      B.add(box, m([0, 2.6, 0.15], [2.9, 0.12, 1.9], [0.25, 0, 0]), stallCols[i % 5], 0.3);
      for (let k = 0; k < 5; k++) B.add(sph, m([-0.9 + k * 0.45, 1.15, 0.2], [0.35, 0.3, 0.35]), ['#E5484D', '#F59A3C', '#ACCF8C', '#F4CD62', '#B48AE0'][(k + i) % 5]);
    });
    this.hanok(B, G, Z.B.center[0] + 9, Z.B.center[2] + 4, -Math.PI / 2 - 0.3, 1.0, { lanterns: true });
    // C 대나무 숲
    for (let i = 0; i < 260; i++) {
      const a = R() * Math.PI * 2, r = R() * 13;
      const x = Z.C.center[0] + Math.cos(a) * r + 2, z = Z.C.center[2] + Math.sin(a) * r - 1;
      if (!this.clear(x, z, 1.5)) continue;
      const h = 5 + R() * 4;
      B.add(cyl(0.12, 0.14, 7), mat([x, h / 2, z], [0, 0, 0], [1, h, 1]), R() < 0.5 ? '#6BAF5C' : '#7CC06A', 1.0);
      for (let k = 1; k < h; k += 1.2) B.add(cyl(0.16, 0.16, 7), mat([x, k, z], [0, 0, 0], [1, 0.07, 1]), '#5A9A4C', 1.0);
      B.add(sph, mat([x, h + 0.3, z], [0, 0, 0], [1.4, 0.9, 1.4]), '#8ACB70', 1.0);
    }
    // D 연못 주변 / E 산신당 / F 축제 광장
    const hill = this.board.decor.hill;
    const shrineX = hill.center[0] * 1.02 + 1, shrineZ = hill.center[2] * 1.02 + 3;
    this.hanok(B, G, shrineX, shrineZ - 2.5, 0, 0.7, { post: '#E5484D', roof: '#4C7A6E', wall: '#FFF6E6' });
    for (const k of [-1, 1]) { const y = this.groundY(shrineX + 3.5 * k, shrineZ - 0.5); B.add(box, mat([shrineX + 3.5 * k, y + 0.6, shrineZ - 0.5], [0, 0, 0], [0.5, 1.2, 0.5]), '#C9C2B4'); this.lantern(B, G, [shrineX + 3.5 * k, y + 1.5, shrineZ - 0.5], 0.3, '#F4CD62'); }
    const plaza = [Z.F.center[0] * 0.55, Z.F.center[2] * 0.55 + 2];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const x = Z.F.center[0] + Math.cos(a) * 6.5 - 2, z = Z.F.center[2] + Math.sin(a) * 6.5;
      if (!this.clear(x, z, 1.2)) continue;
      B.add(cyl(0.08, 0.08, 6), mat([x, 2.5, z], [0, 0, 0], [1, 5, 1]), '#8B5A2B');
      B.add(box, mat([x + 0.6, 4.4, z], [0, a, 0], [1.2, 0.8, 0.05]), ['#EB7771', '#F4CD62', '#8ACBE9', '#FFFFFF', '#3A3A44', '#ACCF8C'][k], 1.4);
    }
    // 축제 광장: 북·장구, 오색 줄등
    const fz = Z.F.center;
    for (let k = 0; k < 3; k++) {
      const x = fz[0] - 6 + k * 0.1, z = fz[2] - 3 + k * 3;
      if (!this.clear(x, z, 1.3)) continue;
      B.add(cyl(0.6, 0.6, 14), mat([x, 0.9, z], [Math.PI / 2, 0.4 * k, 0], [1, 0.9, 1]), '#E5484D');
      B.add(cyl(0.62, 0.62, 14), mat([x, 0.9, z], [Math.PI / 2, 0.4 * k, 0], [1, 0.95, 1]).map((v, i) => v), '#F4CD62');
      B.add(box, mat([x, 0.25, z], [0, 0.4 * k, 0], [0.8, 0.5, 0.8]), '#8B5A2B');
    }
    const hasHouse = [];
    const tryHouse = (x, z, s) => {
      if (!this.clear(x, z, 4.5 * s)) return false;
      if (Math.hypot(x - N(1).pos[0], z - (N(1).pos[2] - 8)) < 11) return false;
      if (hasHouse.some(([hx, hz]) => Math.hypot(hx - x, hz - z) < 8)) return false;
      if (Math.hypot(x - hill.center[0], z - hill.center[2]) < hill.radius) return false;
      hasHouse.push([x, z]);
      this.hanok(B, G, x, z, Math.atan2(-x, -z) + (R() - 0.5) * 0.3, s, { lanterns: R() < 0.6 });
      if (R() < 0.5 && this.clear(x + 4, z + 3, 2)) this.onggi(B, x + 4, z + 3, 3 + Math.floor(R() * 3));
      return true;
    };
    for (let i = 0; i < 80 && hasHouse.length < 6; i++) { const a = R() * Math.PI * 2, r = 5 + R() * 13; tryHouse(Math.cos(a) * r, Math.sin(a) * r, 0.9 + R() * 0.3); }
    for (let i = 0; i < 200 && hasHouse.length < 22; i++) { const a = R() * Math.PI * 2, r = 40 + R() * 16; tryHouse(Math.cos(a) * r, Math.sin(a) * r, 1 + R() * 0.4); }
    for (let i = 0; i < 160; i++) {
      const a = R() * Math.PI * 2, r = 8 + R() * 60;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (!this.clear(x, z, 2.4) || hasHouse.some(([hx, hz]) => Math.hypot(hx - x, hz - z) < 5)) continue;
      if (Math.hypot(x - Z.C.center[0], z - Z.C.center[2]) < 14) continue;
      if (Math.hypot(x - N(1).pos[0], z - (N(1).pos[2] - 8)) < 9) continue; // 결과 발표 무대
      const nearHill = Math.hypot(x - hill.center[0], z - hill.center[2]) < hill.radius + 4;
      this.tree(B, x, z, nearHill ? 'pine' : R() < 0.25 ? 'blossom' : R() < 0.3 ? 'pine' : 'round');
    }
    // 줄등 (주막 ~ 광장)
    for (const id of [2, 3, 4, 38, 39, 40, 30, 31, 32]) {
      const n = N(id);
      const [x, z] = this.out(n, 2.3);
      if (!this.clear(x, z, 1.3)) continue;
      const y = this.groundY(x, z);
      B.add(cyl(0.07, 0.07, 6), mat([x, y + 1.2, z], [0, 0, 0], [1, 2.4, 1]), '#8B5A2B');
      this.lantern(B, G, [x, y + 2.55, z], 0.26, id > 30 && id < 35 ? '#F4CD62' : '#EB7771');
    }
    this.plaza = plaza;
  }
  buildDynamic() {
    const E = this.E, N = (id) => this.nodes.get(id);
    // NPC
    const place = (key, id, dist, extra = 0) => {
      const n = N(id);
      const [x, z] = this.out(n, dist);
      const c = buildCreature(E, NPCS[key]);
      c.root.pos = [x, this.groundY(x, z) + extra, z];
      c.root.rot = [0, Math.atan2(n.pos[0] - x, n.pos[2] - z), 0];
      this.dyn.add(c.root);
      this.npcs[key] = { ...c, base: c.root.pos.slice(), t: Math.random() * 5 };
    };
    place('innkeeper', 1, 3.0);
    place('merchant', 11, 2.6);
    place('dokkaebi', 14, -2.6);
    place('sansin', 23, -3.0);
    // 나룻배
    const pond = this.board.decor.pond;
    const boat = new Node();
    boat.add(Object.assign(E.box(1.4, 0.4, 3.2, '#B5844F'), { pos: [0, 0.2, 0] }));
    boat.add(Object.assign(E.box(1.0, 0.3, 2.6, '#8B5A2B'), { pos: [0, 0.32, 0] }));
    boat.add(Object.assign(E.cyl(0.05, 0.05, 1.8, '#8B5A2B'), { pos: [0, 1.1, 0.8] }));
    boat.add(Object.assign(E.box(0.04, 1.0, 0.9, '#FFF1D6'), { pos: [0, 1.4, 0.5] }));
    this.dyn.add(boat);
    this.boat = { node: boat, c: pond.center, r: pond.radius * 0.6 };
    for (let i = 0; i < 6; i++) {
      const f = E.sphere(0.18, i % 2 ? '#F59A3C' : '#FFFFFF');
      f.scale = [0.25, 0.18, 0.5];
      this.dyn.add(f);
      this.fish.push({ n: f, a: Math.random() * 6, r: 1 + Math.random() * (pond.radius - 2), s: 0.3 + Math.random() * 0.5 });
    }
    // 반딧불이 (밤)
    const zc = this.board.zones.C.center;
    for (let i = 0; i < 40; i++) {
      const f = E.sphere(0.07, '#FFF59A', { emis: [0.9, 0.9, 0.4] });
      f.visible = false;
      this.dyn.add(f);
      this.fireflies.push({ n: f, base: [zc[0] + (Math.random() - 0.5) * 22, 1 + Math.random() * 3, zc[2] + (Math.random() - 0.5) * 22], ph: Math.random() * 6 });
    }
    // 마을 반짝이 (낮의 꽃잎)
    this.petals = [];
  }
  // 지형 메시(지면 + 산신당 언덕)로 기본 도형 지면 교체. 실패하면 기본 도형 지면을 그대로 씁니다.
  // 비교용: 주소에 ?terrain=old 를 붙이면 기본 도형 지면으로 그립니다.
  loadTerrain() {
    this.baseGround = this.groundStatics; this.terrainMeshes = {};
    let pick = TERRAIN.use;
    try { pick = new URLSearchParams(location.search).get('terrain') || pick; } catch { pick = 'old'; } // Node(리포트)에서는 불러오지 않음
    if (pick !== 'old') this.useTerrain(TERRAIN.variants[pick] ? pick : TERRAIN.use);
  }
  // 지면 전환: 'old' = 기본 도형 지면, 그 외 = TERRAIN.variants 의 후보 (처음 고를 때 불러옴). 실패하면 기본 지면 유지.
  async useTerrain(key) {
    let next = this.baseGround;
    if (key !== 'old') {
      const url = TERRAIN.variants[key];
      if (!url) return this.terrainKey;
      if (!this.terrainMeshes[key]) {
        try {
          const parts = await fetchModel(this.E, url);
          this.terrainMeshes[key] = parts.map(({ gpu, tex }) => ({ gpu, color: [1, 1, 1], emis: [0, 0, 0], alpha: 1, tex, mode: TERRAIN.mode }));
        } catch (e) { console.warn('[주루마블] 지형 모델을 불러오지 못해 기본 지면을 사용합니다:', url, e.message); return this.terrainKey; }
      }
      next = this.terrainMeshes[key];
    }
    const cur = new Set(this.groundStatics);
    this.statics = [...next, ...this.statics.filter((x) => !cur.has(x))];
    this.groundStatics = next; this.terrainKey = key; this.terrainLoaded = key !== 'old';
    return key;
  }
  nodePos(id) { return this.nodes.get(id).pos; }
  setNight(n) { this.nightTarget = n ? 1 : 0; }
  update(dt, t) {
    this.night += Math.sign(this.nightTarget - this.night) * Math.min(Math.abs(this.nightTarget - this.night), dt * 0.6);
    const k = this.night, env = this.E.env;
    const mix = (a, b) => hex(a).map((v, i) => lerp(v, hex(b)[i], k));
    env.sun = mix(DAY.sun, NIGHT.sun); env.sky = mix(DAY.sky, NIGHT.sky); env.ground = mix(DAY.ground, NIGHT.ground); env.fog = mix(DAY.fog, NIGHT.fog);
    env.sunDir = DAY.sunDir.map((v, i) => lerp(v, NIGHT.sunDir[i], k));
    env.glow = k;
    for (const key in this.npcs) {
      const c = this.npcs[key];
      c.t += dt;
      c.P.body.pos[1] = Math.abs(Math.sin(c.t * 2)) * 0.06;
      c.P.head.rot = [0, Math.sin(c.t * 0.7) * 0.3, Math.sin(c.t * 1.3) * 0.06];
      c.P.armR.rot = [0, 0, 0.3 + Math.sin(c.t * 2.5) * 0.25];
    }
    const sansin = this.npcs.sansin;
    if (sansin) sansin.root.visible = k < 0.5;
    if (this.npcs.dokkaebi) { const s = 1 + k * 0.35; this.npcs.dokkaebi.root.scale = [s, s, s]; }
    const b = this.boat;
    if (b) {
      const a = t * 0.15;
      b.node.pos = [b.c[0] + Math.cos(a) * b.r, 0.05 + Math.sin(t * 2) * 0.05, b.c[2] + Math.sin(a) * b.r];
      b.node.rot = [Math.sin(t * 1.5) * 0.04, -a, Math.sin(t * 1.7) * 0.05];
    }
    const pc = this.board.decor.pond.center;
    for (const f of this.fish) {
      f.a += dt * f.s;
      f.n.pos = [pc[0] + Math.cos(f.a) * f.r, 0.02, pc[2] + Math.sin(f.a) * f.r];
      f.n.rot = [0, -f.a, 0];
    }
    for (const ff of this.fireflies) {
      ff.n.visible = k > 0.4;
      ff.n.pos = [ff.base[0] + Math.sin(t * 0.6 + ff.ph) * 1.5, ff.base[1] + Math.sin(t * 1.3 + ff.ph * 2) * 0.6, ff.base[2] + Math.cos(t * 0.5 + ff.ph) * 1.5];
      const g = 0.5 + 0.5 * Math.sin(t * 4 + ff.ph * 3);
      ff.n.mesh.emis = [g, g, g * 0.4];
    }
  }
}
