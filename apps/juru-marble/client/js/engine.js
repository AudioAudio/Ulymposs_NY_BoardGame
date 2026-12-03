// 주루마블 경량 WebGL 3D 엔진 (외부 라이브러리 없음)
// - 씬 그래프(Node), 기본 도형, 정적 지오메트리 병합, 반구광+태양광+림라이트 카툰 셰이딩, 안개, 텍스처 아틀라스
// 추후 Three.js 로 이전하더라도 world/characters 의 "도형 조립" 코드는 그대로 옮길 수 있게 단순하게 유지합니다.

// ---------- 수학 ----------
export const M4 = {
  ident: () => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
  mul(a, b, out = new Float32Array(16)) {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      out[j * 4 + i] = a[i] * b[j * 4] + a[4 + i] * b[j * 4 + 1] + a[8 + i] * b[j * 4 + 2] + a[12 + i] * b[j * 4 + 3];
    }
    return out;
  },
  persp(fov, asp, n, f) {
    const t = 1 / Math.tan(fov / 2), m = new Float32Array(16);
    m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = (2 * f * n) / (n - f);
    return m;
  },
  lookAt(e, c, up = [0, 1, 0]) {
    let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2];
    let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
    let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
    l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
      -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
  },
  trs(p, r, s, out = new Float32Array(16)) {
    // 회전 순서: Y * X * Z
    const [rx, ry, rz] = r;
    const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
    const m00 = cy * cz + sy * sx * sz, m01 = -cy * sz + sy * sx * cz, m02 = sy * cx;
    const m10 = cx * sz, m11 = cx * cz, m12 = -sx;
    const m20 = -sy * cz + cy * sx * sz, m21 = sy * sz + cy * sx * cz, m22 = cy * cx;
    out[0] = m00 * s[0]; out[1] = m10 * s[0]; out[2] = m20 * s[0]; out[3] = 0;
    out[4] = m01 * s[1]; out[5] = m11 * s[1]; out[6] = m21 * s[1]; out[7] = 0;
    out[8] = m02 * s[2]; out[9] = m12 * s[2]; out[10] = m22 * s[2]; out[11] = 0;
    out[12] = p[0]; out[13] = p[1]; out[14] = p[2]; out[15] = 1;
    return out;
  },
  xform(m, v) {
    const [x, y, z] = v;
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, (m[2] * x + m[6] * y + m[10] * z + m[14]) / w, w];
  },
};
export const hex = (h) => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
export const lerp = (a, b, t) => a + (b - a) * t;

