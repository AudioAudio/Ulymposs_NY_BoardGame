// GLB(glTF 2.0 바이너리) → 주루마블 경량 메시(JSON, juru-mesh-2) 변환기 (개발 도구, 외부 패키지 없음)
// 사용: node tools/glb-to-mesh.js <입력.glb> <출력.json> [--height 1.9] [--yaw 0] [--texture 파일명.jpg] [--keep-origin]
//   --keep-origin: 원본 피벗(발판 하단 중앙)을 그대로 씀. x·z 를 전체 메시 범위로 다시 가운데 맞추지 않음
//                  (방패·무기처럼 한쪽으로 치우친 장식이 있는 모델용). 크기 조정은 원점 기준
//   --height: 전체 높이(받침대 포함). 기본 1.9 = 기존 도형 캐릭터와 비슷한 키
//   --yaw: 모델이 정면(+Z)을 보지 않으면 Y축으로 돌릴 각도(도)
//   --texture: 모든 파트에 쓸 텍스처(출력 json 기준 상대 경로). 생략하면 재질의 baseColorTexture 를
//              GLB 에서 꺼내 출력 폴더에 저장하고 연결합니다.
// - 엔진은 Base Color 텍스처만 씁니다. 노멀·메탈릭/러프니스·AO 맵은 무시합니다 (AO 는 Base Color 에 구워 넣기).
// - 정적 메시만 (스킨/애니메이션 무시). 노드 변환(행렬 또는 이동·회전·크기)을 적용하고 텍스처가 같은 메시는 하나로 합칩니다.
// - glTF 는 Y 가 위, +Z 가 정면이고 UV 원점이 왼쪽 위라 게임 엔진과 같은 방향입니다 (Blender 의 Z-up·-Y 정면은 내보낼 때 변환됨).
import fs from 'node:fs';
import path from 'node:path';

const [, , inPath, outPath, ...rest] = process.argv;
if (!inPath || !outPath) { console.error('사용: node tools/glb-to-mesh.js <입력.glb> <출력.json> [--height 1.9] [--yaw 0] [--texture 파일]'); process.exit(1); }
const opt = (name) => { const k = rest.indexOf(name); return k >= 0 ? rest[k + 1] : undefined; };
const targetH = Number(opt('--height') || 1.9);
const yaw = Number(opt('--yaw') || 0) * Math.PI / 180;
const texOverride = opt('--texture') || null;
const keepOrigin = rest.includes('--keep-origin');
const outDir = path.dirname(outPath);

const buf = fs.readFileSync(inPath);
if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('GLB 파일이 아닙니다 (.gltf 는 Blender 에서 glTF Binary(.glb) 로 다시 내보내 주세요).');
let off = 12, json = null, bin = null;
while (off < buf.length) {
  const len = buf.readUInt32LE(off), type = buf.readUInt32LE(off + 4);
  const chunk = buf.subarray(off + 8, off + 8 + len);
  if (type === 0x4e4f534a) json = JSON.parse(chunk.toString('utf8'));
  else if (type === 0x004e4942) bin = chunk;
  off += 8 + len;
}
const G = json;
const unsupported = (G.extensionsRequired || []);
if (unsupported.length) throw new Error(`지원하지 않는 glTF 확장: ${unsupported.join(', ')} (Draco 압축·양자화 없이 내보내 주세요)`);
if (G.skins?.length || G.animations?.length) console.warn('주의: 스킨/애니메이션은 무시하고 기본 자세로 변환합니다.');

const COMP = { 5120: [1, 'getInt8', 127], 5121: [1, 'getUint8', 255], 5122: [2, 'getInt16', 32767], 5123: [2, 'getUint16', 65535], 5125: [4, 'getUint32', 0], 5126: [4, 'getFloat32', 0] };
const NUM = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function accessor(i) {
  const a = G.accessors[i], bv = G.bufferViews[a.bufferView];
  if (a.sparse) throw new Error('sparse accessor 는 지원하지 않습니다.');
  const [size, fn, norm] = COMP[a.componentType], n = NUM[a.type];
  const stride = bv.byteStride || size * n;
  const dv = new DataView(bin.buffer, bin.byteOffset + (bv.byteOffset || 0) + (a.byteOffset || 0));
  const out = new Array(a.count * n);
  for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) {
    let v = dv[fn](k * stride + c * size, true);
    if (a.normalized && norm) v = Math.max(v / norm, -1);
    out[k * n + c] = v;
  }
  return out;
}

// 4x4 열 우선 행렬
const mul = (a, b) => { const o = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; };
const I4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function localOf(n) {
  if (n.matrix) return n.matrix;
  const [tx, ty, tz] = n.translation || [0, 0, 0], [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1];
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1,
  ];
}

