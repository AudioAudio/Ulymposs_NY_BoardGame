// 투호: 방향(각도) + 누른 시간(힘)으로 화살을 던져 항아리에 넣기. 착지점은 서버 계산.
import { Minigame, clamp, rf, r2 } from './base.js';

export const POTS = [
  { x: -2.2, y: 6.5, r: 1.0, pts: 1 },
  { x: 2.4, y: 10, r: 0.85, pts: 2 },
  { x: -0.4, y: 14, r: 0.7, pts: 3 },
];
const COOLDOWN = 1000, FLIGHT = 850;

export class Tuho extends Minigame {
  constructor(game, ids) {
    super(game, ids);
    this.st = Object.fromEntries(ids.map((id) => [id, { score: 0, hits: 0, throws: [], ready: 0 }]));
  }
  doThrow(pid, angle, power, now) {
    const s = this.st[pid];
    if (now < s.ready || now > this.end) return;
    angle = clamp(angle, -0.7, 0.7); power = clamp(power, 0, 1);
    const dist = 3 + power * 14;
    const x = Math.sin(angle) * dist + rf(-0.35, 0.35);
    const y = Math.cos(angle) * dist + rf(-0.35, 0.35);
    const pot = POTS.findIndex((p) => Math.hypot(p.x - x, p.y - y) <= p.r);
    s.throws.push({ x: r2(x), y: r2(y), pot, at: now, land: now + FLIGHT, angle: r2(angle), power: r2(power) });
    if (s.throws.length > 6) s.throws.shift();
    if (pot >= 0) { s.score += POTS[pot].pts; s.hits++; }
    s.ready = now + COOLDOWN;
  }
  input(pid, d, now) { if (d.a === 'throw') this.doThrow(pid, Number(d.angle) || 0, Number(d.power) || 0, now); }
  bot(pid, now) {
    const s = this.st[pid];
    if (now < s.ready + 300) return;
    const p = POTS[Math.floor(rf(0, 3))];
    const dist = Math.hypot(p.x, p.y);
    this.doThrow(pid, Math.atan2(p.x, p.y) + rf(-0.06, 0.06), (dist - 3) / 14 + rf(-0.05, 0.05), now);
  }
  snapshot() { return { pots: POTS, st: this.st }; }
  ranking() {
    return Minigame.rank(this.ids.map((pid) => ({ pid, score: this.st[pid].score, sub: this.st[pid].hits, label: `${this.st[pid].score}점 (${this.st[pid].hits}회 성공)` })));
  }
}