// ---------- 지오메트리 (pos3, normal3, uv2, color4 — color.a 는 흔들림 가중치) ----------
export class Geo {
  constructor(pos, nor, uv, idx) { this.pos = pos; this.nor = nor; this.uv = uv; this.idx = idx; }
}
export function geoBox(w = 1, h = 1, d = 1) {
  const x = w / 2, y = h / 2, z = d / 2;
  const F = [
    [[1, 0, 0], [[x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]]],
    [[-1, 0, 0], [[-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]]],
    [[0, 1, 0], [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]]],
    [[0, -1, 0], [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]]],
    [[0, 0, 1], [[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]]],
    [[0, 0, -1], [[x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]]],
  ];
  const pos = [], nor = [], uv = [], idx = [];
  F.forEach(([n, vs], f) => {
    vs.forEach((v) => { pos.push(...v); nor.push(...n); });
    uv.push(0, 1, 1, 1, 1, 0, 0, 0);
    const o = f * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  return new Geo(pos, nor, uv, idx);
}
export function geoSphere(r = 0.5, ws = 18, hs = 12) {
  const pos = [], nor = [], uv = [], idx = [];
  for (let j = 0; j <= hs; j++) {
    const v = j / hs, th = v * Math.PI;
    for (let i = 0; i <= ws; i++) {
      const u = i / ws, ph = u * Math.PI * 2;
      const nx = -Math.cos(ph) * Math.sin(th), ny = Math.cos(th), nz = Math.sin(ph) * Math.sin(th);
      pos.push(nx * r, ny * r, nz * r); nor.push(nx, ny, nz); uv.push(u, v);
    }
  }
  for (let j = 0; j < hs; j++) for (let i = 0; i < ws; i++) {
    const a = j * (ws + 1) + i, b = a + ws + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  return new Geo(pos, nor, uv, idx);
}
export function geoCyl(rt = 0.5, rb = 0.5, h = 1, seg = 18, caps = true) {
  const pos = [], nor = [], uv = [], idx = [];
  const slope = (rb - rt) / h;
  for (let j = 0; j <= 1; j++) {
    const y = j ? h / 2 : -h / 2, r = j ? rt : rb;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const nl = Math.hypot(1, slope);
      pos.push(c * r, y, s * r); nor.push(c / nl, slope / nl, s / nl); uv.push(i / seg, j);
    }
  }
  for (let i = 0; i < seg; i++) idx.push(i, i + seg + 1, i + 1, i + 1, i + seg + 1, i + seg + 2);
  if (caps) {
    for (const top of [1, 0]) {
      const y = top ? h / 2 : -h / 2, r = top ? rt : rb, ny = top ? 1 : -1;
      if (r <= 0) continue;
      const c0 = pos.length / 3;
      pos.push(0, y, 0); nor.push(0, ny, 0); uv.push(0.5, 0.5);
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2;
        pos.push(Math.cos(a) * r, y, Math.sin(a) * r); nor.push(0, ny, 0); uv.push(0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5);
      }
      for (let i = 0; i < seg; i++) top ? idx.push(c0, c0 + i + 2, c0 + i + 1) : idx.push(c0, c0 + i + 1, c0 + i + 2);
    }
  }
  return new Geo(pos, nor, uv, idx);
}
// 삼각형 목록 → 면 법선 지오메트리
export function geoTris(tris) {
  const pos = [], nor = [], uv = [], idx = [];
  for (const [a, b, c] of tris) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const o = pos.length / 3;
    for (const p of [a, b, c]) { pos.push(...p); nor.push(nx, ny, nz); uv.push(0, 0); }
    idx.push(o, o + 1, o + 2);
  }
  return new Geo(pos, nor, uv, idx);
}
// 한옥 기와지붕 (팔작지붕 느낌의 처마 곡선)
export function geoRoof(w, d, h, over = 0.5) {
  const W = w / 2 + over, D = d / 2 + over, r = Math.max(0.2, (w - d) / 2);
  const lift = 0.25;
  const a = [-W, lift, D], b = [W, lift, D], c = [W, lift, -D], e = [-W, lift, -D];
  const m = [-W * 0.92, 0, D * 0.55], n = [W * 0.92, 0, D * 0.55], o = [W * 0.92, 0, -D * 0.55], q = [-W * 0.92, 0, -D * 0.55];
  const t1 = [-r, h, 0], t2 = [r, h, 0];
  return geoTris([
    [a, b, t2], [a, t2, t1], [c, e, t1], [c, t1, t2], [b, c, t2], [e, a, t1],
    [m, n, b], [m, b, a], [o, q, e], [o, e, c], [n, o, c], [n, c, b], [q, m, a], [q, a, e],
    [m, q, o], [m, o, n],
  ]);
}

