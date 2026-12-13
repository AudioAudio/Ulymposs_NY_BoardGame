// SD 동물 캐릭터 (한복) — 도형 조립식. 각 캐릭터는 Character 인터페이스(root, setAnim, update)를 따르므로
// 외부 모델: shared/defs.js 의 modelUrl (loadExternalModel 참고). 완전히 다른 모델로 교체할 때는 같은 인터페이스를 구현하는 클래스를 만들어 createCharacter 에서 반환하면 됩니다.
import { Node, Geo, hex } from './engine.js';
import { CHARACTERS } from '/shared/defs.js';
import { CHARACTER_SHADERS, CHARACTER_HAIRMASKS } from './shaders/soft-clay-v1.js';

const SPECIES = {
  cat: { ears: 'cat', fur: '#F7A8C4', inner: '#FFE0EC', muzzle: '#FFF3F7' },
  dog: { ears: 'dog', fur: '#F3DDB8', inner: '#C89A6A', muzzle: '#FFF6E6' },
  rabbit: { ears: 'rabbit', fur: '#FFFFFF', inner: '#FFC9DA', muzzle: '#FFFFFF' },
  bear: { ears: 'bear', fur: '#B9875A', inner: '#8A5E3B', muzzle: '#E9CFA9' },
  hamster: { ears: 'hamster', fur: '#F4C98F', inner: '#FFB8B8', muzzle: '#FFF5E6' },
  jeuls: { ears: 'none', fur: '#FFE3C8', inner: '#FFE3C8', muzzle: '#FFE3C8' }, // 사람 캐릭터 — 3D 모델을 못 불러올 때만 보이는 대체 도형
  sseopaistos: { ears: 'none', fur: '#FFE3D2', inner: '#FFE3D2', muzzle: '#FFE3D2' }, // 사람 캐릭터 — 3D 모델을 못 불러올 때만 보이는 대체 도형
  sseopaistos_v2: { ears: 'none', fur: '#FFE3D2', inner: '#FFE3D2', muzzle: '#FFE3D2' }, // 사람 캐릭터 — 3D 모델을 못 불러올 때만 보이는 대체 도형
  mugares: { ears: 'none', fur: '#FFE3D2', inner: '#FFE3D2', muzzle: '#FFE3D2' }, // 사람 캐릭터 — 3D 모델을 못 불러올 때만 보이는 대체 도형
  artemisjeong: { ears: 'none', fur: '#FFE3D2', inner: '#FFE3D2', muzzle: '#FFE3D2' }, // 사람 캐릭터 — 3D 모델을 못 불러올 때만 보이는 대체 도형
  poserkidon: { ears: 'none', fur: '#FFE3D2', inner: '#FFE3D2', muzzle: '#FFE3D2' }, // 사람 캐릭터 — 3D 모델을 못 불러올 때만 보이는 대체 도형
  enjunisos: { ears: 'none', fur: '#FFE3D2', inner: '#FFE3D2', muzzle: '#FFE3D2' }, // 사람 캐릭터 — 3D 모델을 못 불러올 때만 보이는 대체 도형
  aphrodope: { ears: 'none', fur: '#FFE3D2', inner: '#FFE3D2', muzzle: '#FFE3D2' }, // 사람 캐릭터 — 3D 모델을 못 불러올 때만 보이는 대체 도형
  aphrodope_v2: { ears: 'none', fur: '#FFE3D2', inner: '#FFE3D2', muzzle: '#FFE3D2' }, // 사람 캐릭터 — 3D 모델을 못 불러올 때만 보이는 대체 도형
  menheragong: { ears: 'none', fur: '#FFE3D2', inner: '#FFE3D2', muzzle: '#FFE3D2' }, // 사람 캐릭터 — 3D 모델을 못 불러올 때만 보이는 대체 도형
  menheragong_c02: { ears: 'none', fur: '#FFE3D2', inner: '#FFE3D2', muzzle: '#FFE3D2' }, // 사람 캐릭터 — 3D 모델을 못 불러올 때만 보이는 대체 도형
  athenayul: { ears: 'none', fur: '#FFE3D2', inner: '#FFE3D2', muzzle: '#FFE3D2' }, // 사람 캐릭터 — 3D 모델을 못 불러올 때만 보이는 대체 도형
  chaemeter: { ears: 'none', fur: '#FFE3D2', inner: '#FFE3D2', muzzle: '#FFE3D2' }, // 사람 캐릭터 — 3D 모델을 못 불러올 때만 보이는 대체 도형
  yupolon: { ears: 'none', fur: '#FFE3D2', inner: '#FFE3D2', muzzle: '#FFE3D2' }, // 사람 캐릭터 — 3D 모델을 못 불러올 때만 보이는 대체 도형
};

