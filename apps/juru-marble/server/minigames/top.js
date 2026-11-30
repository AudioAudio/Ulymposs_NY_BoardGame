// 팽이치기: 실시간 배틀. 회전력(체력)이 0이 되거나 경기장 밖으로 나가면 탈락
import { Minigame, clamp, r2, rf } from './base.js';

const R = 12, TR = 1.1, ACC = 30, MAXV = 13, DRAG = 1.4;

export class Top extends Minigame {
  constructor(game, ids) {
    super(game, ids);
    this.tops = ids.map((pid, i) => {
      const a = (i / ids.length) * Math.PI * 2;
      return { pid, x: Math.cos(a) * 7, y: Math.sin(a) * 7, vx: 0, vy: 0, spin: 100, alive: true, ix: 0, iy: 0, hitAt: 0 };
    });
    this.elim = [];
  }
  T(pid) { return this.tops.find((t) => t.pid === pid); }
  input(pid, d) {
    const t = this.T(pid);
    if (!t || d.a !== 'dir') return;
    let x = clamp(Number(d.x) || 0, -1, 1), y = clamp(Number(d.y) || 0, -1, 1);
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    t.ix = x; t.iy = y;
  }
  bot(pid) {
    const t = this.T(pid);
    if (!t.alive) return;
    const others = this.tops.filter((o) => o.alive && o !== t);
    let tx = 0, ty = 0;
    if (others.length) {
      const o = others.reduce((a, b) => (Math.hypot(a.x - t.x, a.y - t.y) < Math.hypot(b.x - t.x, b.y - t.y) ? a : b));
      tx = o.x - t.x; ty = o.y - t.y;
    }
    const d = Math.hypot(t.x, t.y);
    if (d > R * 0.7) { tx = -t.x * 2; ty = -t.y * 2; }
    const l = Math.hypot(tx, ty) || 1;
    t.ix = tx / l + rf(-0.3, 0.3); t.iy = ty / l + rf(-0.3, 0.3);
  }
  tick(dt, now) {
    const alive = this.tops.filter((t) => t.alive);
    for (const t of alive) {
      t.vx += t.ix * ACC * dt; t.vy += t.iy * ACC * dt;
      t.vx -= t.vx * DRAG * dt; t.vy -= t.vy * DRAG * dt;
      const sp = Math.hypot(t.vx, t.vy);
      if (sp > MAXV) { t.vx *= MAXV / sp; t.vy *= MAXV / sp; }
      t.x += t.vx * dt; t.y += t.vy * dt;
      t.spin -= 1.2 * dt;
    }
    for (let i = 0; i < alive.length; i++) for (let j = i + 1; j < alive.length; j++) {
      const a = alive[i], b = alive[j];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d >= TR * 2 || d === 0) continue;
      const nx = dx / d, ny = dy / d;
      const ov = (TR * 2 - d) / 2;
      a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rv >= 0) continue;
      const imp = -rv * 1.35;
      // 회전력이 높을수록 덜 밀림
      const wa = 0.5 + (b.spin - a.spin) / 400, wb = 1 - wa;
      a.vx -= nx * imp * (0.5 + wa); a.vy -= ny * imp * (0.5 + wa);
      b.vx += nx * imp * (0.5 + wb); b.vy += ny * imp * (0.5 + wb);
      const sa = Math.hypot(a.vx, a.vy), sb = Math.hypot(b.vx, b.vy);
      a.spin -= -rv * (sa < sb ? 1.6 : 0.9);
      b.spin -= -rv * (sb < sa ? 1.6 : 0.9);
      a.hitAt = b.hitAt = now;
    }
    const out = [];
    for (const t of alive) {
      if (Math.hypot(t.x, t.y) > R || t.spin <= 0) { t.alive = false; t.spin = Math.max(0, t.spin); out.push(t.pid); }
    }
    if (out.length) this.elim.push(out);
    if (this.tops.filter((t) => t.alive).length <= 1) this.done = true;
  }
  snapshot() { return { R, tops: this.tops.map((t) => [t.pid, r2(t.x), r2(t.y), Math.round(t.spin), t.alive ? 1 : 0, t.hitAt]) }; }
  ranking() {
    return Minigame.rank(this.tops.map((t) => {
      const ei = this.elim.findIndex((g) => g.includes(t.pid));
      return { pid: t.pid, score: t.alive ? 100 : ei + 1, sub: Math.round(t.spin), label: t.alive ? `생존 (회전력 ${Math.round(t.spin)})` : '탈락' };
    }));
  }
}