// ---------- 셰이더 ----------
const VS = `
attribute vec3 aPos; attribute vec3 aNor; attribute vec2 aUV; attribute vec4 aCol;
uniform mat4 uVP; uniform mat4 uM; uniform float uTime;
varying vec3 vN; varying vec3 vW; varying vec2 vUV; varying vec4 vC;
void main(){
  vec4 w = uM * vec4(aPos,1.0);
  if (aCol.a > 0.0) { float h = max(0.0, w.y); w.x += sin(uTime*1.6 + w.x*0.35 + w.z*0.25)*aCol.a*h*0.035; w.z += cos(uTime*1.3 + w.x*0.2)*aCol.a*h*0.02; }
  vW = w.xyz; vN = mat3(uM) * aNor; vUV = aUV; vC = aCol;
  gl_Position = uVP * w;
}`;
const FS = `
precision highp float;
varying vec3 vN; varying vec3 vW; varying vec2 vUV; varying vec4 vC;
uniform vec3 uColor; uniform vec3 uEmis; uniform float uAlpha; uniform float uUseTex; uniform sampler2D uTex;
uniform vec3 uSunDir; uniform vec3 uSun; uniform vec3 uSky; uniform vec3 uGround; uniform vec3 uFog; uniform vec2 uFogR;
uniform vec3 uEye; uniform float uMode; uniform float uTime; uniform float uGlow;
// mode 4 (soft-clay-v1, 캐릭터 전용 머티리얼) — 값은 머티리얼(mesh.clay)에서 옴
uniform vec3 uCSun, uCSky, uCGround, uCShadow, uCRim, uCSunDir, uCEnv;
uniform float uCMix, uCAmbK, uCSunK, uCToon, uCBands, uCTh, uCSoft, uCWrap, uCShadowS, uCRimK, uCRimP, uCRimLit, uCBright, uCSat;
// 헤어 마스크 보정 (캐릭터 전용, 지금은 써파이스토스 ver.2 만) — 마스크(흑백 PNG, 텍스처 2번)가 흰 곳의 최종 클레이 색을
// 밝기는 그대로 두고 색조만 헤어 팔레트(그림자→중간→하이라이트)로 바꿈. uHair = 0 이면 기존 식과 완전히 같음.
uniform float uHair, uHairDbg, uHairLift; uniform sampler2D uHairMask; uniform vec3 uHairS, uHairM, uHairH;
vec3 hairCorrect(vec3 c) {
  const vec3 W = vec3(0.299, 0.587, 0.114);
  float y = clamp(dot(c, W), 0.0, 1.0);
  y = clamp(y + uHairLift * smoothstep(0.65, 0.92, y), 0.0, 1.0); // 밝은 머리만 살짝 밝힘 (uHairLift 0 = 밝기 그대로)
  vec3 pal = mix(uHairS, uHairM, smoothstep(dot(uHairS, W), dot(uHairM, W), y));
  pal = mix(pal, uHairH, smoothstep(dot(uHairM, W), dot(uHairH, W), y));
  vec3 ch = pal - vec3(dot(pal, W));
  float k = 1.0;
  for (int i = 0; i < 3; i++) {
    if (ch[i] > 0.0) k = min(k, (1.0 - y) / ch[i]);
    if (ch[i] < 0.0) k = min(k, y / (-ch[i]));
  }
  return vec3(y) + ch * clamp(k, 0.0, 1.0);
}
vec3 softClay(vec3 base, vec3 n, vec3 v) { // ToonLab v1 fragment 와 같은 식 (docs/art/shader/soft-clay-v1)
  float lum = dot(base, vec3(0.299,0.587,0.114));
  base = mix(vec3(lum), base, uCSat) * uCBright;
  vec3 L = normalize(uCSunDir);
  float ndl = dot(n, L);
  float d = clamp((ndl + uCWrap) / (1.0 + uCWrap), 0.0, 1.0);
  float q = 0.0;
  for (int k = 0; k < 5; k++) { if (float(k) >= uCBands) break; float t = uCTh + float(k) * (1.0 - uCTh) / uCBands; q += smoothstep(t - uCSoft, t + uCSoft, d); }
  q /= uCBands;
  float dd = mix(d, q, uCToon);
  vec3 amb = mix(uCGround, uCSky, n.y*0.5 + 0.5);
  vec3 light = amb*uCAmbK + uCSun*uCSunK*dd + uCShadow*uCShadowS*(1.0 - dd)*0.6;
  float rim = pow(1.0 - max(dot(n, v), 0.0), uCRimP) * uCRimK;
  if (uCRimLit > 0.5) rim *= smoothstep(-0.2, 0.4, ndl);
  vec3 envC = (uCSun*0.5 + uCSky*0.5) / 0.9;
  vec3 lt = mix(vec3(dot(envC, vec3(0.299,0.587,0.114))), envC, 0.6);
  vec3 flatC = base * lt * (0.9 + 0.14*(ndl*0.5 + 0.5));
  vec3 clay = mix(flatC, base * light, uCMix) + rim*uCRim;
  if (uHair > 0.0) { float m = texture2D(uHairMask, vUV).r; if (m > 0.0) clay = mix(clay, hairCorrect(clay), clamp(m * uHair, 0.0, 1.0)); }
  return clay * uCEnv; // uCEnv: 낮 = 1, 밤 = 장면 밝기·색 비율
}
void main(){
  vec3 n = normalize(vN);
  vec3 base = uColor * vC.rgb;
  float a = uAlpha;
  if (uUseTex > 0.5) { vec4 t = texture2D(uTex, vUV); base = mix(base, t.rgb, t.a); }
  if (uMode > 0.5 && uMode < 1.5) { // 물
    float w = sin(vW.x*1.3 + uTime*1.7)*sin(vW.z*1.1 - uTime*1.3);
    base += vec3(0.10,0.14,0.16)*smoothstep(0.55,1.0,w);
  }
  float hemi = n.y*0.5+0.5;
  vec3 amb = mix(uGround, uSky, hemi);
  float d = max(dot(n, normalize(uSunDir)), 0.0);
  d = smoothstep(0.0, 0.35, d)*0.55 + d*0.45; // 살짝 툰 느낌
  vec3 v = normalize(uEye - vW);
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.18;
  vec3 col = base * (amb*0.62 + uSun*d*0.62) + rim*uSky;
  if (uMode > 1.5 && uMode < 2.5) col = mix(col, base*1.25 + vec3(0.25,0.18,0.05), uGlow);
  if (uMode > 2.5 && uMode < 3.5) { // 음영이 텍스처에 구워진 모델(외부 캐릭터): 거의 평면 조명 — 낮/밤 밝기만 따르고 형태 음영은 아주 약하게
    vec3 envC = (uSun*0.5 + uSky*0.5) / 0.9;            // 낮 ≈ 흰색 1.0, 밤 = 어둡고 푸른빛
    vec3 light = mix(vec3(dot(envC, vec3(0.299,0.587,0.114))), envC, 0.6);
    float wrap = dot(n, normalize(uSunDir))*0.5 + 0.5;
    col = base * light * (0.9 + 0.14*wrap) + rim*0.5*uSky;
  }
  if (uMode > 3.5) col = softClay(base, n, v);
  col += uEmis;
  float dist = length(uEye - vW);
  float f = clamp((dist - uFogR.x)/(uFogR.y - uFogR.x), 0.0, 1.0);
  col = mix(col, uFog, f*f*0.85);
  if (uHairDbg > 0.5) col = mix(col, vec3(1.0, 0.0, 1.0), 0.65 * texture2D(uHairMask, vUV).r); // ?hairmask=debug: 마스크 흰 곳 = 자홍
  gl_FragColor = vec4(col, a);
}`;

