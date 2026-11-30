// 땅따먹기: 격자 영역 점령. 내 땅 밖으로 선을 그리고 돌아오면 둘러싼 영역 획득
import { Minigame, rnd } from './base.js';

const W = 44, H = 28, SPEED = 8.5; // 칸/초

export class Land extends Minigame {
  constructor(game, ids) {
    super(game, ids);
    this.owner = new Int8Array(W * H).fill(-1);
    this.trail = new Int8Array(W * H).fill(-1);
    const spawns = [[7, 7], [W - 8, 7], [W - 8, H - 8], [7, H - 8], [W >> 1, H >> 1]];
    this.ps = ids.map((pid, i) => {
      const [sx, sy] = spawns[i];
      const p = { pid, i, x: sx, y: sy, dx: 0, dy: 0, want: null, acc: 0, sx, sy, kills: 0, deaths: 0, trailLen: 0, stunUntil: 0, botT: 0, botDir: null };
      this.paintSpawn(p);
      return p;
    });
    this.ver = 1;
    this.lastSentVer = 0;
    this.lastFull = 0;
  }
  idx(x, y) { return y * W + x; }
  paintSpawn(p) {
    for (let y = p.sy - 1; y <= p.sy + 1; y++) for (let x = p.sx - 1; x <= p.sx + 1; x++) this.owner[this.idx(x, y)] = p.i;
  }
  P(pid) { return this.ps.find((p) => p.pid === pid); }
  setDir(p, x, y) {
    if (!x && !y) return;
    if (Math.abs(x) >= Math.abs(y)) { y = 0; x = Math.sign(x); } else { x = 0; y = Math.sign(y); }
    if (p.trailLen > 0 && x === -p.dx && y === -p.dy) return; // 선을 그리는 중엔 반대 방향 금지
    p.want = [x, y];
  }
  input(pid, d) { const p = this.P(pid); if (p && d.a === 'dir') this.setDir(p, Number(d.x) || 0, Number(d.y) || 0); }
  bot(pid, now) {
    const p = this.P(pid);
    if (now < p.botT) return;
    p.botT = now + 250;
    if (p.trailLen >= 5 + rnd(6)) {
      // 내 땅으로 복귀
      let best = null;
      for (let i = 0; i < W * H; i++) if (this.owner[i] === p.i) {
        const x = i % W, y = (i / W) | 0, dd = Math.abs(x - p.x) + Math.abs(y - p.y);
        if (!best || dd < best.dd) best = { x, y, dd };
      }
      if (best) {
        const ddx = best.x - p.x, ddy = best.y - p.y;
        if (Math.abs(ddx) > Math.abs(ddy) && !(Math.sign(ddx) === -p.dx && p.dy === 0)) this.setDir(p, ddx, 0);
        else if (ddy) this.setDir(p, 0, ddy);
        else this.setDir(p, ddx, 0);
      }
      return;
    }
    if (rnd(4) === 0 || (!p.dx && !p.dy)) {
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([x, y]) => {
        const nx = p.x + x * 3, ny = p.y + y * 3;
        return nx >= 0 && ny >= 0 && nx < W && ny < H;
      });
      const [x, y] = dirs[rnd(dirs.length)];
      this.setDir(p, x, y);
    }
  }
  cut(victim, killer) {
    for (let i = 0; i < W * H; i++) if (this.trail[i] === victim.i) this.trail[i] = -1;
    victim.trailLen = 0;
    victim.deaths++;
    if (killer && killer !== victim) killer.kills++;
    // 남은 내 땅 중 출발점 근처로 복귀, 땅이 없으면 출발점 재생성
    let has = false;
    for (let i = 0; i < W * H; i++) if (this.owner[i] === victim.i) { has = true; break; }
    if (!has) this.paintSpawn(victim);
    let best = null;
    for (let i = 0; i < W * H; i++) if (this.owner[i] === victim.i) {
      const x = i % W, y = (i / W) | 0, dd = Math.abs(x - victim.sx) + Math.abs(y - victim.sy);
      if (!best || dd < best.dd) best = { x, y, dd };
    }
    victim.x = best.x; victim.y = best.y; victim.dx = victim.dy = 0; victim.want = null;
    victim.stunUntil = Date.now() + 900;
    this.ver++;
  }
  capture(p) {
    for (let i = 0; i < W * H; i++) if (this.trail[i] === p.i) { this.trail[i] = -1; this.owner[i] = p.i; }
    p.trailLen = 0;
    // 바깥에서 도달 가능한 칸을 BFS로 표시 → 도달 불가 칸이 둘러싸인 영역
    const seen = new Uint8Array(W * H);
    const q = [];
    const push = (x, y) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const i = this.idx(x, y);
      if (seen[i] || this.owner[i] === p.i) return;
      seen[i] = 1; q.push(i);
    };
    for (let x = 0; x < W; x++) { push(x, 0); push(x, H - 1); }
    for (let y = 0; y < H; y++) { push(0, y); push(W - 1, y); }
    while (q.length) {
      const i = q.pop();
      const x = i % W, y = (i / W) | 0;
      push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
    }
    for (let i = 0; i < W * H; i++) {
      if (!seen[i] && this.owner[i] !== p.i) {
        if (this.trail[i] >= 0) { const v = this.ps[this.trail[i]]; if (v !== p) this.cut(v, p); }
        this.owner[i] = p.i;
      }
    }
    this.ver++;
  }
  step(p) {
    if (p.want) { [p.dx, p.dy] = p.want; p.want = null; }
    if (!p.dx && !p.dy) return;
    const nx = p.x + p.dx, ny = p.y + p.dy;
    if (nx < 0 || ny < 0 || nx >= W || ny >= H) { p.dx = p.dy = 0; return; }
    const i = this.idx(nx, ny);
    const t = this.trail[i];
    p.x = nx; p.y = ny;
    if (t >= 0) {
      const v = this.ps[t];
      this.cut(v, p);
      if (v === p) return;
    }
    if (this.owner[i] === p.i) { if (p.trailLen > 0) this.capture(p); }
    else { this.trail[i] = p.i; p.trailLen++; this.ver++; }
  }
  tick(dt, now) {
    for (const p of this.ps) {
      if (now < p.stunUntil) continue;
      p.acc += dt * SPEED;
      while (p.acc >= 1) { p.acc -= 1; this.step(p); }
    }
  }
  area() {
    const a = new Array(this.ps.length).fill(0);
    for (let i = 0; i < W * H; i++) if (this.owner[i] >= 0) a[this.owner[i]]++;
    return a;
  }
  snapshot() {
    const now = Date.now();
    const s = { W, H, ps: this.ps.map((p) => [p.pid, p.x, p.y, p.dx, p.dy, p.stunUntil > now ? 1 : 0]), area: this.area(), ver: this.ver };
    if (this.ver !== this.lastSentVer || now - this.lastFull > 1000) {
      let o = '', t = '';
      for (let i = 0; i < W * H; i++) { o += this.owner[i] < 0 ? '.' : this.owner[i]; t += this.trail[i] < 0 ? '.' : this.trail[i]; }
      s.o = o; s.t = t;
      this.lastSentVer = this.ver; this.lastFull = now;
    }
    return s;
  }
  ranking() {
    const a = this.area();
    return Minigame.rank(this.ps.map((p) => ({ pid: p.pid, score: a[p.i], sub: p.kills, label: `${a[p.i]}칸 (${((a[p.i] / (W * H)) * 100).toFixed(1)}%)` })));
  }
}