export const NPCS = {
  innkeeper: { name: '주막 주모', fur: '#C9C4BD', ears: 'bear', inner: '#8B8580', muzzle: '#F2EEE8', hanbok: '#FFF1D6', skirt: '#EB7771', apron: true },
  merchant: { name: '저잣거리 상인', fur: '#F09A4A', ears: 'cat', inner: '#FFF1D6', muzzle: '#FFF6EA', hanbok: '#ACCF8C', skirt: '#C49365', hat: 'gat' },
  dokkaebi: { name: '도깨비', fur: '#6EA8E8', ears: 'none', muzzle: '#9CC6F2', hanbok: '#F4CD62', skirt: '#E5484D', horn: true, club: true, scale: 1.15 },
  sansin: { name: '산신령', fur: '#FFE4C8', ears: 'none', muzzle: '#FFE4C8', hanbok: '#FFFFFF', skirt: '#DDE7F0', beard: true, staff: true, hat: 'topknot', scale: 1.2 },
};

export function buildCreature(E, spec) {
  const root = new Node();
  const body = new Node();
  root.add(body);
  const P = {};
  const add = (parent, n, pos, scale, rot) => { if (pos) n.pos = pos; if (scale) n.scale = n.scale.map((v, i) => v * scale[i]); if (rot) n.rot = rot; parent.add(n); return n; };

  // 다리/발
  P.footL = add(body, E.sphere(0.5, spec.fur), [-0.16, 0.08, 0.05], [0.26, 0.18, 0.32]);
  P.footR = add(body, E.sphere(0.5, spec.fur), [0.16, 0.08, 0.05], [0.26, 0.18, 0.32]);
  // 치마/바지 (한복 하의)
  add(body, E.cyl(0.3, 0.52, 0.62, spec.skirt), [0, 0.42, 0]);
  // 저고리
  add(body, E.sphere(0.5, spec.hanbok), [0, 0.8, 0], [0.85, 0.62, 0.75]);
  add(body, E.box(0.1, 0.2, 0.05, spec.accent || '#EB7771'), [0.08, 0.78, 0.27], null, [0, 0, -0.3]); // 고름
  add(body, E.box(0.06, 0.16, 0.05, spec.accent || '#EB7771'), [0.03, 0.72, 0.27], null, [0, 0, 0.25]);
  if (spec.apron) add(body, E.box(0.42, 0.42, 0.04, '#FFFFFF'), [0, 0.5, 0.42], null, [-0.25, 0, 0]);
  // 팔 (피벗)
  P.armL = add(body, new Node(), [-0.36, 0.9, 0]);
  P.armR = add(body, new Node(), [0.36, 0.9, 0]);
  for (const [arm, s] of [[P.armL, -1], [P.armR, 1]]) {
    add(arm, E.sphere(0.12, spec.hanbok), [0.06 * s, -0.16, 0], [1, 1.5, 1]);
    add(arm, E.sphere(0.09, spec.fur), [0.08 * s, -0.34, 0]);
  }
  if (spec.club) add(P.armR, E.cyl(0.12, 0.06, 0.7, '#8B5A2B'), [0.12, -0.55, 0.15], null, [0.5, 0, 0]);
  if (spec.staff) add(P.armR, E.cyl(0.04, 0.04, 1.7, '#8B5A2B'), [0.1, -0.35, 0.05]);
  // 머리
  P.head = add(body, new Node(), [0, 1.3, 0]);
  const H = P.head;
  P.headMesh = add(H, E.sphere(0.5, spec.fur), [0, 0, 0], [1.08, 0.96, 1]);
  add(H, E.sphere(0.2, spec.muzzle), [0, -0.12, 0.36], [1.3, 0.85, 0.8]);
  for (const s of [-1, 1]) {
    add(H, E.sphere(0.075, '#2B2230'), [0.18 * s, 0.04, 0.44], [1, 1.25, 0.7]);
    add(H, E.sphere(0.025, '#FFFFFF'), [0.17 * s + 0.02, 0.08, 0.5]);
    add(H, E.sphere(0.075, '#FF9AA8', { alpha: 0.55 }), [0.3 * s, -0.12, 0.38], [1.2, 0.7, 0.5]);
  }
  add(H, E.sphere(0.045, '#5A3A3A'), [0, -0.06, 0.53]);
  P.mouth = add(H, E.sphere(0.04, '#7A3A3A'), [0, -0.19, 0.48], [1.4, 0.5, 0.5]);
  const ear = (pos, scale, rot, col) => add(H, E.sphere(0.5, col), pos, scale, rot);
  switch (spec.ears) {
    case 'cat':
      for (const s of [-1, 1]) {
        add(H, E.cyl(0, 0.17, 0.36, spec.fur, null, 4), [0.27 * s, 0.46, 0], null, [0, Math.PI / 4, -0.35 * s]);
        add(H, E.cyl(0, 0.1, 0.24, spec.inner, null, 4), [0.26 * s, 0.45, 0.06], null, [0, Math.PI / 4, -0.35 * s]);
      }
      break;
    case 'dog': for (const s of [-1, 1]) ear([0.5 * s, 0.0, -0.02], [0.26, 0.55, 0.16], [0, 0, 0.35 * s], spec.inner); break;
    case 'rabbit':
      for (const s of [-1, 1]) {
        ear([0.17 * s, 0.75, -0.02], [0.26, 0.85, 0.16], [0, 0, -0.12 * s], spec.fur);
        ear([0.17 * s, 0.73, 0.05], [0.13, 0.62, 0.08], [0, 0, -0.12 * s], spec.inner);
      }
      break;
    case 'bear': for (const s of [-1, 1]) { ear([0.34 * s, 0.4, 0], [0.3, 0.3, 0.2], null, spec.fur); ear([0.34 * s, 0.4, 0.06], [0.16, 0.16, 0.1], null, spec.inner); } break;
    case 'hamster':
      for (const s of [-1, 1]) { ear([0.3 * s, 0.4, 0], [0.22, 0.22, 0.12], null, spec.inner); add(H, E.sphere(0.2, spec.muzzle), [0.33 * s, -0.12, 0.2]); }
      break;
    default: break;
  }
  if (spec.horn) add(H, E.cyl(0, 0.12, 0.36, '#F4CD62'), [0, 0.58, 0]);
  if (spec.beard) add(H, E.cyl(0.22, 0.02, 0.6, '#FFFFFF'), [0, -0.45, 0.32], null, [0.2, 0, 0]);
  if (spec.hat === 'gat') {
    add(H, E.cyl(0.62, 0.62, 0.03, '#2B2230'), [0, 0.38, 0]);
    add(H, E.cyl(0.2, 0.24, 0.34, '#2B2230'), [0, 0.55, 0]);
  }
  if (spec.hat === 'topknot') add(H, E.sphere(0.13, '#DDDDDD'), [0, 0.5, -0.05]);
  // 그림자
  P.shadow = add(root, E.cyl(0.5, 0.5, 0.01, '#000000', { alpha: 0.22 }), [0, 0.03, 0]);
  const sc = spec.scale || 1;
  body.scale = [sc, sc, sc];
  P.body = body;
  return { root, P };
}

