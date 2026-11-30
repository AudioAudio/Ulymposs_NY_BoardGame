// 제기차기: 서버가 제기 낙하 시각을 정하고, 입력 수신 시각 - (RTT/2) 로 판정
import { Minigame, rf } from './base.js';

const PERFECT = 75, GOOD = 170, EARLY_IGNORE = 420;

export class Jegi extends Minigame {
  constructor(game, ids) {
    super(game, ids);
    this.st = Object.fromEntries(ids.map((id) => [id, { launch: 0, next: 0, combo: 0, maxCombo: 0, score: 0, last: null, perfect: 0, lastPress: 0 }]));
  }
  interval(s) { return Math.max(620, 1150 - s.combo * 28); }
  start(t0, end) {
    super.start(t0, end);
    this.ids.forEach((id, i) => { const s = this.st[id]; s.launch = t0; s.next = t0 + 1300 + i * 90; });
  }
  judge(pid, delta, now) {
    const s = this.st[pid];
    const ad = Math.abs(delta);
    let j;
    if (ad <= PERFECT) { j = 'PERFECT'; s.combo++; s.perfect++; s.score += 100 + s.combo * 10; }
    else if (ad <= GOOD) { j = 'GOOD'; s.combo++; s.score += 50 + s.combo * 5; }
    else { j = 'MISS'; s.combo = 0; }
    s.maxCombo = Math.max(s.maxCombo, s.combo);
    s.last = { j, at: now, delta: Math.round(delta) };
    s.launch = j === 'MISS' ? s.next + 300 : Math.max(now, s.next);
    s.next = s.launch + this.interval(s);
  }
  input(pid, d, now) {
    if (d.a !== 'kick' || now > this.end) return;
    const s = this.st[pid];
    if (!s || now - s.lastPress < 120) return;
    s.lastPress = now;
    const adj = now - this.rtt(pid) / 2;
    const delta = adj - s.next;
    if (delta < -EARLY_IGNORE) return;
    this.judge(pid, delta, now);
  }
  bot(pid, now) {
    const s = this.st[pid];
    if (!s.botAt) s.botAt = s.next + rf(-140, 140);
    if (now >= s.botAt) { const target = s.next; this.judge(pid, s.botAt - target, now); s.botAt = 0; }
  }
  tick(dt, now) {
    for (const pid of this.ids) {
      const s = this.st[pid];
      if (now > s.next + GOOD + 30) this.judge(pid, 9999, now);
    }
  }
  snapshot() {
    return { st: Object.fromEntries(this.ids.map((id) => { const s = this.st[id]; return [id, { launch: s.launch, next: s.next, combo: s.combo, score: s.score, last: s.last, maxCombo: s.maxCombo }]; })) };
  }
  ranking() {
    return Minigame.rank(this.ids.map((pid) => ({ pid, score: this.st[pid].score, sub: this.st[pid].maxCombo, label: `${this.st[pid].score}점 (최대 ${this.st[pid].maxCombo}콤보)` })));
  }
}