// ---------- 씬 노드 ----------
export class Node {
  constructor(mesh = null) {
    this.pos = [0, 0, 0]; this.rot = [0, 0, 0]; this.scale = [1, 1, 1];
    this.children = []; this.mesh = mesh; this.visible = true; this.world = M4.ident(); this.local = M4.ident(); this.parent = null;
  }
  add(...c) { for (const x of c) { x.parent = this; this.children.push(x); } return this; }
  remove(c) { this.children = this.children.filter((x) => x !== c); c.parent = null; }
  update(pw) {
    M4.trs(this.pos, this.rot, this.scale, this.local);
    if (pw) M4.mul(pw, this.local, this.world); else this.world.set(this.local);
    for (const c of this.children) c.update(this.world);
  }
  worldPos() { return [this.world[12], this.world[13], this.world[14]]; }
}

export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: true, alpha: false });
    if (!gl) throw new Error('WebGL을 사용할 수 없습니다.');
    this.gl = gl;
    this.u32 = !!gl.getExtension('OES_element_index_uint');
    this.prog = this.program(VS, FS);
    this.loc = {};
    for (const n of ['aPos', 'aNor', 'aUV', 'aCol']) this.loc[n] = gl.getAttribLocation(this.prog, n);
    for (const n of ['uVP', 'uM', 'uTime', 'uColor', 'uEmis', 'uAlpha', 'uUseTex', 'uTex', 'uSunDir', 'uSun', 'uSky', 'uGround', 'uFog', 'uFogR', 'uEye', 'uMode', 'uGlow',
      'uCSun', 'uCSky', 'uCGround', 'uCShadow', 'uCRim', 'uCSunDir', 'uCEnv', 'uCMix', 'uCAmbK', 'uCSunK', 'uCToon', 'uCBands', 'uCTh', 'uCSoft', 'uCWrap', 'uCShadowS', 'uCRimK', 'uCRimP', 'uCRimLit', 'uCBright', 'uCSat',
      'uHair', 'uHairDbg', 'uHairLift', 'uHairMask', 'uHairS', 'uHairM', 'uHairH']) this.loc[n] = gl.getUniformLocation(this.prog, n);
    this.root = new Node();
    this.cam = { pos: [0, 40, 50], target: [0, 0, 0], fov: 0.75 };
    this.env = { sunDir: [0.4, 0.9, 0.3], sun: hex('#FFF1D6'), sky: hex('#BFE3F5'), ground: hex('#C9B48A'), fog: hex('#CFEAF7'), fogR: [60, 140], glow: 0 };
    this.envDay = { sun: this.env.sun.slice(), sky: this.env.sky.slice() }; // 낮 기준 (mode 4 의 밤 보정용)
    this.time = 0;
    this.white = this.texFromCanvas(Object.assign(document.createElement('canvas'), { width: 1, height: 1 }));
    this.geoCache = new Map();
    this.drawList = [];
    this.resize();
  }
  program(vs, fs) {
    const gl = this.gl;
    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }
  texFromCanvas(c) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    const pow2 = (c.width & (c.width - 1)) === 0 && (c.height & (c.height - 1)) === 0;
    if (pow2) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
    else { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  }
  // 데이터 텍스처(헤어 마스크 등): 색공간 변환·프리멀티플라이 없음, NEAREST·CLAMP·밉맵 없음 → 텍셀 값을 그대로 읽음
  texData(img) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, img);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }
  // Geo → GPU 버퍼 (vertex colors 기본 흰색)
  upload(geo, colors = null) {
    const gl = this.gl;
    const n = geo.pos.length / 3;
    const data = new Float32Array(n * 12);
    for (let i = 0; i < n; i++) {
      data.set(geo.pos.slice(i * 3, i * 3 + 3), i * 12);
      data.set(geo.nor.slice(i * 3, i * 3 + 3), i * 12 + 3);
      data.set(geo.uv.slice(i * 2, i * 2 + 2), i * 12 + 6);
      if (colors) data.set(colors.slice(i * 4, i * 4 + 4), i * 12 + 8);
      else data.set([1, 1, 1, 0], i * 12 + 8);
    }
    const vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const ib = gl.createBuffer();
    const big = n > 65535;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, big ? new Uint32Array(geo.idx) : new Uint16Array(geo.idx), gl.STATIC_DRAW);
    return { vb, ib, count: geo.idx.length, type: big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT };
  }
  // 자주 쓰는 도형 캐시
  shape(key, make) {
    if (!this.geoCache.has(key)) this.geoCache.set(key, this.upload(make()));
    return this.geoCache.get(key);
  }
  mesh(gpu, color = '#ffffff', opts = {}) {
    opts = opts || {};
    return new Node({ gpu, color: typeof color === 'string' ? hex(color) : color, emis: opts.emis || [0, 0, 0], alpha: opts.alpha ?? 1, tex: opts.tex || null, mode: opts.mode || 0, clay: opts.clay || null, hair: opts.hair || null });
  }
  sphere(r, color, o) { const n = this.mesh(this.shape('sph', () => geoSphere(0.5)), color, o); n.scale = [r * 2, r * 2, r * 2]; return n; }
  box(w, h, d, color, o) { const n = this.mesh(this.shape('box', () => geoBox(1, 1, 1)), color, o); n.scale = [w, h, d]; return n; }
  cyl(rt, rb, h, color, o, seg = 18) { const n = this.mesh(this.shape(`cyl${rt},${rb},${seg}`, () => geoCyl(rt, rb, 1, seg)), color, o); n.scale = [1, h, 1]; return n; }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(this.canvas.clientWidth * dpr), h = Math.floor(this.canvas.clientHeight * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
  }
  viewProj() {
    const asp = this.canvas.width / Math.max(1, this.canvas.height);
    return M4.mul(M4.persp(this.cam.fov, asp, 0.3, 400), M4.lookAt(this.cam.pos, this.cam.target));
  }
  // 3D → 화면 좌표(CSS px)
  project(p) {
    const v = M4.xform(this.vp || this.viewProj(), p);
    if (v[3] <= 0) return null;
    return { x: (v[0] * 0.5 + 0.5) * this.canvas.clientWidth, y: (-v[1] * 0.5 + 0.5) * this.canvas.clientHeight, z: v[2] };
  }
  collect(node, out) {
    if (!node.visible) return;
    if (node.mesh) out.push(node);
    for (const c of node.children) this.collect(c, out);
  }
  // mode 4 머티리얼 값 → uniform. 빛 방향은 캐릭터 기준(모델 회전을 따라감): 실험실처럼 늘 같은 쪽에서 비춤
  setClay(c, world) {
    const gl = this.gl, L = this.loc;
    if (!c._u) {
      const h = (x) => hex(x), az = c.sunAz * Math.PI / 180, el = c.sunEl * Math.PI / 180;
      c._u = { sun: h(c.sun), sky: h(c.sky), ground: h(c.ground), shadow: h(c.shadowColor), rim: h(c.rimColor), dir: [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)] };
    }
    const u = c._u, [x, y, z] = u.dir;
    const wd = [world[0] * x + world[4] * y + world[8] * z, world[1] * x + world[5] * y + world[9] * z, world[2] * x + world[6] * y + world[10] * z];
    gl.uniform3fv(L.uCSunDir, wd); gl.uniform3fv(L.uCSun, u.sun); gl.uniform3fv(L.uCSky, u.sky); gl.uniform3fv(L.uCGround, u.ground);
    gl.uniform3fv(L.uCShadow, u.shadow); gl.uniform3fv(L.uCRim, u.rim);
    gl.uniform1f(L.uCMix, c.shadingMix); gl.uniform1f(L.uCAmbK, c.ambK); gl.uniform1f(L.uCSunK, c.sunK); gl.uniform1f(L.uCToon, c.toonAmt);
    gl.uniform1f(L.uCBands, c.bands); gl.uniform1f(L.uCTh, c.th); gl.uniform1f(L.uCSoft, c.soft); gl.uniform1f(L.uCWrap, c.wrap);
    gl.uniform1f(L.uCShadowS, c.shadowStr); gl.uniform1f(L.uCRimK, c.rimK); gl.uniform1f(L.uCRimP, c.rimPow); gl.uniform1f(L.uCRimLit, c.rimLitOnly ? 1 : 0);
    gl.uniform1f(L.uCBright, c.texBright); gl.uniform1f(L.uCSat, c.texSat);
  }
  render(statics = []) {
    const gl = this.gl, L = this.loc, E = this.env;
    this.resize();
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(...E.fog, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.useProgram(this.prog);
    this.root.update(null);
    this.vp = this.viewProj();
    gl.uniformMatrix4fv(L.uVP, false, this.vp);
    gl.uniform1f(L.uTime, this.time);
    gl.uniform3fv(L.uSunDir, E.sunDir); gl.uniform3fv(L.uSun, E.sun); gl.uniform3fv(L.uSky, E.sky); gl.uniform3fv(L.uGround, E.ground);
    gl.uniform3fv(L.uFog, E.fog); gl.uniform2fv(L.uFogR, E.fogR); gl.uniform3fv(L.uEye, this.cam.pos); gl.uniform1f(L.uGlow, E.glow);
    gl.uniform1i(L.uTex, 0); gl.uniform1i(L.uHairMask, 1);
    // mode 4: 낮/밤 정책은 그대로 따르도록, 지금 장면 빛을 낮 기준과 비교한 비율을 곱함 (mode 3 과 같은 밝기·색 계산)
    const envLt = (sun, sky) => { const c = [0, 1, 2].map((i) => (sun[i] * 0.5 + sky[i] * 0.5) / 0.9); const l = c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114; return c.map((x) => l + (x - l) * 0.6); };
    const nowLt = envLt(E.sun, E.sky), dayLt = envLt(this.envDay.sun, this.envDay.sky);
    gl.uniform3fv(L.uCEnv, nowLt.map((x, i) => x / dayLt[i]));
    const list = [];
    this.collect(this.root, list);
    const ident = M4.ident();
    const opaque = [], trans = [];
    for (const s of statics) (s.alpha < 1 ? trans : opaque).push({ mesh: s, world: ident, static: true });
    for (const n of list) (n.mesh.alpha < 1 ? trans : opaque).push({ mesh: n.mesh, world: n.world });
    const draw = (it) => {
      const m = it.mesh;
      gl.uniformMatrix4fv(L.uM, false, it.world);
      gl.uniform3fv(L.uColor, m.color || [1, 1, 1]);
      gl.uniform3fv(L.uEmis, m.emis || [0, 0, 0]);
      gl.uniform1f(L.uAlpha, m.alpha ?? 1);
      gl.uniform1f(L.uMode, m.mode || 0);
      if (m.clay) this.setClay(m.clay, it.world);
      // 헤어 마스크: 마스크가 준비된 메시만 켬. 그 외에는 매번 끄고 1번 유닛을 흰 1×1 로 되돌려 다른 메시로 새지 않게 함
      const hr = m.hair && m.hair.tex && m.mode === 4 ? m.hair : null;
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, hr ? hr.tex : this.white);
      gl.uniform1f(L.uHair, hr && !hr.off ? hr.strength : 0);
      gl.uniform1f(L.uHairDbg, hr && hr.debug ? 1 : 0);
      if (hr) { gl.uniform3fv(L.uHairS, hr.s); gl.uniform3fv(L.uHairM, hr.m); gl.uniform3fv(L.uHairH, hr.h); gl.uniform1f(L.uHairLift, hr.lift || 0); }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, m.tex || this.white);
      gl.uniform1f(L.uUseTex, m.tex ? 1 : 0);
      const g = m.gpu;
      gl.bindBuffer(gl.ARRAY_BUFFER, g.vb);
      const st = 48;
      gl.enableVertexAttribArray(L.aPos); gl.vertexAttribPointer(L.aPos, 3, gl.FLOAT, false, st, 0);
      gl.enableVertexAttribArray(L.aNor); gl.vertexAttribPointer(L.aNor, 3, gl.FLOAT, false, st, 12);
      gl.enableVertexAttribArray(L.aUV); gl.vertexAttribPointer(L.aUV, 2, gl.FLOAT, false, st, 24);
      gl.enableVertexAttribArray(L.aCol); gl.vertexAttribPointer(L.aCol, 4, gl.FLOAT, false, st, 32);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib);
      gl.drawElements(gl.TRIANGLES, g.count, g.type, 0);
    };
    for (const it of opaque) draw(it);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    const eye = this.cam.pos;
    trans.sort((a, b) => Math.hypot(b.world[12] - eye[0], b.world[14] - eye[2]) - Math.hypot(a.world[12] - eye[0], a.world[14] - eye[2]));
    for (const it of trans) draw(it);
    gl.depthMask(true); gl.disable(gl.BLEND);
  }
}

