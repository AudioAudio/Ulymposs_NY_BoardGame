// 구슬치기: 플레이어마다 같은 배치의 개인 모래판. 목표 구슬을 원 밖으로(+10) 또는 구멍에(+30)
import { Minigame, stepDiscs, moving, clamp, r2, rf } from './base.js';

const RING = 7.5, HOLE = { x: 0, y: -3.2, r: 0.75 }, START = { x: 0, y: 10.5 }, MAXV = 26;

function layout(seed) {
  const out = [];
  let s = seed;
  const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  while (out.length < 6) {
    const a = rand() * Math.PI * 2, rr = 1.5 + rand() * 4.5;
    const p = { x: Math.cos(a) * rr, y: Math.sin(a) * rr };
    if (Math.hypot(p.x - HOLE.x, p.y - HOLE.y) < 1.8) continue;
    if (out.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 1.4)) continue;
    out.push(p);
  }
  return out;
}

export class Marble extends Minigame {
  constructor(game, ids) {
    super(game, ids);
    this.seed = 1 + Math.floor(rf(1, 2e9));
    this.fields = Object.fromEntries(ids.map((id) => [id, this.newField(0)]));
  }
  newField(wave, old) {
    const f = old || { score: 0, shots: 0, wave: 0, events: [] };
    f.wave = wave;
    f.balls = [{ id: 0, shooter: true, x: START.x, y: START.y, vx: 0, vy: 0, r: 0.55, m: 1.2, alive: true }];
    layout(this.seed + wave * 7919).forEach((p, i) => f.balls.push({ id: i + 1, x: p.x, y: p.y, vx: 0, vy: 0, r: 0.45, m: 1, alive: true }));
    f.busy = false;
    return f;
  }
  shoot(pid, angle, power, now) {
    const f = this.fields[pid];
    if (!f || f.busy || now > this.end) return;
    power = clamp(power, 0, 1);
    const sh = f.balls[0];
    sh.vx = Math.cos(angle) * power * MAXV; sh.vy = Math.sin(angle) * power * MAXV;
    f.busy = true; f.shots++;
  }
  input(pid, d, now) { if (d.a === 'shoot' && Number.isFinite(+d.angle)) this.shoot(pid, +d.angle, +d.power || 0, now); }
  bot(pid, now) {
    const f = this.fields[pid];
    if (f.busy || (f.botWait || 0) > now) return;
    if (!f.botWait) { f.botWait = now + rf(600, 1400); return; }
    f.botWait = 0;
    const sh = f.balls[0];
    const ts = f.balls.filter((b) => !b.shooter && b.alive);
    if (!ts.length) return;
    const t = ts[Math.floor(rf(0, ts.length))];
    const ang = Math.atan2(t.y - sh.y, t.x - sh.x) + rf(-0.08, 0.08);
    this.shoot(pid, ang, rf(0.55, 0.95), now);
  }
  tick(dt, now) {
    for (const pid of this.ids) {
      const f = this.fields[pid];
      if (!f.busy) continue;
      stepDiscs(f.balls, dt, { friction: 8, restitution: 0.88 });
      for (const b of f.balls) {
        if (!b.alive || b.shooter) continue;
        const sp = Math.hypot(b.vx, b.vy);
        if (Math.hypot(b.x - HOLE.x, b.y - HOLE.y) < HOLE.r * 0.8 && sp < 14) {
          b.alive = false; f.score += 30; f.events.push({ k: 'hole', at: now, x: r2(b.x), y: r2(b.y) });
        } else if (Math.hypot(b.x, b.y) > RING + 0.6) {
          b.alive = false; f.score += 10; f.events.push({ k: 'out', at: now, x: r2(b.x), y: r2(b.y) });
        }
      }
      const sh = f.balls[0];
      if (Math.abs(sh.x) > 16 || Math.abs(sh.y) > 16) { sh.vx = sh.vy = 0; }
      if (f.events.length > 5) f.events.splice(0, f.events.length - 5);
      if (!moving(f.balls)) {
        f.busy = false;
        Object.assign(sh, { x: START.x, y: START.y, vx: 0, vy: 0 });
        if (!f.balls.some((b) => !b.shooter && b.alive)) { f.score += 20; this.newField(f.wave + 1, f); }
      }
    }
  }
  snapshot() {
    return {
      ring: RING, hole: HOLE, start: START,
      f: Object.fromEntries(this.ids.map((id) => {
        const f = this.fields[id];
        return [id, { s: f.score, w: f.wave, busy: f.busy, ev: f.events, b: f.balls.filter((b) => b.alive).map((b) => [b.id, r2(b.x), r2(b.y)]) }];
      })),
    };
  }
  ranking() {
    return Minigame.rank(this.ids.map((pid) => ({ pid, score: this.fields[pid].score, sub: -this.fields[pid].shots, label: `${this.fields[pid].score}점 (${this.fields[pid].shots}발)` })));
  }
}
