// FBX(바이너리) → 주루마블 경량 메시(JSON) 변환기 (개발 도구, 외부 패키지 없음)
// 사용: node tools/fbx-to-mesh.js <입력.fbx> <출력.json> [--height 1.9] [--yaw 0] [--texture 파일명.jpg]
//   --yaw: 모델이 정면(+Z)을 보지 않으면 Y축으로 돌릴 각도(도), --texture: 출력 json 기준 상대 경로
// - 정적 메시(스킨/본 애니메이션 없음)를 대상으로 합니다. 여러 Geometry 가 있으면 하나로 합칩니다.
// - 결과: 발바닥 y=0, 가운데 x=z=0, 높이 --height (기본 1.9 = 기존 도형 캐릭터와 비슷한 키)
// - UV 는 WebGL 텍스처 방향(위가 v=0)에 맞게 뒤집어 저장합니다.
import fs from 'node:fs';
import zlib from 'node:zlib';

const [, , inPath, outPath, ...rest] = process.argv;
if (!inPath || !outPath) { console.error('사용: node tools/fbx-to-mesh.js <입력.fbx> <출력.json> [--height 1.9]'); process.exit(1); }
const hi = rest.indexOf('--height');
const targetH = hi >= 0 ? Number(rest[hi + 1]) : 1.9;
const opt = (name) => { const k = rest.indexOf(name); return k >= 0 ? rest[k + 1] : undefined; };
const yaw = Number(opt('--yaw') || 0) * Math.PI / 180;
const texture = opt('--texture') || null;

const buf = fs.readFileSync(inPath);
if (buf.toString('latin1', 0, 18) !== 'Kaydara FBX Binary') throw new Error('바이너리 FBX 만 지원합니다 (ASCII FBX 는 바이너리로 다시 내보내 주세요).');
const version = buf.readUInt32LE(23);
const wide = version >= 7500;

function readProp(o) {
  const t = String.fromCharCode(buf[o]); o += 1;
  switch (t) {
    case 'Y': return [buf.readInt16LE(o), o + 2];
    case 'C': return [!!buf[o], o + 1];
    case 'I': return [buf.readInt32LE(o), o + 4];
    case 'F': return [buf.readFloatLE(o), o + 4];
    case 'D': return [buf.readDoubleLE(o), o + 8];
    case 'L': return [Number(buf.readBigInt64LE(o)), o + 8];
    case 'S': case 'R': { const n = buf.readUInt32LE(o); const s = buf.subarray(o + 4, o + 4 + n); return [t === 'S' ? s.toString('utf8') : s, o + 4 + n]; }
    case 'f': case 'd': case 'l': case 'i': case 'b': {
      const len = buf.readUInt32LE(o), enc = buf.readUInt32LE(o + 4), clen = buf.readUInt32LE(o + 8);
      let raw = buf.subarray(o + 12, o + 12 + clen);
      if (enc === 1) raw = zlib.inflateSync(raw);
      const out = new Array(len);
      for (let i = 0; i < len; i++) {
        if (t === 'f') out[i] = raw.readFloatLE(i * 4);
        else if (t === 'd') out[i] = raw.readDoubleLE(i * 8);
        else if (t === 'l') out[i] = Number(raw.readBigInt64LE(i * 8));
        else if (t === 'i') out[i] = raw.readInt32LE(i * 4);
        else out[i] = !!raw[i];
      }
      return [out, o + 12 + clen];
    }
    default: throw new Error(`알 수 없는 속성 형식 ${t} @${o}`);
  }
}
function readNode(o) {
  const end = wide ? Number(buf.readBigUInt64LE(o)) : buf.readUInt32LE(o);
  const np = wide ? Number(buf.readBigUInt64LE(o + 8)) : buf.readUInt32LE(o + 4);
  o += wide ? 24 : 12;
  const nl = buf[o]; o += 1;
  if (end === 0) return [null, o];
  const name = buf.toString('latin1', o, o + nl); o += nl;
  const props = [];
  for (let i = 0; i < np; i++) { const [v, no] = readProp(o); props.push(v); o = no; }
  const children = [];
  const sentinel = wide ? 25 : 13;
  while (o < end - sentinel + 1 && o < end) {
    const [c, no] = readNode(o); o = no;
    if (!c) break;
    children.push(c);
  }
  return [{ name, props, children }, end];
}
const roots = [];
for (let o = 27; o < buf.length - 160;) {
  const [n, no] = readNode(o); if (!n) break; roots.push(n); o = no;
}
const child = (n, name) => n.children.find((c) => c.name === name);
const kids = (n, name) => n.children.filter((c) => c.name === name);

