// 연날리기: 바람을 타며 엽전 모으기, 까마귀·먹구름 피하기
import { Minigame, clamp, r2, rf, rnd } from './base.js';

const W = 40, H = 22;

export class Kite extends Minigame {
  constructor(game, ids) {
    super(game, ids);
    this.ks = ids.map((pid, i) => ({ pid, x: 6 + i * ((W - 12) / Math.max(1, ids.length - 1)), y: H * 0.55, vx: 0, vy: 0, ix: 0, iy: 0, score: 0, hits: 0, stunUntil: 0, invUntil: 0 }));
    this.coins = [];
    this.obs = [];
    this.wind = { x: 0, y: 0, tx: 0, ty: 0, changeAt: 0 };
    this.seq = 1;
  }
  K(pid) { return this.ks.find((k) => k.pid === pid); }
  input(pid, d) {
    const k = this.K(pid);
    if (!k || d.a !== 'dir') return;
    k.ix = clamp(Number(d.x) || 0, -1, 1); k.iy = clamp(Number(d.y) || 0, -1, 1);
  }
  bot(pid) {
    const k = this.K(pid);
    let tx = W / 2, ty = H / 2;
    if (this.coins.length) {
      const c = this.coins.reduce((a, b) => (Math.hypot(a.x - k.x, a.y - k.y) < Math.hypot(b.x - k.x, b.y - k.y) ? a : b));
      tx = c.x; ty = c.y;
    }
    let dx = tx - k.x, dy = ty - k.y;
    for (const o of this.obs) {
      const ox = k.x - o.x, oy = k.y - o.y, d = Math.hypot(ox, oy);
      if (d < 4) { dx += (ox / d) * 8; dy += (oy / d) * 8; }
    }
    const l = Math.hypot(dx, dy) || 1;
    k.ix = dx / l; k.iy = dy / l;
  }
  tick(dt, now) {
    const w = this.wind;
    if (now >= w.changeAt) { w.tx = rf(-5, 5); w.ty = rf(-1.5, 1.5); w.changeAt = now + 3500 + rnd(2500); }
    w.x += (w.tx - w.x) * dt * 0.8; w.y += (w.ty - w.y) * dt * 0.8;
    while (this.coins.length < 9) {
      const gold = rnd(6) === 0;
      this.coins.push({ id: this.seq++, x: rf(2, W - 2), y: rf(2, H - 3), v: gold ? 30 : 10 });
    }
    if (this.obs.length < 4 && rnd(40) === 0) {
      const crow = rnd(2) === 0;
      const fromLeft = rnd(2) === 0;
      this.obs.push(crow
        ? { id: this.seq++, k: 'crow', x: fromLeft ? -2 : W + 2, y: rf(2, H - 3), vx: (fromLeft ? 1 : -1) * rf(6, 10), vy: 0, r: 1.0 }
        : { id: this.seq++, k: 'cloud', x: fromLeft ? -3 : W + 3, y: rf(3, H - 5), vx: (fromLeft ? 1 : -1) * rf(2, 3.5), vy: 0, r: 2.0 });
    }
    for (const o of this.obs) { o.x += (o.vx + w.x * 0.3) * dt; o.y += o.vy * dt; }
    this.obs = this.obs.filter((o) => o.x > -5 && o.x < W + 5);
    for (const k of this.ks) {
      const ctrl = now < k.stunUntil ? 0 : 1;
      k.vx += (k.ix * 22 * ctrl + w.x * 2.2) * dt;
      k.vy += (k.iy * 22 * ctrl + w.y * 2.2 + (ctrl ? 0 : 6)) * dt;
      k.vx -= k.vx * 2.0 * dt; k.vy -= k.vy * 2.0 * dt;
      k.x = clamp(k.x + k.vx * dt, 0.8, W - 0.8);
      k.y = clamp(k.y + k.vy * dt, 0.8, H - 1);
      this.coins = this.coins.filter((c) => {
        if (Math.hypot(c.x - k.x, c.y - k.y) < 1.4) { k.score += c.v; return false; }
        return true;
      });
      if (now > k.invUntil) for (const o of this.obs) {
        if (Math.hypot(o.x - k.x, o.y - k.y) < o.r + 0.8) {
          k.hits++; k.score = Math.max(0, k.score - 5);
          k.stunUntil = now + 1100; k.invUntil = now + 2200;
          break;
        }
      }
    }
  }
  snapshot() {
    const now = Date.now();
    return {
      W, H, wind: [r2(this.wind.x), r2(this.wind.y)],
      ks: this.ks.map((k) => [k.pid, r2(k.x), r2(k.y), k.score, now < k.stunUntil ? 1 : 0, now < k.invUntil ? 1 : 0]),
      coins: this.coins.map((c) => [c.id, r2(c.x), r2(c.y), c.v]),
      obs: this.obs.map((o) => [o.id, o.k, r2(o.x), r2(o.y), o.r]),
    };
  }
  ranking() {
    return Minigame.rank(this.ks.map((k) => ({ pid: k.pid, score: k.score, sub: -k.hits, label: `${k.score}점 (충돌 ${k.hits})` })));
  }
}
