// 자체 합성 사운드 (Web Audio) — 외부 음원 없음 → 저작권 걱정 없이 방송 사용 가능
// 국악풍: 평조(궁상각치우) 5음계, 가야금 느낌의 뜯는 소리, 장구(덩·기덕·쿵·더러러), 대금 느낌의 부드러운 사인파
const PENTA = [0, 2, 4, 7, 9];
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

export class Audio {
  constructor() {
    this.ctx = null; this.bgmVol = 0.5; this.sfxVol = 0.7; this.bgmOn = false; this.track = 'board'; this.step = 0;
  }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
    this.bgm = this.ctx.createGain(); this.bgm.gain.value = this.bgmVol * 0.35; this.bgm.connect(this.master);
    this.sfx = this.ctx.createGain(); this.sfx.gain.value = this.sfxVol; this.sfx.connect(this.master);
    const len = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  setVolumes(bgm, sfx) {
    this.bgmVol = bgm; this.sfxVol = sfx;
    if (this.ctx) { this.bgm.gain.value = bgm * 0.35; this.sfx.gain.value = sfx; }
  }
  // 가야금: 빠른 어택 + 지수 감쇠, 배음 몇 개
  pluck(freq, t, dur = 1.2, vol = 0.3, out = this.bgm) {
    const c = this.ctx;
    const g = c.createGain(); g.connect(out);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    for (const [mul, v, type] of [[1, 1, 'triangle'], [2, 0.35, 'sine'], [3, 0.12, 'sine']]) {
      const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq * mul, t);
      o.frequency.linearRampToValueAtTime(freq * mul * 1.006, t + 0.15); // 농현 느낌
      const og = c.createGain(); og.gain.value = v; o.connect(og); og.connect(g);
      o.start(t); o.stop(t + dur);
    }
  }
  flute(freq, t, dur, vol = 0.08, out = this.bgm) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(freq, t);
    const lfo = c.createOscillator(); lfo.frequency.value = 5; const lg = c.createGain(); lg.gain.value = freq * 0.012; lfo.connect(lg); lg.connect(o.frequency);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.12); g.gain.setValueAtTime(vol, t + dur * 0.7); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g); g.connect(out); o.start(t); lfo.start(t); o.stop(t + dur); lfo.stop(t + dur);
  }
  drum(kind, t, vol = 0.5, out = this.bgm) {
    const c = this.ctx;
    if (kind === 'dung' || kind === 'kung') {
      const o = c.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(kind === 'dung' ? 140 : 95, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.25);
      const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.4);
    }
    if (kind === 'dung' || kind === 'deok') {
      const s = c.createBufferSource(); s.buffer = this.noise;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 1.5;
      const g = c.createGain(); g.gain.setValueAtTime(vol * 0.7, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + 0.1);
    }
  }
  // ---- 배경음악 (절차적 반복) ----
  startBgm(track = 'board') {
    this.init();
    if (!this.ctx) return;
    this.track = track;
    if (this.bgmOn) return;
    this.bgmOn = true;
    this.nextT = this.ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 100);
  }
  stopBgm() { this.bgmOn = false; clearInterval(this.timer); }
  schedule() {
    const c = this.ctx;
    const tempo = { board: 0.27, minigame: 0.19, menu: 0.32, result: 0.24, night: 0.33 }[this.track] || 0.27;
    const root = { board: 62, minigame: 64, menu: 60, result: 65, night: 57 }[this.track] || 62;
    while (this.nextT < c.currentTime + 0.4) {
      const s = this.step++, t = this.nextT, bar = s % 16;
      // 장구 굿거리풍 패턴
      const pat = this.track === 'minigame' ? 'D.d.K.d.D.dd K.d.' : 'D..dK..dD..dK.d.';
      const ch = pat[bar];
      if (ch === 'D') this.drum('dung', t, 0.35);
      if (ch === 'K') this.drum('kung', t, 0.3);
      if (ch === 'd') this.drum('deok', t, 0.25);
      // 가야금 선율 (5음계 랜덤 워크, 마디 단위 반복)
      const phrase = Math.floor(s / 32) % 4;
      const seed = (bar * 7 + phrase * 13) % 11;
      if (bar % 2 === 0 || seed % 3 === 0) {
        const deg = (seed + phrase * 2) % 8;
        const note = root + 12 + PENTA[deg % 5] + (deg >= 5 ? 12 : 0);
        this.pluck(midi(note), t, 1.1, this.track === 'night' ? 0.18 : 0.22);
      }
      if (bar === 0) this.pluck(midi(root), t, 2.5, 0.18);
      if (bar === 8) this.pluck(midi(root + 7), t, 2.2, 0.15);
      if (bar === 0 && phrase % 2 === 1) this.flute(midi(root + 24 + PENTA[phrase % 5]), t, tempo * 8, 0.05);
      this.nextT += tempo;
    }
  }
  // ---- 효과음 ----
  play(name) {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime, o = this.sfx;
    const seq = (notes, gap, dur = 0.5, vol = 0.3) => notes.forEach((m, i) => this.pluck(midi(m), t + i * gap, dur, vol, o));
    switch (name) {
      case 'click': this.pluck(midi(84), t, 0.12, 0.12, o); break;
      case 'hover': this.pluck(midi(91), t, 0.06, 0.05, o); break;
      case 'dice': for (let i = 0; i < 7; i++) this.drum('deok', t + i * 0.07 + Math.random() * 0.03, 0.25, o); break;
      case 'diceEnd': this.drum('dung', t, 0.4, o); seq([79, 86], 0.08, 0.4, 0.25); break;
      case 'step': this.drum('deok', t, 0.12, o); break;
      case 'coin': seq([88, 93, 100], 0.06, 0.35, 0.2); break;
      case 'coinLoss': seq([76, 72, 67], 0.09, 0.4, 0.22); break;
      case 'item': seq([74, 79, 81, 86], 0.07, 0.4, 0.22); break;
      case 'key': seq([67, 72, 74, 79, 81, 86, 91], 0.07, 0.6, 0.22); this.drum('dung', t, 0.4, o); break;
      case 'lap': seq([72, 76, 79, 84, 79, 84, 88], 0.1, 0.6, 0.25); this.drum('dung', t, 0.5, o); this.drum('kung', t + 0.3, 0.4, o); break;
      case 'count': this.pluck(midi(76), t, 0.3, 0.3, o); this.drum('deok', t, 0.3, o); break;
      case 'go': seq([84, 88], 0.05, 0.6, 0.35); this.drum('dung', t, 0.6, o); break;
      case 'win': seq([72, 76, 79, 84, 88, 91, 96], 0.09, 0.8, 0.25); for (let i = 0; i < 4; i++) this.drum(i % 2 ? 'deok' : 'dung', t + i * 0.18, 0.4, o); break;
      case 'lose': seq([67, 64, 62, 57], 0.18, 0.8, 0.2); break;
      case 'bad': this.drum('kung', t, 0.5, o); seq([60, 59], 0.15, 0.5, 0.2); break;
      case 'mission': seq([79, 74, 79, 86], 0.1, 0.5, 0.25); break;
      case 'perfect': seq([91, 96], 0.04, 0.3, 0.2); break;
      case 'good': this.pluck(midi(86), t, 0.25, 0.18, o); break;
      case 'miss': this.drum('kung', t, 0.25, o); break;
      case 'hit': this.drum('deok', t, 0.35, o); this.drum('kung', t, 0.2, o); break;
      case 'final': seq([60, 64, 67, 72, 76, 79, 84, 88, 91, 96], 0.12, 1.2, 0.22); for (let i = 0; i < 8; i++) this.drum(['dung', 'deok', 'kung', 'deok'][i % 4], t + i * 0.25, 0.45, o); break;
      default: break;
    }
  }
}
export const audio = new Audio();
