// (테스트용) 캐릭터 모델 보기 — 시작 화면의 "🧪 테스트 메뉴"에서 엽니다.
// 게임과 같은 3D 장면·조명(낮/밤)·캐릭터 셰이더(Soft Clay 프리셋)로 등록된 캐릭터를 돌려 보고 확대할 수 있습니다.
// 서버와 상관없는 화면 전용 기능이라 게임 진행에는 영향이 없습니다. 빼려면 이 파일과 ui.js 의 테스트 메뉴 부분을 지우면 됩니다.
import { Character } from './characters.js';
import { CHARACTERS, CHARACTER_IDS } from '/shared/defs.js';
import { CHARACTER_SHADERS } from './shaders/soft-clay-v1.js';
import { portrait, esc } from './ui.js';

const $ = (s, r = document) => r.querySelector(s);
const TRI_BUDGET = 8000; // docs/art/ASSET_BUDGET.md 캐릭터 1명 상한
const ANIMS = [['idle', '대기'], ['walk', '걷기'], ['jump', '점프'], ['joy', '기쁨'], ['win', '우승'], ['sad', '슬픔'], ['cry', '울기'], ['angry', '화남'], ['panic', '당황'], ['sit', '앉기']];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class ModelViewer {
  constructor(app) {
    this.app = app;
    this.on = false;
    this.chars = []; // { id, ch, pos }
    this.v = { charId: CHARACTER_IDS[0], all: false, night: false, flat: false, spin: false, anim: 'idle', showHidden: false, bg: true };
    this.cam = { yaw: 0, pitch: 0.12, dist: 5.5, h: 1.0 };
    this.info = new Map(); // url → { tris, parts, h, kb }
    this.bindInput();
  }
  // 캐릭터를 세울 자리: 출발 칸(게임에서 말이 서는 높이). 정면 = 게임 카메라가 그 칸을 보는 방향
  base() { const st = this.app.world.nodePos(1); return [st[0], st[1] + 0.32, st[2]]; }
  front() { const n = this.app.world.nodes.get(1); return Math.atan2(n.cam[0], n.cam[2]); }
  open() {
    this.on = true;
    this.cam.yaw = this.front();
    this.app.ui.show('viewer');
    this.app.board.syncPlayers([]);
    this.spawn();
    this.render();
  }
  close() {
    this.on = false;
    this.clear();
    this.app.world.setNight(false);
    this.app.world.night = 0;
    for (const n of Object.values(this.app.world.npcs || {})) n.root.visible = true; // 산신령 밤 숨김은 world.update 가 다시 정함
    for (const n of this.app.E.root.children) n.visible = true;
    this.app.board.setCam('menu');
    this.app.ui.show('menu');
  }
  clear() { for (const c of this.chars) this.app.board.group.remove(c.ch.root); this.chars = []; }
  ids() { return Object.keys(CHARACTERS).filter((id) => this.v.showHidden || !CHARACTERS[id].hidden); }
  spawn() {
    this.clear();
    const b = this.base();
    const list = this.v.all ? this.ids() : [this.v.charId];
    const gap = 1.4, f = this.front();
    list.forEach((id, i) => {
      const ch = new Character(this.app.E, id);
      if (this.v.flat) ch.clayPreset = null; // 모델은 비동기로 붙으므로 여기서 바꾸면 반영됨 → 평면 조명(mode 3)
      const o = (i - (list.length - 1) / 2) * gap; // 정면에서 볼 때 왼→오른쪽으로 나란히
      ch.root.pos = [b[0] + Math.cos(f) * o, b[1], b[2] - Math.sin(f) * o];
      ch.root.rot = [0, f, 0];
      this.app.board.group.add(ch.root);
      this.chars.push({ id, ch });
    });
    this.applyAnim();
    if (this.v.all) { this.cam.dist = Math.max(6, list.length * 2.1); this.cam.h = 1.0; this.cam.yaw = f; this.cam.pitch = 0.3; }
    this.app.board.setCam('viewer', { view: this });
    this.app.world.setNight(this.v.night);
    this.app.world.night = this.v.night ? 1 : 0; // 바로 바뀌게
    if (!this.v.all) this.loadInfo(this.v.charId);
  }
  applyAnim() {
    for (const { ch } of this.chars) {
      ch.walking = this.v.anim === 'walk';
      ch.setAnim(this.v.anim === 'walk' ? 'idle' : this.v.anim, this.v.anim === 'idle' || this.v.anim === 'walk' ? 0 : 999);
    }
  }
  // 모델 정보(삼각형 수·파트 수·키·용량) — 같은 파일을 한 번 더 받아 읽음 (브라우저 캐시)
  async loadInfo(id) {
    const url = CHARACTERS[id]?.modelUrl;
    if (!url) { this.info.set(id, { none: true }); this.renderInfo(); return; }
    if (this.info.has(id)) { this.renderInfo(); return; }
    try {
      const res = await fetch(url);
      const text = await res.text();
      const d = JSON.parse(text);
      const parts = d.format === 'juru-mesh-2' ? d.parts : [d];
      let tris = 0, minY = Infinity, maxY = -Infinity;
      for (const p of parts) {
        tris += p.idx.length / 3;
        for (let i = 1; i < p.pos.length; i += 3) { if (p.pos[i] < minY) minY = p.pos[i]; if (p.pos[i] > maxY) maxY = p.pos[i]; }
      }
      this.info.set(id, { tris, parts: parts.length, h: maxY - minY, kb: Math.round(text.length / 1024) });
    } catch (e) { this.info.set(id, { err: e.message }); }
    this.renderInfo();
  }
  renderInfo() {
    const el = $('#v-info');
    if (!el) return;
    if (this.v.all) { el.innerHTML = `전체 ${this.chars.length}명 나란히 보기`; return; }
    const id = this.v.charId, d = CHARACTERS[id], i = this.info.get(id);
    const shader = this.v.flat ? '평면 조명 (mode 3)' : CHARACTER_SHADERS[id] ? 'Soft Clay 게임 프리셋 (mode 4)' : '평면 조명 (전용 프리셋 없음)';
    let body = '불러오는 중…';
    if (i?.none) body = '외부 모델 없음 (기본 도형 캐릭터)';
    else if (i?.err) body = `모델 정보를 읽지 못함: ${esc(i.err)}`;
    else if (i) body = `삼각형 <b style="color:${i.tris > TRI_BUDGET ? '#C0392B' : '#4E8A35'}">${i.tris.toLocaleString()}</b> / 예산 ${TRI_BUDGET.toLocaleString()} · 파트 ${i.parts} · 모델 파일 ${i.kb.toLocaleString()}KB · 키 ${i.h.toFixed(2)}`;
    el.innerHTML = `<div style="font-size:34px">${esc(d.name)} <span style="font-size:22px;color:#8B6A50">(${esc(id)}${d.hidden ? ' · 숨김' : ''})</span></div><div>${body}</div><div>셰이더: ${shader}</div>`;
  }
  render() {
    const el = $('#scr-viewer');
    const V = this.v;
    const tg = (key, on, label) => `<button class="chip ${on ? 'on' : ''}" data-tg="${key}">${label}</button>`;
    el.innerHTML = `
      <div class="v-pad" id="v-pad"></div>
      <div class="v-side hanji dc">
        <div class="row" style="justify-content:space-between"><div style="font-size:40px">🧍 캐릭터 모델 보기</div><button class="btn wood-btn small" id="v-close">← 돌아가기</button></div>
        <div class="v-list">${this.ids().map((id) => `<div class="opt ${!V.all && V.charId === id ? 'sel' : ''}" data-c="${id}">${portrait(id)}<span>${esc(CHARACTERS[id].name)}${CHARACTERS[id].hidden ? '<em>숨김</em>' : ''}</span></div>`).join('')}</div>
        <div class="chips">${tg('all', V.all, '👥 전체 나란히')}${tg('showHidden', V.showHidden, '🙈 숨긴 캐릭터 포함')}</div>
        <div class="v-h">조명 · 셰이더</div>
        <div class="chips">${tg('day', !V.night, '☀️ 낮')}${tg('night', V.night, '🌙 밤')}${tg('clay', !V.flat, '🎨 게임 프리셋')}${tg('flat', V.flat, '⬜ 평면(비교용)')}${tg('bg', V.bg, '🏘 마을 배경')}</div>
        <div class="v-h">동작</div>
        <div class="chips">${ANIMS.map(([k, n]) => `<button class="chip ${V.anim === k ? 'on' : ''}" data-anim="${k}">${n}</button>`).join('')}</div>
        <div class="v-h">카메라</div>
        <div class="chips">${tg('spin', V.spin, '🔄 자동 회전')}<button class="chip" data-cam="front">정면</button><button class="chip" data-cam="side">옆</button><button class="chip" data-cam="back">뒤</button><button class="chip" data-cam="face">얼굴</button><button class="chip" data-cam="full">전신</button><button class="chip" data-cam="board">게임 시점</button></div>
        <div class="v-tip">끌기: 돌리기 · 휠/＋－: 확대 · Shift+끌기 또는 오른쪽 끌기: 높이</div>
        <div class="row"><button class="btn small sky" id="v-zin" style="flex:1">＋ 확대</button><button class="btn small sky" id="v-zout" style="flex:1">－ 축소</button></div>
        <div class="v-info" id="v-info"></div>
      </div>`;
    el.querySelectorAll('.v-list .opt').forEach((o) => { o.onclick = () => { V.charId = o.dataset.c; V.all = false; this.cam.dist = 5.5; this.cam.h = 1.0; this.spawn(); this.render(); }; });
    el.querySelectorAll('[data-tg]').forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.tg;
        if (k === 'all') { V.all = !V.all; V.bg = !V.all; if (!V.all) { this.cam.dist = 5.5; this.cam.h = 1.0; } this.spawn(); } // 나란히 보기는 마을 건물에 가려서 배경을 끄고 시작
        else if (k === 'bg') V.bg = !V.bg;
        else if (k === 'showHidden') { V.showHidden = !V.showHidden; if (V.all) this.spawn(); }
        else if (k === 'day' || k === 'night') { V.night = k === 'night'; this.app.world.setNight(V.night); this.app.world.night = V.night ? 1 : 0; }
        else if (k === 'clay' || k === 'flat') { V.flat = k === 'flat'; this.spawn(); }
        else if (k === 'spin') V.spin = !V.spin;
        this.render();
      };
    });
    el.querySelectorAll('[data-anim]').forEach((b) => { b.onclick = () => { V.anim = b.dataset.anim; this.applyAnim(); this.render(); }; });
    el.querySelectorAll('[data-cam]').forEach((b) => { b.onclick = () => this.preset(b.dataset.cam); });
    $('#v-close').onclick = () => this.close();
    $('#v-zin').onclick = () => { this.cam.dist = clamp(this.cam.dist * 0.8, 1.2, 30); };
    $('#v-zout').onclick = () => { this.cam.dist = clamp(this.cam.dist * 1.25, 1.2, 30); };
    this.renderInfo();
  }
  preset(k) {
    const c = this.cam;
    const one = !this.v.all;
    const h = (one && this.info.get(this.v.charId)?.h) || 2;
    const f = this.front();
    if (k === 'front') { c.yaw = f; c.pitch = 0.12; }
    if (k === 'side') { c.yaw = f + Math.PI / 2; c.pitch = 0.12; }
    if (k === 'back') { c.yaw = f + Math.PI; c.pitch = 0.12; }
    if (k === 'face') { c.yaw = f; c.pitch = 0.05; c.h = h * 0.82; c.dist = 1.9; }
    if (k === 'full') { c.yaw = f; c.pitch = 0.12; c.h = h * 0.5; c.dist = one ? 5.5 : Math.max(6, this.chars.length * 2.1); if (!one) c.pitch = 0.3; }
    // 게임 보드에서 내 차례일 때 카메라와 비슷한 거리·높이 (board.js follow: 위 11.5, 옆 약 1.15배)
    if (k === 'board') { c.yaw = f; c.pitch = 0.9; c.h = 1.0; c.dist = 15; }
  }
  // board.js 카메라 'viewer' 모드가 매 프레임 부름
  camDesired() {
    const c = this.cam, b = this.base();
    // 오른쪽 설정 패널에 가리지 않도록 캐릭터가 화면 왼쪽 가운데쯤 오게 시선을 옆으로 비킴
    const sx = c.dist * 0.3;
    const t = [b[0] + Math.cos(c.yaw) * sx, b[1] + c.h, b[2] - Math.sin(c.yaw) * sx];
    const cp = Math.cos(c.pitch);
    return { pos: [t[0] + Math.sin(c.yaw) * cp * c.dist, t[1] + Math.sin(c.pitch) * c.dist, t[2] + Math.cos(c.yaw) * cp * c.dist], target: t };
  }
  update(dt, t) {
    if (!this.on) return;
    for (const n of Object.values(this.app.world.npcs || {})) n.root.visible = false; // 주모·상인 등 NPC 가 앞을 가리지 않게 (world.update 뒤에 불림)
    for (const n of this.app.E.root.children) if (n !== this.app.board.group) n.visible = this.v.bg; // 배경 끔: 마을 움직이는 물체도 숨김 (정적 배경은 main.js 에서 안 그림)
    if (this.v.spin) for (const { ch } of this.chars) ch.root.rot = [0, ch.root.rot[1] + dt * 0.8, 0];
    for (const { ch } of this.chars) ch.update(dt, t);
  }
  bindInput() {
    let drag = null;
    window.addEventListener('pointerdown', (e) => {
      if (!this.on || e.target.id !== 'v-pad') return;
      drag = { x: e.clientX, y: e.clientY, h: e.shiftKey || e.button === 2 };
      e.preventDefault();
    });
    window.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY;
      const c = this.cam;
      if (drag.h) c.h = clamp(c.h + dy * 0.006 * Math.max(1, c.dist / 4), -0.5, 4);
      else { c.yaw -= dx * 0.008; c.pitch = clamp(c.pitch + dy * 0.006, -0.6, 1.4); }
    });
    window.addEventListener('pointerup', () => { drag = null; });
    window.addEventListener('contextmenu', (e) => { if (this.on && e.target.id === 'v-pad') e.preventDefault(); });
    window.addEventListener('wheel', (e) => {
      if (!this.on || e.target.id !== 'v-pad') return;
      this.cam.dist = clamp(this.cam.dist * Math.exp(e.deltaY * 0.0012), 1.2, 30);
    }, { passive: true });
  }
}