// baseColorTexture → 파일
const texFiles = new Map();
function textureOf(matIdx) {
  if (texOverride) return texOverride;
  const t = G.materials?.[matIdx]?.pbrMetallicRoughness?.baseColorTexture;
  if (!t) return null;
  if (texFiles.has(t.index)) return texFiles.get(t.index);
  const img = G.images[G.textures[t.index].source];
  const ext = img.mimeType === 'image/jpeg' ? '.jpg' : '.png';
  const name = (img.name || `texture_${t.index}`).replace(/[^\w.-]/g, '_') + ext;
  if (img.bufferView !== undefined) {
    const bv = G.bufferViews[img.bufferView];
    fs.writeFileSync(path.join(outDir, name), bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength));
  } else if (img.uri && !img.uri.startsWith('data:')) {
    fs.copyFileSync(path.join(path.dirname(inPath), decodeURIComponent(img.uri)), path.join(outDir, name));
  } else throw new Error('data: URI 이미지는 지원하지 않습니다.');
  texFiles.set(t.index, name);
  return name;
}

const parts = new Map(); // texture → { names, P, N, U, I }
let total = 0;
function visit(ni, parentW) {
  const node = G.nodes[ni], W = mul(parentW, localOf(node));
  if (node.mesh !== undefined) {
    for (const prim of G.meshes[node.mesh].primitives) {
      if ((prim.mode ?? 4) !== 4) { console.warn(`주의: ${node.name} 의 삼각형이 아닌 프리미티브는 건너뜁니다.`); continue; }
      const tex = textureOf(prim.material);
      if (!parts.has(tex)) parts.set(tex, { names: [], P: [], N: [], U: [], I: [] });
      const part = parts.get(tex);
      if (!part.names.includes(node.name)) part.names.push(node.name || `node${ni}`);
      const pos = accessor(prim.attributes.POSITION);
      const nor = prim.attributes.NORMAL !== undefined ? accessor(prim.attributes.NORMAL) : null;
      const uv = prim.attributes.TEXCOORD_0 !== undefined ? accessor(prim.attributes.TEXCOORD_0) : null;
      const count = pos.length / 3, base = part.P.length / 3;
      if (!nor) console.warn(`주의: ${node.name} 에 법선이 없어 위쪽 법선을 씁니다.`);
      for (let k = 0; k < count; k++) {
        const [x, y, z] = pos.slice(k * 3, k * 3 + 3);
        for (let i = 0; i < 3; i++) part.P.push(W[i] * x + W[4 + i] * y + W[8 + i] * z + W[12 + i]);
        const [a, b, c] = nor ? nor.slice(k * 3, k * 3 + 3) : [0, 1, 0];
        for (let i = 0; i < 3; i++) part.N.push(W[i] * a + W[4 + i] * b + W[8 + i] * c); // 균일 크기 가정
        part.U.push(uv ? uv[k * 2] : 0, uv ? uv[k * 2 + 1] : 0);
      }
      const idx = prim.indices !== undefined ? accessor(prim.indices) : [...Array(count).keys()];
      for (const i of idx) part.I.push(base + i);
      total += idx.length / 3;
    }
  }
  for (const c of node.children || []) visit(c, W);
}
const scene = G.scenes[G.scene ?? 0];
for (const ni of scene.nodes) visit(ni, I4);
if (!parts.size) throw new Error('메시가 없습니다.');

const out = [...parts].map(([texture, p]) => ({ name: p.names.join('+'), texture, pos: p.P, nor: p.N, uv: p.U, idx: p.I }));
const all = (f) => out.forEach(f);
if (yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  all(({ pos, nor }) => { for (const a of [pos, nor]) for (let i = 0; i < a.length; i += 3) { const x = a[i], z = a[i + 2]; a[i] = x * c + z * s; a[i + 2] = -x * s + z * c; } });
}
// 정규화: 바닥 y=0, 가운데 정렬(x·z), 목표 높이 (--keep-origin 이면 원본 원점 유지, 크기만 맞춤)
const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
all(({ pos }) => { for (let i = 0; i < pos.length; i += 3) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], pos[i + a]); mx[a] = Math.max(mx[a], pos[i + a]); } });
const s = targetH / (mx[1] - mn[1]);
const cx = keepOrigin ? 0 : (mn[0] + mx[0]) / 2, cz = keepOrigin ? 0 : (mn[2] + mx[2]) / 2;
const r = (v, d) => Math.round(v * d) / d;
all((p) => {
  const { pos, nor } = p;
  for (let i = 0; i < pos.length; i += 3) { pos[i] = (pos[i] - cx) * s; pos[i + 1] = (pos[i + 1] - (keepOrigin ? 0 : mn[1])) * s; pos[i + 2] = (pos[i + 2] - cz) * s; }
  for (let i = 0; i < nor.length; i += 3) { const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; }
  p.pos = pos.map((v) => r(v, 1e4)); p.nor = nor.map((v) => r(v, 1e3)); p.uv = p.uv.map((v) => r(v, 1e4));
});

fs.writeFileSync(outPath, JSON.stringify({ format: 'juru-mesh-2', source: path.basename(inPath), parts: out }));
const verts = out.reduce((a, p) => a + p.pos.length / 3, 0);
console.log(`GLB → ${outPath}: 파트 ${out.length}개, 꼭짓점 ${verts}, 삼각형 ${total}, 원본 크기 ${(mx[0] - mn[0]).toFixed(3)}×${(mx[1] - mn[1]).toFixed(3)}×${(mx[2] - mn[2]).toFixed(3)} → 높이 ${targetH}`);
for (const p of out) console.log(`  - ${p.name}: 삼각형 ${p.idx.length / 3}, 텍스처 ${p.texture || '(없음)'}`);
