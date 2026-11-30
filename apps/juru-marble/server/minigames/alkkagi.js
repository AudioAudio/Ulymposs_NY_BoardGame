// 알까기: 동시 라운드제 — 조준 시간(모두 동시에 알 1개 조준) → 물리 시뮬레이션 → 반복
import { Minigame, stepDiscs, moving, clamp, r2, rf } from './base.js';

const HALF = 10;       // 바둑판 반 크기
const STONES = 2;
const AIM_MS = 7000;
const SIM_MAX_MS = 4500;
const MAX_SPEED = 24;

export class Alkkagi extends Minigame {
  constructor(game, ids) {
    super(game, ids);
    this.stones = [];
    ids.forEach((pid, i) => {
      const base = (i / ids.length) * Math.PI * 2;
      for (let k = 0; k < STONES; k++) {
        const a = base + (k - 0.5) * 0.35;
        const rr = 6.5 + k * 0.4;
        this.stones.push({ id: this.stones.length, owner: pid, x: Math.cos(a) * rr, y: Math.sin(a) * rr, vx: 0, vy: 0, r: 0.8, m: 1, alive: true, lastHit: null });
      }
    });
    this.round = 0;
    this.stage = 'aim';
    this.stageEnd = 0;
    this.aims = {};
    this.elim = []; // 탈락 순서 [[pid...], ...]
    this.kills = Object.fromEntries(ids.map((id) => [id, 0]));
  }
  start(t0, end) { super.start(t0, end); this.beginAim(t0); }
  beginAim(now) { this.round++; this.stage = 'aim'; this.stageEnd = now + AIM_MS; this.aims = {}; }
  alivePlayers() { return this.ids.filter((pid) => this.stones.some((s) => s.alive && s.owner === pid)); }
  input(pid, d) {
    if (this.stage !== 'aim' || d.a !== 'aim') return;
    const s = this.stones[d.stone];
    if (!s || !s.alive || s.owner !== pid) return;
    const ang = Number(d.angle), pw = clamp(Number(d.power) || 0, 0, 1);
    if (!Number.isFinite(ang)) return;
    this.aims[pid] = { stone: s.id, angle: ang, power: pw };
    if (this.alivePlayers().every((p) => this.aims[p] || this.game.rp(p).connected === false)) this.stageEnd = Math.min(this.stageEnd, Date.now() + 300);
  }
  bot(pid) {
    if (this.stage !== 'aim' || this.aims[pid]) return;
    const mine = this.stones.filter((s) => s.alive && s.owner === pid);
    const enemy = this.stones.filter((s) => s.alive && s.owner !== pid);
    if (!mine.length || !enemy.length) return;
    let best = null;
    for (const m of mine) for (const e of enemy) {
      const dd = Math.hypot(e.x - m.x, e.y - m.y);
      if (!best || dd < best.dd) best = { m, e, dd };
    }
    const ang = Math.atan2(best.e.y - best.m.y, best.e.x - best.m.x) + rf(-0.12, 0.12);
    this.aims[pid] = { stone: best.m.id, angle: ang, power: rf(0.6, 1) };
  }
  tick(dt, now) {
    if (this.stage === 'aim' && now >= this.stageEnd) {
      for (const pid of Object.keys(this.aims)) {
        const a = this.aims[pid];
        const s = this.stones[a.stone];
        if (!s.alive) continue;
        s.vx = Math.cos(a.angle) * a.power * MAX_SPEED;
        s.vy = Math.sin(a.angle) * a.power * MAX_SPEED;
        s.lastHit = pid;
      }
      this.stage = 'sim';
      this.stageEnd = now + SIM_MAX_MS;
      return;
    }
    if (this.stage === 'sim') {
      stepDiscs(this.stones, dt, {
        friction: 10,
        onHit: (a, b) => { a.lastHit = b.owner; b.lastHit = a.owner; },
      });
      const before = this.alivePlayers();
      for (const s of this.stones) {
        if (s.alive && (Math.abs(s.x) > HALF || Math.abs(s.y) > HALF)) {
          s.alive = false;
          if (s.lastHit && s.lastHit !== s.owner) this.kills[s.lastHit]++;
        }
      }
      const after = this.alivePlayers();
      const out = before.filter((p) => !after.includes(p));
      if (out.length) this.elim.push(out);
      if (!moving(this.stones) || now >= this.stageEnd) {
        for (const s of this.stones) { s.vx = 0; s.vy = 0; }
        if (after.length <= 1) { this.done = true; return; }
        this.beginAim(now);
      }
    }
  }
  snapshot() {
    return {
      half: HALF, round: this.round, stage: this.stage, stageEnd: this.stageEnd,
      stones: this.stones.map((s) => [s.id, s.owner, r2(s.x), r2(s.y), s.alive ? 1 : 0]),
      aimed: Object.keys(this.aims), kills: this.kills,
    };
  }
  ranking() {
    return Minigame.rank(this.ids.map((pid) => {
      const alive = this.stones.filter((s) => s.alive && s.owner === pid).length;
      const ei = this.elim.findIndex((g) => g.includes(pid));
      const score = alive ? 100 + alive * 10 : ei + 1;
      return { pid, score, sub: this.kills[pid], label: alive ? `알 ${alive}개 생존` : `${this.ids.length - this.elim.slice(0, ei).flat().length}위권 탈락` };
    }));
  }
}