export class Character {
  constructor(E, charId, opts = {}) {
    const def = CHARACTERS[charId] || CHARACTERS.cat;
    const sp = SPECIES[charId] || SPECIES.cat;
    const spec = { ...sp, hanbok: def.hanbok, skirt: def.skirt, accent: def.accent, ...opts };
    const { root, P } = buildCreature(E, spec);
    this.E = E; this.root = root; this.P = P; this.charId = charId;
    this.anim = 'idle'; this.animT = 0; this.animDur = 0; this.walking = false; this.phase = Math.random() * 6;
    this.tears = [];
    this.crown = null;
    if (def.modelUrl) loadExternalModel(def.modelUrl, this); // 외부 모델 연결부
  }
  setAnim(name, dur = 1.5) { this.anim = name; this.animT = 0; this.animDur = dur; }
  setCrown(on) {
    if (on && !this.crown) {
      const c = new Node();
      c.add(Object.assign(this.E.cyl(0.32, 0.28, 0.22, '#F4CD62', { emis: [0.2, 0.15, 0] }), { pos: [0, 0, 0] }));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        c.add(Object.assign(this.E.cyl(0, 0.08, 0.22, '#F4CD62', { emis: [0.2, 0.15, 0] }, 6), { pos: [Math.cos(a) * 0.27, 0.2, Math.sin(a) * 0.27] }));
        c.add(Object.assign(this.E.sphere(0.05, '#E5484D'), { pos: [Math.cos(a) * 0.3, 0.02, Math.sin(a) * 0.3] }));
      }
      c.pos = [0, 0.55, 0];
      this.P.head.add(c);
      this.crown = c;
    } else if (!on && this.crown) { this.P.head.remove(this.crown); this.crown = null; }
  }
  update(dt, t) {
    const P = this.P;
    this.animT += dt;
    if (this.animDur && this.animT > this.animDur && this.anim !== 'sit') this.anim = 'idle';
    const a = this.anim, k = this.animT;
    // 기본값
    let by = 0, bry = 0, brx = 0, brz = 0, hx = 0, hz = 0, al = 0.15, ar = -0.15, alx = 0, arx = 0, sq = 1;
    const ph = t * 2 + this.phase;
    by = Math.abs(Math.sin(ph)) * 0.03;
    sq = 1 + Math.sin(ph * 2) * 0.015;
    if (this.walking) {
      const w = t * 14;
      by = Math.abs(Math.sin(w)) * 0.28;
      alx = Math.sin(w) * 0.8; arx = -alx;
      sq = 1 - Math.abs(Math.cos(w)) * 0.06;
    }
    switch (a) {
      case 'dice': by = Math.max(0, Math.sin(Math.min(k, 0.6) * Math.PI / 0.6)) * 0.8; al = 2.6; ar = -2.6; break;
      case 'jump': case 'coin': by = Math.max(0, Math.sin(k * Math.PI * 2.2)) * 0.6; al = 2.2; ar = -2.2; break;
      case 'joy': case 'win':
        by = Math.abs(Math.sin(k * 7)) * 0.6; al = 2.6 + Math.sin(k * 14) * 0.3; ar = -al; bry = a === 'win' ? 0 : Math.sin(k * 3) * 0.5; break;
      case 'sad': case 'lose': case 'coinLoss': hx = 0.45; al = 0.05; ar = -0.05; by = 0; sq = 0.95; break;
      case 'cry':
        hx = 0.4; al = 0.6; ar = -0.6; alx = -1.2; arx = -1.2; by = Math.abs(Math.sin(k * 10)) * 0.04;
        if (Math.random() < dt * 8) this.spawnTear();
        break;
      case 'angry': hz = Math.sin(k * 30) * 0.12; brz = Math.sin(k * 25) * 0.05; al = 0.9; ar = -0.9; alx = -0.6; arx = -0.6; break;
      case 'panic': brz = Math.sin(k * 22) * 0.18; al = 2 + Math.sin(k * 20); ar = -2 - Math.sin(k * 20 + 1); by = Math.abs(Math.sin(k * 12)) * 0.3; break;
      case 'fall': brx = Math.min(1.4, k * 5) * (k < 1 ? 1 : Math.max(0, 1 - (k - 1) * 2)); break;
      case 'sit': by = -0.25; alx = -0.6; arx = -0.6; al = 0.3; ar = -0.3; break;
      default: break;
    }
    P.body.pos[1] = by;
    P.body.rot = [brx, bry, brz];
    const s = P.body.scale[0];
    P.body.scale[1] = s * sq;
    P.head.rot = [hx, 0, hz];
    P.armL.rot = [alx, 0, -al]; P.armR.rot = [arx, 0, -ar];
    P.headMesh.mesh.emis = a === 'angry' ? [0.25 * (0.5 + 0.5 * Math.sin(k * 20)), 0, 0] : [0, 0, 0];
    for (const tr of this.tears) { tr.v -= 9 * dt; tr.n.pos[1] += tr.v * dt; tr.n.pos[0] += tr.vx * dt; tr.life -= dt; }
    this.tears = this.tears.filter((tr) => { if (tr.life <= 0) { this.P.head.remove(tr.n); return false; } return true; });
  }
  spawnTear() {
    const s = Math.random() < 0.5 ? -1 : 1;
    const n = this.E.sphere(0.05, '#7CC8EE');
    n.pos = [0.2 * s, -0.02, 0.45];
    this.P.head.add(n);
    this.tears.push({ n, v: 1.2, vx: 0.8 * s, life: 0.5 });
  }
}

