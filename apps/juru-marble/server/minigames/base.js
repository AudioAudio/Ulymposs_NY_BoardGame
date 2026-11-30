import crypto from 'node:crypto';

export const rnd = (n) => crypto.randomInt(n);
export const rf = (a = 0, b = 1) => a + (crypto.randomInt(1_000_000) / 1_000_000) * (b - a);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const r2 = (v) => Math.round(v * 100) / 100;

export class Minigame {
  constructor(game, ids) {
    this.game = game;
    this.ids = ids;
    this.done = false;
    this.t0 = 0;
    this.end = 0;
  }
  start(t0, end) { this.t0 = t0; this.end = end; }
  input() {}
  bot() {}
  tick() {}
  snapshot() { return {}; }
  rtt(pid) { return this.game.room.byId(pid)?.rtt ?? 80; }
  // entries: [{pid, score, sub, label}] → 점수 내림차순, 보조점수 내림차순, 그래도 같으면 동점 결정 추첨
  static rank(entries) {
    const withRoll = entries.map((e) => ({ ...e, roll: rnd(1000) }));
    withRoll.sort((a, b) => b.score - a.score || (b.sub ?? 0) - (a.sub ?? 0) || b.roll - a.roll);
    for (let i = 0; i < withRoll.length; i++) {
      const a = withRoll[i], b = withRoll[i + 1];
      if (b && a.score === b.score && (a.sub ?? 0) === (b.sub ?? 0)) { a.tiebreak = true; b.tiebreak = true; }
    }
    return withRoll.map(({ roll, ...e }) => e);
  }
}

// 원판 물리 (알까기·구슬치기 공용)
export function stepDiscs(discs, dt, { friction = 9, restitution = 0.9, onHit } = {}) {
  const sub = 4;
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const d of discs) {
      if (!d.alive) continue;
      const sp = Math.hypot(d.vx, d.vy);
      if (sp > 0) {
        const ns = Math.max(0, sp - friction * h);
        d.vx *= ns / sp; d.vy *= ns / sp;
      }
      d.x += d.vx * h; d.y += d.vy * h;
    }
    for (let i = 0; i < discs.length; i++) {
      const a = discs[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < discs.length; j++) {
        const b = discs[j];
        if (!b.alive) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const min = a.r + b.r;
        if (dist >= min || dist === 0) continue;
        const nx = dx / dist, ny = dy / dist;
        const overlap = (min - dist) / 2;
        a.x -= nx * overlap; a.y -= ny * overlap;
        b.x += nx * overlap; b.y += ny * overlap;
        const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rv > 0) continue;
        const jimp = (-(1 + restitution) * rv) / (1 / a.m + 1 / b.m);
        a.vx -= (jimp / a.m) * nx; a.vy -= (jimp / a.m) * ny;
        b.vx += (jimp / b.m) * nx; b.vy += (jimp / b.m) * ny;
        onHit?.(a, b, -rv);
      }
    }
  }
}
export const moving = (discs) => discs.some((d) => d.alive && Math.hypot(d.vx, d.vy) > 0.05);