// 정적 오브젝트를 큰 버퍼로 병합 (드로우콜 절감) — color.a 로 바람 흔들림 가중치 지정
export class StaticBatch {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; this.chunks = []; }
  add(geo, matrix, color, sway = 0) {
    const n = geo.pos.length / 3;
    if (this.pos.length / 3 + n > 60000) this.flush();
    const o = this.pos.length / 3;
    const c = typeof color === 'string' ? hex(color) : color;
    for (let i = 0; i < n; i++) {
      const p = M4.xform(matrix, [geo.pos[i * 3], geo.pos[i * 3 + 1], geo.pos[i * 3 + 2]]);
      this.pos.push(p[0], p[1], p[2]);
      const nx = geo.nor[i * 3], ny = geo.nor[i * 3 + 1], nz = geo.nor[i * 3 + 2];
      let tx = matrix[0] * nx + matrix[4] * ny + matrix[8] * nz, ty = matrix[1] * nx + matrix[5] * ny + matrix[9] * nz, tz = matrix[2] * nx + matrix[6] * ny + matrix[10] * nz;
      const l = Math.hypot(tx, ty, tz) || 1;
      this.nor.push(tx / l, ty / l, tz / l);
      this.uv.push(geo.uv[i * 2], geo.uv[i * 2 + 1]);
      this.col.push(c[0], c[1], c[2], sway);
    }
    for (const k of geo.idx) this.idx.push(k + o);
  }
  flush() {
    if (!this.idx.length) return;
    this.chunks.push({ geo: new Geo(this.pos, this.nor, this.uv, this.idx), col: this.col });
    this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = [];
  }
  build(engine, opts = {}) {
    this.flush();
    return this.chunks.map((c) => ({ gpu: engine.upload(c.geo, c.col), color: [1, 1, 1], emis: [0, 0, 0], alpha: opts.alpha ?? 1, tex: opts.tex || null, mode: opts.mode || 0 }));
  }
}
