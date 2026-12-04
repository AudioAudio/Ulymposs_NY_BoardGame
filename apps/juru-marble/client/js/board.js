// 보드 화면: 캐릭터 이동/연출, 3D 주사위, 카메라 연출, 머리 위 이름표·코인 팝업
import { Node, lerp } from './engine.js';
import { Character } from './characters.js';
import { DICE_TOP } from './world.js';
import { audio } from './audio.js';

const STEP_MS = 300;

export class BoardView {
  constructor(E, world, labelsEl) {
    this.E = E; this.world = world; this.labelsEl = labelsEl;
    this.avatars = new Map();
    this.cam = { mode: 'menu', pid: null, t: 0, node: null };
    this.camPos = [60, 50, 70]; this.camTarget = [0, 0, 0];
    this.floaters = [];
    this.dice = [];
    this.group = new Node();
    E.root.add(this.group);
    this.myId = null;
  }
  // ---------- 플레이어 ----------
  syncPlayers(players) {
    const ids = new Set(players.map((p) => p.id));
    for (const [id, av] of this.avatars) if (!ids.has(id)) { this.group.remove(av.ch.root); av.label.remove(); this.avatars.delete(id); }
    for (const p of players) {
      let av = this.avatars.get(p.id);
      if (!av || av.char !== p.char) {
        if (av) { this.group.remove(av.ch.root); av.label.remove(); }
        const ch = new Character(this.E, p.char);
        this.group.add(ch.root);
        const label = document.createElement('div');
        label.className = 'name-tag';
        this.labelsEl.appendChild(label);
        av = { id: p.id, char: p.char, ch, node: p.node, pos: this.slotPos(p.node, p.id, players), hops: [], hop: null, label, face: 0 };
        this.avatars.set(p.id, av);
      }
      av.label.innerHTML = `${p.connected === false ? '<span class="off">⚡</span>' : ''}${esc(p.nick)}`;
      av.label.classList.toggle('me', p.id === this.myId);
      av.data = p;
    }
    this.players = players;
  }
  slotPos(nodeId, pid, players = this.players || []) {
    const base = this.world.nodePos(nodeId);
    const here = players.filter((p) => (this.avatars.get(p.id)?.hops.length ? this.avatars.get(p.id).hops.at(-1) : p.node) === nodeId);
    const i = Math.max(0, here.findIndex((p) => p.id === pid));
    if (here.length <= 1) return [base[0], base[1] + 0.32, base[2]];
    const a = (i / here.length) * Math.PI * 2;
    return [base[0] + Math.cos(a) * 0.62, base[1] + 0.32, base[2] + Math.sin(a) * 0.62];
  }
  applyState(state) {
    this.syncPlayers(state.players);
    for (const p of state.players) {
      const av = this.avatars.get(p.id);
      av.node = p.node;
      if (!av.hop && !av.hops.length) {
        const target = this.slotPos(p.node, p.id, state.players);
        av.rest = target;
      }
    }
  }
  // ---------- 연출 ----------
  move(pid, path) {
    const av = this.avatars.get(pid);
    if (!av) return;
    av.hops.push(...path);
    this.follow(pid);
  }
  warp(moves) {
    for (const m of moves) {
      const av = this.avatars.get(m.pid);
      if (!av) continue;
      av.hops = []; av.hop = null; av.node = m.node;
      this.puff(av.pos);
      av.pos = this.slotPos(m.node, m.pid);
      av.rest = av.pos.slice();
      this.puff(av.pos);
      av.ch.setAnim('panic', 1.0);
    }
  }
  puff(p) {
    for (let i = 0; i < 8; i++) {
      const n = this.E.sphere(0.25, '#FFFFFF', { alpha: 0.7 });
      n.pos = [p[0], p[1] + 0.6, p[2]];
      this.group.add(n);
      const a = (i / 8) * Math.PI * 2;
      this.floaters.push({ node: n, v: [Math.cos(a) * 2.5, 1.5, Math.sin(a) * 2.5], life: 0.6, max: 0.6, kind: 'puff' });
    }
  }
  emote(pid, emote, dur = 1.6) { this.avatars.get(pid)?.ch.setAnim(emote, dur); }
  rollDice(pid, values) {
    const av = this.avatars.get(pid);
    if (!av) return;
    for (const d of this.dice) this.group.remove(d.node);
    this.dice = values.map((v, i) => {
      const n = this.E.mesh(this.world.diceGpu, '#FFFFFF', { tex: this.world.atlas });
      n.scale = [0.9, 0.9, 0.9];
      this.group.add(n);
      return { node: n, v, i, n: values.length, t: 0, pid };
    });
    av.ch.setAnim('dice', 0.9);
    audio.play('dice');
    this.follow(pid);
  }
  coinText(pid, delta) {
    const av = this.avatars.get(pid);
    if (!av || !delta) return;
    this.floatText(av.pos, `${delta > 0 ? '+' : ''}${delta}C`, delta > 0 ? 'gain' : 'loss');
    if (delta > 0) { this.coinBurst(av.pos, Math.min(10, 2 + Math.floor(delta / 100))); av.ch.setAnim('coin', 0.8); }
    else av.ch.setAnim('coinLoss', 1.0);
  }
  floatText(pos, text, cls = '') {
    const el = document.createElement('div');
    el.className = 'float-text ' + cls;
    el.textContent = text;
    this.labelsEl.appendChild(el);
    this.floaters.push({ el, pos: [pos[0], pos[1] + 2.6, pos[2]], life: 1.6, max: 1.6, kind: 'text' });
  }
  coinBurst(p, n) {
    for (let i = 0; i < n; i++) {
      const c = this.E.cyl(0.22, 0.22, 0.06, '#F4CD62', { emis: [0.25, 0.18, 0] });
      c.pos = [p[0], p[1] + 1.8, p[2]];
      c.rot = [Math.PI / 2, 0, 0];
      this.group.add(c);
      const a = Math.random() * Math.PI * 2;
      this.floaters.push({ node: c, v: [Math.cos(a) * 1.5, 4 + Math.random() * 2, Math.sin(a) * 1.5], life: 0.9, max: 0.9, kind: 'coin', spin: 10 });
    }
  }
  // ---------- 카메라 ----------
  follow(pid) { this.cam.mode = 'follow'; this.cam.pid = pid; }
  setCam(mode, extra = {}) { Object.assign(this.cam, { mode, t: 0 }, extra); }
  camDesired(dt) {
    const c = this.cam;
    c.t += dt;
    if (c.mode === 'menu' || c.mode === 'intro') {
      const a = c.t * (c.mode === 'menu' ? 0.05 : 0.25) + 0.6;
      const r = c.mode === 'intro' ? lerp(80, 55, Math.min(1, c.t / 3.5)) : 62;
      return { pos: [Math.cos(a) * r, c.mode === 'intro' ? lerp(60, 38, Math.min(1, c.t / 3.5)) : 34, Math.sin(a) * r], target: [0, 0, 0] };
    }
    if (c.mode === 'viewer' && c.view) return c.view.camDesired(); // (테스트용) 캐릭터 모델 보기
    if (c.mode === 'overview') return { pos: [0, 78, 52], target: [0, 0, 2] };
    if (c.mode === 'result') {
      const st = this.world.nodePos(1);
      return { pos: [st[0], st[1] + 3.6, st[2] - 11], target: [st[0], st[1] - 0.6, st[2] - 2.8] };
    }
    if (c.mode === 'node') {
      const n = this.world.nodes.get(c.node);
      return { pos: [n.pos[0] + n.cam[0] * 1.5, n.pos[1] + 18, n.pos[2] + n.cam[2] * 1.5], target: [n.pos[0], n.pos[1], n.pos[2]] };
    }
    const av = this.avatars.get(c.pid);
    if (!av) return { pos: this.camPos, target: this.camTarget };
    const p = av.pos;
    const n = this.world.nodes.get(av.hop?.to ?? av.node) || this.world.nodes.get(1);
    const zoom = c.zoom || 1;
    const off = [n.cam[0] * 1.15 * zoom, 11.5 * zoom, n.cam[2] * 1.15 * zoom];
    return { pos: [p[0] + off[0], p[1] + off[1], p[2] + off[2]], target: [p[0], p[1] + 1.0, p[2]] };
  }
  // ---------- 매 프레임 ----------
  update(dt, t) {
    const E = this.E;
    for (const av of this.avatars.values()) {
      if (!av.hop && av.hops.length) {
        const to = av.hops.shift();
        const from = av.pos.slice();
        const dest = av.hops.length ? (() => { const b = this.world.nodePos(to); return [b[0], b[1] + 0.32, b[2]]; })() : this.slotPos(to, av.id);
        av.hop = { from, to, dest, t: 0 };
        av.face = Math.atan2(dest[0] - from[0], dest[2] - from[2]);
      }
      if (av.hop) {
        const h = av.hop;
        h.t += (dt * 1000) / STEP_MS;
        const k = Math.min(1, h.t);
        av.pos = [lerp(h.from[0], h.dest[0], k), lerp(h.from[1], h.dest[1], k) + Math.sin(k * Math.PI) * 0.8, lerp(h.from[2], h.dest[2], k)];
        av.ch.walking = true;
        if (k >= 1) {
          av.hop = null; av.node = h.to; audio.play('step');
          if (!av.hops.length) { av.ch.walking = false; av.rest = av.pos.slice(); av.ch.setAnim('jump', 0.4); }
        }
      } else {
        if (av.rest) av.pos = av.pos.map((v, i) => lerp(v, av.rest[i], Math.min(1, dt * 6)));
        av.ch.walking = false;
        // 멈춰 있을 때(이동 전·후)는 카메라 쪽(화면 아래)을 바라보고, 이동 중에만 이동 방향을 본다.
        // 결과 화면은 카메라 위치를 향하고, 그 외에는 카메라 시선 방향의 반대(모두 같은 방향)를 본다.
        av.face = this.cam.mode === 'result'
          ? Math.atan2(this.camPos[0] - av.pos[0], this.camPos[2] - av.pos[2])
          : Math.atan2(this.camPos[0] - this.camTarget[0], this.camPos[2] - this.camTarget[2]);
      }
      av.ch.root.pos = av.pos;
      const cur = av.ch.root.rot[1];
      let d = av.face - cur; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      av.ch.root.rot = [0, cur + d * Math.min(1, dt * 10), 0];
      av.ch.update(dt, t);
      const sp = E.project([av.pos[0], av.pos[1] + 2.5, av.pos[2]]);
      if (sp && this.cam.mode !== 'menu') { av.label.style.display = ''; av.label.style.transform = `translate(${sp.x}px, ${sp.y}px) translate(-50%,-100%)`; }
      else av.label.style.display = 'none';
    }
    // 주사위
    for (const d of this.dice) {
      d.t += dt;
      const av = this.avatars.get(d.pid);
      if (!av) continue;
      const ox = d.n > 1 ? (d.i - 0.5) * 1.3 : 0;
      const k = Math.min(1, d.t / 1.0);
      d.node.pos = [av.pos[0] + ox, av.pos[1] + 3.3 + Math.sin(Math.min(d.t, 1) * Math.PI) * 0.8, av.pos[2]];
      if (d.t < 1.0) d.node.rot = [d.t * 17 + d.i, d.t * 13, d.t * 11];
      else {
        const tr = DICE_TOP[d.v];
        d.node.rot = d.node.rot.map((v, i) => lerp(v, tr[i], Math.min(1, dt * 12)));
        if (!d.shown) { d.shown = true; audio.play('diceEnd'); }
      }
      d.node.scale = d.t > 2.4 ? [0.9 * Math.max(0, 1 - (d.t - 2.4) * 4), 0.9 * Math.max(0, 1 - (d.t - 2.4) * 4), 0.9 * Math.max(0, 1 - (d.t - 2.4) * 4)] : [0.9, 0.9, 0.9];
      void k;
    }
    this.dice = this.dice.filter((d) => { if (d.t > 2.7) { this.group.remove(d.node); return false; } return true; });
    // 떠다니는 효과
    for (const f of this.floaters) {
      f.life -= dt;
      if (f.node) {
        f.v[1] -= (f.kind === 'coin' ? 12 : 1) * dt;
        f.node.pos = f.node.pos.map((v, i) => v + f.v[i] * dt);
        if (f.spin) f.node.rot[2] += f.spin * dt;
        if (f.kind === 'puff') { const s = 0.5 + (1 - f.life / f.max) * 1.2; f.node.scale = [s, s, s]; f.node.mesh.alpha = f.life / f.max * 0.7; }
      } else {
        f.pos[1] += dt * 1.2;
        const sp = E.project(f.pos);
        if (sp) { f.el.style.transform = `translate(${sp.x}px, ${sp.y}px) translate(-50%,-50%) scale(${1 + (1 - f.life / f.max) * 0.2})`; f.el.style.opacity = Math.min(1, f.life * 2); }
      }
    }
    this.floaters = this.floaters.filter((f) => { if (f.life > 0) return true; if (f.node) this.group.remove(f.node); if (f.el) f.el.remove(); return false; });
    // 카메라
    const d = this.camDesired(dt);
    const k = 1 - Math.exp(-dt * (this.cam.mode === 'follow' ? 3.2 : this.cam.mode === 'viewer' ? 14 : 1.8));
    this.camPos = this.camPos.map((v, i) => lerp(v, d.pos[i], k));
    this.camTarget = this.camTarget.map((v, i) => lerp(v, d.target[i], k));
    E.cam.pos = this.camPos; E.cam.target = this.camTarget;
  }
  setCrowns(ids) { for (const [id, av] of this.avatars) av.ch.setCrown(ids.includes(id)); }
  lineUpForResult(order) {
    const st = this.world.nodePos(1);
    order.forEach((pid, i) => {
      const av = this.avatars.get(pid);
      if (!av) return;
      av.hops = []; av.hop = null;
      const slot = [0, -1, 1, -2, 2][i] ?? i;
      const x = st[0] + slot * 1.7;
      av.rest = [x, st[1] + 0.35 + (i === 0 ? 0.4 : 0), st[2] - 2.8 + (i === 0 ? -0.6 : 0)];
      av.face = Math.PI;
      av.pos = av.rest.slice();
      av.ch.setAnim(i === 0 ? 'win' : 'sit', i === 0 ? 999 : 0);
    });
    this.setCam('result');
    const d = this.camDesired(0);
    this.camPos = d.pos.slice(); this.camTarget = d.target.slice();
  }
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
