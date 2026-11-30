// 윷놀이 (축소형): 20칸 바깥 윷판, 플레이어당 말 1개, 차례대로 던지기
import { Minigame, rnd } from './base.js';

const TRACK = 20;
const NAMES = { 1: '도', 2: '개', 3: '걸', 4: '윷', 5: '모', [-1]: '빽도' };
const THROW_GAP = 1300; // 던지기 연출 간격(ms)
const AUTO_THROW = 3500;

export class Yut extends Minigame {
  constructor(game, ids) {
    super(game, ids);
    this.pos = Object.fromEntries(ids.map((id) => [id, 0]));
    this.catches = Object.fromEntries(ids.map((id) => [id, 0]));
    this.finished = [];
    this.turn = 0;
    this.last = null;
    this.nextAt = 0;
    this.autoAt = 0;
  }
  start(t0, end) { super.start(t0, end); this.nextAt = t0; this.autoAt = t0 + AUTO_THROW; }
  cur() { return this.ids[this.turn]; }
  advanceTurn() {
    for (let k = 1; k <= this.ids.length; k++) {
      const i = (this.turn + k) % this.ids.length;
      if (!this.finished.includes(this.ids[i])) { this.turn = i; return; }
    }
  }
  throwSticks() {
    // 4개의 윷가락: 각 50% 확률로 평평한 면. 표시된 윷가락 1개만 평평 → 빽도
    const sticks = [0, 1, 2, 3].map(() => rnd(2));
    const flat = sticks.reduce((a, b) => a + b, 0);
    if (flat === 1 && sticks[0] === 1) return { v: -1, sticks };
    return { v: flat === 0 ? 5 : flat, sticks };
  }
  doThrow(pid, now) {
    const { v, sticks } = this.throwSticks();
    let extra = v >= 4;
    let p = this.pos[pid];
    p = v === -1 ? Math.max(0, p - 1) : p + v;
    let caught = null;
    if (p >= TRACK) {
      p = TRACK;
      this.finished.push(pid);
      extra = false;
    } else if (p > 0) {
      for (const o of this.ids) {
        if (o !== pid && this.pos[o] === p && !this.finished.includes(o)) { this.pos[o] = 0; caught = o; this.catches[pid]++; extra = true; }
      }
    }
    this.pos[pid] = p;
    this.last = { pid, v, name: NAMES[v], sticks, caught, at: now, extra };
    if (!extra || this.finished.includes(pid)) this.advanceTurn();
    this.nextAt = now + THROW_GAP;
    this.autoAt = now + THROW_GAP + AUTO_THROW;
    if (this.finished.length >= this.ids.length - 1) this.done = this.ids.length > 1 || this.finished.length === this.ids.length;
  }
  input(pid, d, now) {
    if (d.a !== 'throw' || pid !== this.cur() || now < this.nextAt) return;
    this.doThrow(pid, now);
  }
  bot(pid, now) { if (pid === this.cur() && now >= this.nextAt + 500) this.doThrow(pid, now); }
  tick(dt, now) { if (!this.done && now >= this.autoAt) this.doThrow(this.cur(), now); }
  snapshot() { return { pos: this.pos, cur: this.cur(), last: this.last, finished: this.finished, nextAt: this.nextAt, autoAt: this.autoAt, catches: this.catches, track: TRACK }; }
  ranking() {
    const n = this.finished.length;
    return Minigame.rank(this.ids.map((pid) => {
      const fi = this.finished.indexOf(pid);
      return { pid, score: fi >= 0 ? 1000 - fi : this.pos[pid], sub: this.catches[pid], label: fi >= 0 ? `${fi + 1}번째 완주` : `${this.pos[pid]}/${TRACK}칸` };
    })).map((e) => ({ ...e, n }));
  }
}