const objects = roots.find((r) => r.name === 'Objects');
const geos = kids(objects, 'Geometry').filter((g) => g.props[2] === 'Mesh');
if (!geos.length) throw new Error('메시 Geometry 가 없습니다.');
if (kids(objects, 'Deformer').length) console.warn('주의: 스킨/본(Deformer) 정보는 무시하고 기본 자세 그대로 변환합니다.');

const P = [], N = [], U = [], I = [];
for (const g of geos) {
  const V = child(g, 'Vertices').props[0];
  const PVI = child(g, 'PolygonVertexIndex').props[0];
  const layer = (name, data, idx) => {
    const l = child(g, name); if (!l) return null;
    return { data: child(l, data).props[0], idx: child(l, idx)?.props[0], map: child(l, 'MappingInformationType').props[0], ref: child(l, 'ReferenceInformationType').props[0] };
  };
  const nl = layer('LayerElementNormal', 'Normals', 'NormalsIndex');
  const ul = layer('LayerElementUV', 'UV', 'UVIndex');
  const get = (l, size, pv, vi) => {
    if (!l) return null;
    let k = l.map === 'ByPolygonVertex' ? pv : vi;
    if (l.ref === 'IndexToDirect') k = l.idx[k];
    return l.data.slice(k * size, k * size + size);
  };
  let poly = [];
  for (let pv = 0; pv < PVI.length; pv++) {
    let vi = PVI[pv]; const last = vi < 0; if (last) vi = ~vi;
    const n = get(nl, 3, pv, vi) || [0, 1, 0];
    const uv = get(ul, 2, pv, vi) || [0, 0];
    const base = P.length / 3;
    P.push(V[vi * 3], V[vi * 3 + 1], V[vi * 3 + 2]); N.push(...n); U.push(uv[0], 1 - uv[1]);
    poly.push(base);
    if (last) { for (let k = 1; k < poly.length - 1; k++) I.push(poly[0], poly[k], poly[k + 1]); poly = []; }
  }
}

// 꼭짓점 중복 제거 (위치·법선·UV 가 같은 것)
const key = new Map(), pos = [], nor = [], uv = [], idx = [];
const q = (v) => Math.round(v * 1e5);
for (const i of I) {
  const k = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], U[i * 2], U[i * 2 + 1]].map(q).join(',');
  let j = key.get(k);
  if (j === undefined) { j = pos.length / 3; key.set(k, j); pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); nor.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); uv.push(U[i * 2], U[i * 2 + 1]); }
  idx.push(j);
}

// 위쪽 축: GlobalSettings UpAxis (0=X,1=Y,2=Z). Z-up 이면 Y-up 으로 회전
const gs = child(roots.find((r) => r.name === 'GlobalSettings') || { children: [] }, 'Properties70');
const gp = (name) => gs?.children.find((p) => p.props[0] === name)?.props[4];
const up = gp('UpAxis') ?? 1, upSign = gp('UpAxisSign') ?? 1;
if (up === 2) for (let i = 0; i < pos.length; i += 3) { const y = pos[i + 1], z = pos[i + 2]; pos[i + 1] = z * upSign; pos[i + 2] = -y * upSign; const ny = nor[i + 1], nz = nor[i + 2]; nor[i + 1] = nz * upSign; nor[i + 2] = -ny * upSign; }

if (yaw) {
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  for (const a of [pos, nor]) for (let i = 0; i < a.length; i += 3) { const x = a[i], z = a[i + 2]; a[i] = x * c + z * sn; a[i + 2] = -x * sn + z * c; }
}

// 정규화: 바닥 y=0, 가운데 정렬, 목표 키
const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
for (let i = 0; i < pos.length; i += 3) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], pos[i + a]); mx[a] = Math.max(mx[a], pos[i + a]); }
const s = targetH / (mx[1] - mn[1]);
const cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2;
for (let i = 0; i < pos.length; i += 3) { pos[i] = (pos[i] - cx) * s; pos[i + 1] = (pos[i + 1] - mn[1]) * s; pos[i + 2] = (pos[i + 2] - cz) * s; }
for (let i = 0; i < nor.length; i += 3) { const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; }

const r = (v, d) => Math.round(v * d) / d;
const out = { format: 'juru-mesh-1', source: inPath.split(/[\\/]/).pop(), texture, pos: pos.map((v) => r(v, 1e4)), nor: nor.map((v) => r(v, 1e3)), uv: uv.map((v) => r(v, 1e4)), idx };
fs.writeFileSync(outPath, JSON.stringify(out));
console.log(`FBX v${version} → ${outPath}: 꼭짓점 ${pos.length / 3}, 삼각형 ${idx.length / 3}, 원본 크기 ${(mx[0] - mn[0]).toFixed(2)}×${(mx[1] - mn[1]).toFixed(2)}×${(mx[2] - mn[2]).toFixed(2)} (UpAxis ${up})`);