// 외부 3D 모델 연결부 — tools/fbx-to-mesh.js 로 변환한 경량 메시(JSON, juru-mesh-1) + 텍스처를 불러와
// 도형 몸체 대신 보여 줍니다. 정적 메시라 몸 전체 동작(통통 튀기·기울기·눌림·회전)만 보이고 팔·머리 개별 동작은 없습니다.
// 불러오기에 실패하면 기본 도형 캐릭터를 그대로 씁니다.
const modelCache = new WeakMap(); // Engine → Map(url → Promise<[{gpu, tex}]>)
function loadImage(src) {
  const img = new Image();
  img.src = src;
  return img.decode().then(() => img);
}
function fetchModel(E, url) {
  let m = modelCache.get(E);
  if (!m) { m = new Map(); modelCache.set(E, m); }
  if (!m.has(url)) {
    m.set(url, (async () => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const d = await res.json();
      // juru-mesh-1: 메시 1개 / juru-mesh-2: 파트(텍스처별) 여러 개
      const parts = d.format === 'juru-mesh-2' ? d.parts : d.format === 'juru-mesh-1' ? [d] : null;
      if (!parts) throw new Error('지원하지 않는 모델 형식');
      const base = new URL(url, location.href);
      return Promise.all(parts.map(async (p) => ({
        gpu: E.upload(new Geo(p.pos, p.nor, p.uv, p.idx)),
        tex: p.texture ? E.texFromCanvas(await loadImage(new URL(p.texture, base).href)) : null,
      })));
    })());
  }
  return m.get(url);
}
function shaderOff() { try { return new URLSearchParams(location.search).get('shader') === 'flat'; } catch { return false; } }
function hairMaskParam() { try { return new URLSearchParams(location.search).get('hairmask') || ''; } catch { return ''; } }
// 헤어 마스크(데이터 텍스처)는 엔진마다 1번만 불러옴. 실패하면 null → 보정 꺼짐(기존 출력)
const maskCache = new WeakMap();
function fetchHairMask(E, url) {
  let m = maskCache.get(E);
  if (!m) { m = new Map(); maskCache.set(E, m); }
  if (!m.has(url)) m.set(url, loadImage(url).then((img) => E.texData(img)).catch((e) => { console.warn('[주루마블] 헤어 마스크를 불러오지 못해 보정 없이 그립니다:', url, e.message); return null; }));
  return m.get(url);
}
export function loadExternalModel(url, ch) {
  fetchModel(ch.E, url).then((parts) => {
    const hide = (n) => { if (n.mesh) n.visible = false; n.children.forEach(hide); };
    hide(ch.P.body);
    const model = new Node();
    // mode 3 = 거의 평면 조명 (음영이 텍스처에 이미 구워져 있어 엔진 음영을 또 얹으면 어둡고 진해 보임)
    // 캐릭터 전용 셰이더(CHARACTER_SHADERS, 예: 토끼 soft-clay-v1 = mode 4)가 있으면 그것, 없으면 평면 조명 mode 3.
    // 비교·복원용: 주소에 ?shader=flat 을 붙이면 전용 셰이더를 끄고 mode 3 으로 그립니다.
    const clay = shaderOff() ? null : (ch.clayPreset !== undefined ? ch.clayPreset : CHARACTER_SHADERS[ch.charId]) || null;
    const meshes = parts.map(({ gpu, tex }) => ch.E.mesh(gpu, '#ffffff', { tex, mode: ch.flatModel === false ? 0 : clay ? 4 : 3, clay }));
    // 헤어 마스크 보정: 전용 셰이더(mode 4)일 때만. ?hairmask=off 로 끄고 ?hairmask=debug 로 마스크를 자홍색으로 표시
    const hm = clay && ch.flatModel !== false ? CHARACTER_HAIRMASKS[ch.charId] : null;
    const hp = hairMaskParam();
    if (hm && hp !== 'off') {
      const hair = { tex: null, strength: hm.strength, s: hex(hm.shadow), m: hex(hm.mid), h: hex(hm.hi), lift: hm.lift || 0, debug: hp === 'debug', off: false };
      for (const n of meshes) n.mesh.hair = hair;
      fetchHairMask(ch.E, new URL(hm.url, location.href).href).then((t) => { hair.tex = t; });
    }
    model.add(...meshes);
    ch.P.body.add(model);
    // 화내기 붉은 빛은 모델 전체에 (update 가 P.headMesh.mesh.emis 를 바꾸면 모든 파트가 같은 값을 쓰도록)
    const emis = [0, 0, 0];
    for (const n of meshes) n.mesh.emis = emis;
    ch.P.headMesh = { mesh: { set emis(v) { emis[0] = v[0]; emis[1] = v[1]; emis[2] = v[2]; } } };
    ch.P.model = model;
  }).catch((e) => console.warn('[주루마블] 외부 모델을 불러오지 못해 기본 도형 캐릭터를 사용합니다:', url, e.message));
}

export function portraitColors(charId) { const d = CHARACTERS[charId] || CHARACTERS.cat; const s = SPECIES[charId] || SPECIES.cat; return { ...d, ...s }; }
export { hex };
