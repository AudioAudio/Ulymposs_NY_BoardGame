// 미니게임 화면 — 서버 스냅샷을 그리고 입력을 서버로 보냅니다. (판정·점수는 모두 서버)
import { CONFIG } from '/shared/config.js';
import { CHARACTERS, MINIGAME_HELP } from '/shared/defs.js';
import { portrait, esc, MG_ICON } from './ui.js';
import { audio } from './audio.js';

const $ = (s) => document.querySelector(s);
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const colorOf = (char) => CHARACTERS[char]?.accent || '#888';

export class MinigameScreen {
  constructor(app) {
    this.app = app;
    this.cv = $('#mgc');
    this.g = this.cv.getContext('2d');
    this.hud = $('#mg-hud');
    this.snap = null; this.prev = null; this.snapAt = 0; this.id = null;
    this.keys = new Set(); this.lastDir = ''; this.lastDirSent = 0;
    this.mouse = { x: 0, y: 0, down: false, downAt: 0, sx: 0, sy: 0 };
    this.fx = [];
    this.portraitImgs = {};
    this.lastJudge = {};
    this.bindInput();
  }
  get state() { return this.app.state; }
  me() { return this.app.you; }
  player(id) { return this.state?.players.find((p) => p.id === id); }
  img(char) {
    if (this.portraitImgs[char]) return this.portraitImgs[char];
    const url = CHARACTERS[char]?.portraitUrl; // 일러스트 초상화가 있으면 그 이미지를 그대로 씀
    if (url) { const im = new Image(); im.src = url; this.portraitImgs[char] = im; return im; }
    const svg = portrait(char).replace(/^<span[^>]*>/, '').replace(/<\/span>$/, '').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" ');
    const im = new Image();
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    this.portraitImgs[char] = im;
    return im;
  }
  onSnap(m) {
    if (m.id !== this.id) { this.id = m.id; this.prev = null; this.grid = null; this.fx = []; }
    this.prev = this.snap; this.snap = m.s; this.snapAt = performance.now();
    if (m.id === 'land' && m.s.o) this.grid = { o: m.s.o, t: m.s.t };
    if (m.id === 'jegi') {
      for (const [pid, st] of Object.entries(m.s.st)) {
        const lj = st.last;
        if (lj && this.lastJudge[pid] !== lj.at) { this.lastJudge[pid] = lj.at; if (pid === this.me()) audio.play(lj.j === 'PERFECT' ? 'perfect' : lj.j === 'GOOD' ? 'good' : 'miss'); }
      }
    }
    if (m.id === 'yut' && m.s.last && this.lastYut !== m.s.last.at) { this.lastYut = m.s.last.at; audio.play(m.s.last.v >= 4 ? 'lap' : 'dice'); }
  }
  k() { return Math.min(1, (performance.now() - this.snapAt) / 70); }

  // ---------- 입력 ----------
  playing() { return this.app.state?.phase === 'MINIGAME_PLAY' && !this.app.spectator; }
  send(d) { this.app.net.send({ t: 'mg', d }); }
  bindInput() {
    const dirKeys = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
    window.addEventListener('keydown', (e) => {
      if (!this.playing() || e.target.tagName === 'INPUT') return;
      if (dirKeys[e.code]) { this.keys.add(e.code); e.preventDefault(); this.sendDir(true); }
      if (e.code === 'Space') {
        e.preventDefault();
        if (e.repeat) return;
        if (this.id === 'jegi') { this.send({ a: 'kick' }); this.kickAnim = performance.now(); }
        if (this.id === 'yut') this.send({ a: 'throw' });
      }
    });
    window.addEventListener('keyup', (e) => { if (dirKeys[e.code]) { this.keys.delete(e.code); this.sendDir(true); } });
    window.addEventListener('blur', () => { this.keys.clear(); this.sendDir(true); });
    this.dirKeys = dirKeys;
    const pos = (e) => { const r = this.cv.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * 1920, y: ((e.clientY - r.top) / r.height) * 1080 }; };
    this.cv.addEventListener('pointerdown', (e) => { if (!this.playing()) return; const p = pos(e); Object.assign(this.mouse, p, { down: true, downAt: performance.now(), sx: p.x, sy: p.y }); this.onDown(p); });
    window.addEventListener('pointermove', (e) => { const p = pos(e); this.mouse.x = p.x; this.mouse.y = p.y; });
    window.addEventListener('pointerup', () => { if (this.mouse.down) { const held = performance.now() - this.mouse.downAt; this.mouse.down = false; if (this.playing()) this.onUp(held); } });
    this.cv.addEventListener('click', () => { if (this.playing() && this.id === 'yut') this.send({ a: 'throw' }); if (this.playing() && this.id === 'jegi') { this.send({ a: 'kick' }); this.kickAnim = performance.now(); } });
  }
  dir() {
    let x = 0, y = 0;
    for (const k of this.keys) { x += this.dirKeys[k][0]; y += this.dirKeys[k][1]; }
    return [Math.sign(x), Math.sign(y)];
  }
  sendDir(force) {
    if (!['top', 'land', 'kite'].includes(this.id)) return;
    const [x, y] = this.dir();
    const key = `${x},${y}`;
    if (force || key !== this.lastDir || performance.now() - this.lastDirSent > 400) {
      if (this.id === 'land' && !x && !y) return;
      this.send({ a: 'dir', x, y }); this.lastDir = key; this.lastDirSent = performance.now();
    }
  }
  onDown(p) {
    if (this.id === 'alkkagi' && this.snap?.stage === 'aim') {
      const L = this.akLayout();
      const st = this.snap.stones.find((s) => s[1] === this.me() && s[4] && Math.hypot(L.x(s[2]) - p.x, L.y(s[3]) - p.y) < 50);
      this.akSel = st ? st[0] : null;
    }
  }
  onUp(held = 0) {
    const m = this.mouse;
    if (this.id === 'alkkagi' && this.akSel != null) {
      const L = this.akLayout();
      const s = this.snap.stones.find((x) => x[0] === this.akSel);
      const dx = L.x(s[2]) - m.x, dy = L.y(s[3]) - m.y;
      const pw = Math.min(1, Math.hypot(dx, dy) / 260);
      if (pw > 0.05) { this.send({ a: 'aim', stone: this.akSel, angle: Math.atan2(dy, dx), power: pw }); audio.play('click'); }
      this.akSel = null;
    }
    if (this.id === 'tuho') {
      const { angle } = this.tuhoAim();
      this.send({ a: 'throw', angle, power: this.tuhoPower(held) }); // down 이 이미 꺼진 뒤라 누른 시간을 직접 넘김
    }
    if (this.id === 'marble') {
      const L = this.mbLayout(), sh = L.start;
      const dx = m.sx - m.x, dy = m.sy - m.y;
      const pw = Math.min(1, Math.hypot(dx, dy) / 280);
      if (pw > 0.05) this.send({ a: 'shoot', angle: Math.atan2(dy, dx), power: pw });
      void sh;
    }
  }

  // ---------- HUD ----------
  // 점수판에 연결 끊김 표시 (보드 화면 플레이어 카드와 같은 ⚡ + 흑백)
  markConnections(g) {
    for (const p of g.players) this.hud.querySelector(`.sc[data-pid="${p.id}"]`)?.classList.toggle('off', !p.connected);
  }
  renderHud(g) {
    const info = g.mg;
    const id = info?.id;
    if (!id) { this.hud.innerHTML = ''; return; }
    const help = MINIGAME_HELP[id];
    const stage = info.stage;
    let html = '';
    if (stage === 'ready' || stage === 'instruction') {
      const pend = new Set(g.prompts.filter((p) => p.kind === 'mgReady').map((p) => p.pid));
      const mine = g.prompts.find((p) => p.kind === 'mgReady' && p.pid === this.me());
      html = `<div class="mg-help hanji dc"><h1>${MG_ICON[id]} ${CONFIG.minigames[id].name}</h1><div class="bg">무대: ${help.bg} · 제한 시간 ${CONFIG.minigames[id].seconds}초</div>
        <div class="box"><b>🎮 조작</b> ${esc(help.controls)}<br><b>🏆 승리 조건</b> ${esc(help.goal)}<br><b>🎁 보상</b> 1등 300C · 2등 200C · 3등 100C${g.settings.drink ? ` · ${g.players.length >= 5 ? '4·5등' : '4등'} 술 미션` : ''}</div>
        <div class="ready-row">${g.players.map((p) => portrait(p.char, pend.has(p.id) ? '' : 'ok')).join('')}</div>
        ${mine ? `<button class="btn big lime" id="mg-ready">✋ 준비 완료! (스페이스바)</button>` : `<div style="font-size:30px">${this.app.spectator ? '관전 중' : '다른 플레이어를 기다리는 중…'}</div>`}</div>`;
      this.hud.innerHTML = html;
      const b = $('#mg-ready');
      if (b) b.onclick = () => this.app.ui.answer(mine, true);
      this.readyPrompt = mine;
      return;
    }
    this.readyPrompt = null;
    const scores = this.scores(id, g);
    html = `<div class="mg-top"><div class="mg-timer wood" id="mg-timer"></div><div class="mg-score">${g.players.map((p) => `<div class="sc ${p.id === this.me() ? 'me' : ''}" data-pid="${p.id}">${portrait(p.char)}<span class="nm">${esc(p.nick)}</span><b style="color:#B57A00" data-sc="${p.id}">${scores[p.id] ?? ''}</b></div>`).join('')}</div><div class="wood" style="font-size:34px;padding:16px 24px">${MG_ICON[id]} ${CONFIG.minigames[id].name}</div></div>
      <div id="mg-count"></div>`;
    const touch = window.matchMedia?.('(pointer: coarse)').matches;
    queueMicrotask(() => this.markConnections(g));
    if (touch && stage === 'play' && !this.app.spectator) {
      if (['top', 'land', 'kite'].includes(id)) html += `<div class="touchpad dpad"><button data-k="ArrowUp" style="left:90px;top:0">▲</button><button data-k="ArrowLeft" style="left:0;top:90px">◀</button><button data-k="ArrowRight" style="left:180px;top:90px">▶</button><button data-k="ArrowDown" style="left:90px;top:180px">▼</button></div>`;
      if (['jegi', 'yut'].includes(id)) html += `<div class="touchpad act"><button data-act="1">${id === 'jegi' ? '차기!' : '던지기!'}</button></div>`;
    }
    if (this.hudKey !== `${id}:${stage}:${g.players.map((p) => p.id).join()}`) {
      this.hud.innerHTML = html; this.hudKey = `${id}:${stage}:${g.players.map((p) => p.id).join()}`;
      this.hud.querySelectorAll('[data-k]').forEach((b) => {
        const down = (e) => { e.preventDefault(); this.keys.add(b.dataset.k); this.sendDir(true); };
        const up = (e) => { e.preventDefault(); this.keys.delete(b.dataset.k); this.sendDir(true); };
        b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up);
      });
      this.hud.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (this.id === 'jegi') { this.send({ a: 'kick' }); this.kickAnim = performance.now(); }
        if (this.id === 'yut') this.send({ a: 'throw' });
      }));
    }
  }
  scores(id, g) {
    const s = this.snap, out = {};
    if (!s) return out;
    for (const p of g.players) {
      const pid = p.id;
      switch (id) {
        case 'yut': out[pid] = s.finished?.includes(pid) ? `🏁${s.finished.indexOf(pid) + 1}` : `${s.pos?.[pid] ?? 0}/20`; break;
        case 'alkkagi': out[pid] = `⚫${s.stones?.filter((x) => x[1] === pid && x[4]).length ?? 0}`; break;
        case 'jegi': out[pid] = s.st?.[pid]?.score ?? 0; break;
        case 'tuho': out[pid] = s.st?.[pid]?.score ?? 0; break;
        case 'top': { const t = s.tops?.find((x) => x[0] === pid); out[pid] = t ? (t[4] ? `🌀${t[3]}` : '💥') : ''; break; }
        case 'marble': out[pid] = s.f?.[pid]?.s ?? 0; break;
        case 'land': { const i = g.players.findIndex((q) => q.id === pid); out[pid] = s.area ? `${((s.area[i] / (s.W * s.H)) * 100).toFixed(1)}%` : ''; break; }
        case 'kite': out[pid] = s.ks?.find((k) => k[0] === pid)?.[3] ?? 0; break;
        default:
      }
    }
    return out;
  }
  // ---------- 매 프레임 ----------
  frame() {
    const g = this.state;
    if (!g?.mg) return;
    const info = g.mg, id = info.id;
    const now = this.app.net.now();
    const ctx = this.g;
    ctx.save();
    this.drawBg(ctx, id);
    if (this.snap && this.id === id) {
      try { this['draw_' + id]?.(ctx, this.snap, now, g); } catch (e) { console.error(e); }
    }
    ctx.restore();
    const timer = $('#mg-timer');
    if (timer) timer.textContent = info.stage === 'play' ? Math.max(0, Math.ceil((info.endsAt - now) / 1000)) : info.stage === 'result' ? '끝!' : '';
    const sc = this.scores(id, g);
    for (const [pid, v] of Object.entries(sc)) { const el = document.querySelector(`[data-sc="${pid}"]`); if (el && el.textContent !== String(v)) el.textContent = v; }
    const cnt = $('#mg-count');
    if (cnt) {
      if (info.stage === 'countdown') {
        const left = Math.ceil((info.startsAt - now) / 1000);
        const txt = left > 0 ? String(left) : 'GO!';
        if (cnt.dataset.v !== txt) { cnt.dataset.v = txt; cnt.innerHTML = `<div class="countdown">${txt}</div>`; audio.play(left > 0 ? 'count' : 'go'); }
      } else if (cnt.innerHTML && info.stage === 'play') {
        if (!cnt.dataset.go) { cnt.dataset.go = '1'; cnt.innerHTML = '<div class="countdown">시작!</div>'; audio.play('go'); setTimeout(() => { cnt.innerHTML = ''; }, 700); }
      }
    }
    if (this.playing()) this.sendDir(false);
  }
  drawBg(ctx, id) {
    const BG = {
      yut: ['#E9C99A', '#C49365'], alkkagi: ['#B5844F', '#8B5A2B'], jegi: ['#BFE3F5', '#E9D9B3'], tuho: ['#BFE3F5', '#E3C9A0'],
      top: ['#3B4C86', '#2E2A40'], marble: ['#F4E2B8', '#E3C9A0'], land: ['#FFF1D6', '#F2DFBC'], kite: ['#7EC8F0', '#CFEAF7'],
    }[id] || ['#FFF1D6', '#E3C9A0'];
    const gr = ctx.createLinearGradient(0, 0, 0, 1080);
    gr.addColorStop(0, BG[0]); gr.addColorStop(1, BG[1]);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, 1920, 1080);
    if (id === 'yut' || id === 'alkkagi') { ctx.globalAlpha = 0.12; for (let x = 0; x < 1920; x += 90) { ctx.fillStyle = x % 180 ? '#6B3E1F' : '#fff'; ctx.fillRect(x, 0, 3, 1080); } ctx.globalAlpha = 1; }
    if (id === 'jegi' || id === 'tuho' || id === 'kite') this.roofs(ctx, id === 'kite' ? 1000 : 520);
    if (id === 'land') { ctx.globalAlpha = 0.08; for (let x = 0; x < 1920; x += 60) for (let y = 0; y < 1080; y += 60) { ctx.strokeStyle = '#8B5A2B'; ctx.strokeRect(x + 10, y + 10, 40, 40); } ctx.globalAlpha = 1; }
  }
  roofs(ctx, y) {
    for (let i = 0; i < 7; i++) {
      const x = i * 300 - 40;
      ctx.fillStyle = '#FFF1D6'; ctx.fillRect(x + 40, y, 220, 90);
      ctx.fillStyle = '#55606E';
      ctx.beginPath(); ctx.moveTo(x, y + 10); ctx.quadraticCurveTo(x + 150, y - 70, x + 300, y + 10); ctx.lineTo(x + 260, y - 25); ctx.quadraticCurveTo(x + 150, y - 85, x + 40, y - 25); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#C49365'; for (let k = 0; k < 4; k++) ctx.fillRect(x + 50 + k * 66, y, 10, 90);
    }
  }
  token(ctx, pid, x, y, r, opts = {}) {
    const p = this.player(pid);
    if (!p) return;
    ctx.save();
    ctx.globalAlpha = opts.alpha ?? 1;
    ctx.beginPath(); ctx.arc(x, y + r * 0.15, r, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = colorOf(p.char); ctx.fill();
    const im = this.img(p.char);
    if (im.complete) { ctx.save(); ctx.beginPath(); ctx.arc(x, y, r * 0.82, 0, TAU); ctx.clip(); ctx.drawImage(im, x - r * 0.82, y - r * 0.82, r * 1.64, r * 1.64); ctx.restore(); }
    ctx.lineWidth = pid === this.me() ? 6 : 3; ctx.strokeStyle = pid === this.me() ? '#E5484D' : '#fff';
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  text(ctx, s, x, y, size = 40, color = '#fff', stroke = '#5E3A1E', align = 'center') {
    ctx.font = `${size}px Jua, "Malgun Gothic", sans-serif`; ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.lineWidth = size / 6; ctx.strokeStyle = stroke; ctx.strokeText(s, x, y); ctx.fillStyle = color; ctx.fillText(s, x, y);
  }

  // ===== 윷놀이 =====
  yutPos(i) {
    const x0 = 560, y0 = 170, S = 800, n = Math.round(i) % 20;
    const side = Math.floor(n / 5), f = (n % 5) / 5;
    if (side === 0) return [x0 + S, y0 + S - S * f];
    if (side === 1) return [x0 + S - S * f, y0];
    if (side === 2) return [x0, y0 + S * f];
    return [x0 + S * f, y0 + S];
  }
  draw_yut(ctx, s) {
    ctx.fillStyle = '#F6E3C0'; ctx.strokeStyle = '#8B5A2B'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.roundRect(500, 110, 920, 920, 40); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#C49365'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(560, 170); ctx.lineTo(1360, 970); ctx.moveTo(1360, 170); ctx.lineTo(560, 970); ctx.stroke();
    ctx.strokeRect(560, 170, 800, 800);
    for (let i = 0; i < 20; i++) {
      const [x, y] = this.yutPos(i);
      const big = i % 5 === 0;
      ctx.beginPath(); ctx.arc(x, y, big ? 44 : 28, 0, TAU); ctx.fillStyle = i === 0 ? '#F4CD62' : big ? '#EB7771' : '#FFF6E6'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#8B5A2B'; ctx.stroke();
    }
    this.text(ctx, '출발·도착', 1360, 1020, 30, '#6B3E1F', '#FFF1D6');
    const ids = Object.keys(s.pos);
    const groups = {};
    for (const pid of ids) {
      const p = s.finished.includes(pid) ? 'fin' : s.pos[pid];
      (groups[p] ||= []).push(pid);
    }
    for (const [k, list] of Object.entries(groups)) {
      list.forEach((pid, j) => {
        if (k === 'fin') { const i = s.finished.indexOf(pid); this.token(ctx, pid, 1560, 250 + i * 110, 42); this.text(ctx, `${i + 1}등 완주`, 1660, 250 + i * 110, 30, '#fff', '#5E3A1E', 'left'); return; }
        const [x, y] = k === '0' ? [1460 + (j % 2) * 60, 860 + Math.floor(j / 2) * 60] : this.yutPos(+k);
        this.token(ctx, pid, x + (k === '0' ? 0 : (j - (list.length - 1) / 2) * 36), y - (k === '0' ? 0 : 6), 34);
      });
    }
    // 현재 차례
    const cur = this.player(s.cur);
    this.text(ctx, cur ? (s.cur === this.me() ? '내 차례! 스페이스바로 던지기' : `${cur.nick}의 차례`) : '', 960, 1050, 40, s.cur === this.me() ? '#FFD23F' : '#fff');
    // 윷가락
    if (s.last) {
      const age = (this.app.net.now() - s.last.at) / 1000;
      s.last.sticks.forEach((st, i) => {
        const x = 790 + i * 110, y = 560 - Math.max(0, Math.sin(Math.min(age, 0.6) / 0.6 * Math.PI)) * 180;
        ctx.save(); ctx.translate(x, y); ctx.rotate(age < 0.6 ? age * 20 + i : (i - 1.5) * 0.08);
        ctx.fillStyle = st ? '#FFF6E6' : '#C49365'; ctx.strokeStyle = '#5E3A1E'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.roundRect(-26, -120, 52, 240, 26); ctx.fill(); ctx.stroke();
        if (st) { ctx.strokeStyle = '#C49365'; ctx.beginPath(); for (let k = -80; k <= 80; k += 40) { ctx.moveTo(-12, k - 8); ctx.lineTo(12, k + 8); } ctx.stroke(); }
        if (i === 0 && st) { ctx.fillStyle = '#E5484D'; ctx.fillRect(-10, -6, 20, 12); }
        ctx.restore();
      });
      if (age > 0.6) {
        const lp = this.player(s.last.pid);
        this.text(ctx, `${s.last.name}!`, 960, 780, 110, s.last.v >= 4 ? '#FFD23F' : '#fff');
        this.text(ctx, `${lp?.nick ?? ''}${s.last.caught ? ` · ${this.player(s.last.caught)?.nick} 잡았다!` : ''}${s.last.extra ? ' · 한 번 더!' : ''}`, 960, 870, 40);
      }
    }
  }
  // ===== 알까기 =====
  akLayout() { const S = 46, cx = 960, cy = 580; return { S, cx, cy, x: (v) => cx + v * S, y: (v) => cy + v * S }; }
  draw_alkkagi(ctx, s, now) {
    const L = this.akLayout(), H = s.half;
    ctx.fillStyle = '#E9C07E'; ctx.strokeStyle = '#6B3E1F'; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.roundRect(L.x(-H) - 24, L.y(-H) - 24, H * 2 * L.S + 48, H * 2 * L.S + 48, 24); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(90,50,20,.55)'; ctx.lineWidth = 2;
    for (let i = 0; i <= 18; i++) { const v = -H + (i * 2 * H) / 18; ctx.beginPath(); ctx.moveTo(L.x(v), L.y(-H)); ctx.lineTo(L.x(v), L.y(H)); ctx.moveTo(L.x(-H), L.y(v)); ctx.lineTo(L.x(H), L.y(v)); ctx.stroke(); }
    const k = this.k();
    const prev = new Map((this.prev?.stones || []).map((x) => [x[0], x]));
    for (const st of s.stones) {
      if (!st[4]) continue;
      const pv = prev.get(st[0]) || st;
      const x = L.x(lerp(pv[2], st[2], k)), y = L.y(lerp(pv[3], st[3], k));
      const p = this.player(st[1]);
      ctx.beginPath(); ctx.arc(x + 4, y + 6, 37, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fill();
      const gr = ctx.createRadialGradient(x - 10, y - 12, 4, x, y, 38);
      gr.addColorStop(0, '#fff'); gr.addColorStop(0.3, colorOf(p?.char)); gr.addColorStop(1, '#3a2a2a');
      ctx.beginPath(); ctx.arc(x, y, 37, 0, TAU); ctx.fillStyle = gr; ctx.fill();
      ctx.lineWidth = st[1] === this.me() ? 6 : 2; ctx.strokeStyle = st[1] === this.me() ? '#E5484D' : '#fff'; ctx.stroke();
      if (this.akSel === st[0] && this.mouse.down) {
        const dx = x - this.mouse.x, dy = y - this.mouse.y, pw = Math.min(1, Math.hypot(dx, dy) / 260), a = Math.atan2(dy, dx);
        ctx.strokeStyle = `rgb(${200 + pw * 55},${200 - pw * 150},60)`; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * (60 + pw * 260), y + Math.sin(a) * (60 + pw * 260)); ctx.stroke();
        this.text(ctx, `힘 ${Math.round(pw * 100)}%`, x, y - 70, 32);
      }
    }
    const left = Math.max(0, Math.ceil((s.stageEnd - now) / 1000));
    const aimed = s.aimed.includes(this.me());
    this.text(ctx, s.stage === 'aim' ? `${s.round}라운드 조준! ${left}초 ${aimed ? '— 조준 완료 ✔ (다시 조준 가능)' : '— 내 알을 끌어당겨 놓기'}` : '탁!', 960, 1050, 40, s.stage === 'aim' ? '#FFD23F' : '#fff');
    s.aimed.forEach((pid, i) => this.token(ctx, pid, 120, 200 + i * 90, 34));
    if (s.aimed.length) this.text(ctx, '조준 완료', 120, 140, 30);
  }
  // ===== 제기차기 =====
  draw_jegi(ctx, s, now, g) {
    const ids = g.players.map((p) => p.id);
    const W = 1920 / ids.length;
    ids.forEach((pid, i) => {
      const st = s.st[pid];
      if (!st) return;
      const cx = W * i + W / 2, foot = 860, me = pid === this.me();
      ctx.fillStyle = me ? 'rgba(255,231,227,.55)' : 'rgba(255,255,255,.25)'; ctx.fillRect(W * i + 10, 150, W - 20, 880);
      ctx.beginPath(); ctx.ellipse(cx, foot + 20, 90, 28, 0, 0, TAU); ctx.strokeStyle = '#F4CD62'; ctx.lineWidth = 8; ctx.stroke();
      this.token(ctx, pid, cx, foot + 110, 60);
      // 제기 위치: launch→next 포물선
      const T = Math.max(1, st.next - st.launch), t = (now - st.launch) / T;
      let y;
      if (t < 0) y = foot; else if (t <= 1) y = foot - Math.sin(t * Math.PI) * 560; else y = foot + (t - 1) * T * 0.9;
      y = Math.min(y, 1020);
      const near = Math.abs(now - st.next) < 170;
      ctx.save(); ctx.translate(cx, y);
      ctx.fillStyle = '#E5484D'; ctx.beginPath(); ctx.arc(0, 10, 18, 0, TAU); ctx.fill();
      for (let k = -2; k <= 2; k++) { ctx.strokeStyle = ['#F4CD62', '#8ACBE9', '#ACCF8C', '#F7A8C4', '#fff'][k + 2]; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(k * 18, -40, k * 26, -70 + Math.sin(now / 90 + k) * 6); ctx.stroke(); }
      ctx.restore();
      if (near && me) { ctx.beginPath(); ctx.ellipse(cx, foot + 20, 110, 36, 0, 0, TAU); ctx.strokeStyle = '#E5484D'; ctx.lineWidth = 6; ctx.stroke(); }
      this.text(ctx, `${st.score}`, cx, 200, 56, '#FFD23F');
      this.text(ctx, st.combo > 1 ? `${st.combo} 콤보` : '', cx, 260, 36);
      if (st.last && now - st.last.at < 700) {
        const c = { PERFECT: '#FFD23F', GOOD: '#8ACBE9', MISS: '#bbb' }[st.last.j];
        this.text(ctx, st.last.j, cx, 420 - (now - st.last.at) / 12, me ? 66 : 44, c);
      }
    });
    this.text(ctx, '제기가 금색 원(발)에 닿을 때 스페이스바!', 960, 1050, 34);
  }
  // ===== 투호 =====
  tuhoAim() {
    const a = Math.max(-0.7, Math.min(0.7, Math.atan2(this.mouse.x - 960, 990 - this.mouse.y)));
    return { angle: a };
  }
  tuhoPower(held) { if (held == null) { if (!this.mouse.down) return 0; held = performance.now() - this.mouse.downAt; } return Math.min(1, held / 1300); }
  draw_tuho(ctx, s, now) {
    const X = (x) => 960 + x * 62, Y = (y) => 990 - y * 52;
    ctx.fillStyle = 'rgba(227,201,160,.9)'; ctx.beginPath(); ctx.moveTo(560, 1080); ctx.lineTo(760, 160); ctx.lineTo(1160, 160); ctx.lineTo(1360, 1080); ctx.fill();
    s.pots.forEach((p) => {
      const x = X(p.x), y = Y(p.y), r = p.r * 58;
      ctx.fillStyle = '#4C7A6E'; ctx.beginPath(); ctx.ellipse(x, y + r * 0.6, r * 0.95, r * 1.1, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#2E4A44'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.4, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#F4CD62'; ctx.lineWidth = 4; ctx.stroke();
      this.text(ctx, `${p.pts}점`, x, y + r * 1.9, 34, '#FFD23F');
    });
    const me = s.st[this.me()];
    if (me) for (const t of me.throws) {
      const f = Math.min(1, (now - t.at) / (t.land - t.at));
      const x = lerp(960, X(t.x), f), y = lerp(990, Y(t.y), f) - Math.sin(f * Math.PI) * 180;
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(Y(t.y) - 990, X(t.x) - 960) + (f - 0.5));
      ctx.strokeStyle = '#8B5A2B'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(34, 0); ctx.stroke();
      ctx.fillStyle = '#E5484D'; ctx.beginPath(); ctx.moveTo(34, 0); ctx.lineTo(22, -8); ctx.lineTo(22, 8); ctx.fill();
      ctx.restore();
      if (f >= 1 && now - t.land < 900) this.text(ctx, t.pot >= 0 ? `+${s.pots[t.pot].pts}` : '빗나감', X(t.x), Y(t.y) - 40 - (now - t.land) / 20, 48, t.pot >= 0 ? '#FFD23F' : '#ddd');
    }
    if (this.playing()) {
      const { angle } = this.tuhoAim(), pw = this.tuhoPower();
      const dist = 3 + pw * 14;
      ctx.setLineDash([14, 12]); ctx.strokeStyle = 'rgba(229,72,77,.8)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(960, 990); ctx.lineTo(X(Math.sin(angle) * (this.mouse.down ? dist : 17)), Y(Math.cos(angle) * (this.mouse.down ? dist : 17))); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(1500, 300, 50, 600);
      ctx.fillStyle = pw > 0.85 ? '#E5484D' : '#F4CD62'; ctx.fillRect(1500, 900 - pw * 600, 50, pw * 600);
      this.text(ctx, '힘', 1525, 260, 40);
    }
    this.token(ctx, this.me(), 960, 1010, 50);
    this.text(ctx, '마우스로 조준 → 누르고 있다가 놓기', 960, 120, 36);
  }
  // ===== 팽이치기 =====
  draw_top(ctx, s, now) {
    const S = 37, cx = 960, cy = 590;
    ctx.beginPath(); ctx.arc(cx, cy, s.R * S + 26, 0, TAU); ctx.fillStyle = '#8B5A2B'; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, s.R * S, 0, TAU); const gr = ctx.createRadialGradient(cx, cy, 30, cx, cy, s.R * S); gr.addColorStop(0, '#F6E3C0'); gr.addColorStop(1, '#D9B47F'); ctx.fillStyle = gr; ctx.fill();
    ctx.strokeStyle = 'rgba(139,90,43,.35)'; ctx.lineWidth = 3; for (let r = 80; r < s.R * S; r += 80) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke(); }
    const k = this.k();
    const prev = new Map((this.prev?.tops || []).map((t) => [t[0], t]));
    for (const t of s.tops) {
      const pv = prev.get(t[0]) || t;
      const x = cx + lerp(pv[1], t[1], k) * S, y = cy + lerp(pv[2], t[2], k) * S;
      const p = this.player(t[0]);
      if (!t[4]) { ctx.globalAlpha = 0.35; }
      const R = 40;
      ctx.beginPath(); ctx.arc(x + 5, y + 8, R, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fill();
      ctx.save(); ctx.translate(x, y); ctx.rotate(t[4] ? now / (40 + (100 - t[3])) : 0);
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, (i / 6) * TAU, ((i + 1) / 6) * TAU); ctx.fillStyle = i % 2 ? colorOf(p?.char) : '#FFF6E6'; ctx.fill(); }
      ctx.restore();
      ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.lineWidth = t[0] === this.me() ? 6 : 3; ctx.strokeStyle = t[0] === this.me() ? '#E5484D' : '#5E3A1E'; ctx.stroke();
      ctx.fillStyle = '#333'; ctx.fillRect(x - 40, y - 64, 80, 10); ctx.fillStyle = t[3] > 40 ? '#59B85C' : '#E5484D'; ctx.fillRect(x - 40, y - 64, 80 * Math.max(0, t[3]) / 100, 10);
      this.text(ctx, p?.nick ?? '', x, y - 86, 24);
      if (now - t[5] < 200 && t[4]) this.text(ctx, '쾅!', x, y - 120, 44, '#FFD23F');
      ctx.globalAlpha = 1;
    }
    this.text(ctx, 'WASD / 방향키로 이동 — 부딪혀서 밀어내기!', 960, 1050, 34);
  }
  // ===== 구슬치기 =====
  mbLayout() { const S = 44, cx = 760, cy = 520; return { S, cx, cy, x: (v) => cx + v * S, y: (v) => cy + v * S, start: { x: cx, y: cy + 10.5 * S } }; }
  drawMarbleField(ctx, f, L, s, small, pid) {
    ctx.beginPath(); ctx.arc(L.x(0), L.y(0), (s.ring + 1.8) * L.S, 0, TAU); ctx.fillStyle = '#EAD3A2'; ctx.fill();
    ctx.beginPath(); ctx.arc(L.x(0), L.y(0), s.ring * L.S, 0, TAU); ctx.strokeStyle = '#8B5A2B'; ctx.lineWidth = small ? 2 : 6; ctx.setLineDash([12, 10]); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(L.x(s.hole.x), L.y(s.hole.y), s.hole.r * L.S, 0, TAU); ctx.fillStyle = '#5E3A1E'; ctx.fill();
    const prev = new Map(((this.prev?.f?.[pid]?.b) || []).map((b) => [b[0], b]));
    const k = this.k();
    for (const b of f.b) {
      const pv = prev.get(b[0]) || b;
      const x = L.x(lerp(pv[1], b[1], k)), y = L.y(lerp(pv[2], b[2], k));
      const r = (b[0] === 0 ? 0.55 : 0.45) * L.S;
      const gr = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
      gr.addColorStop(0, '#fff'); gr.addColorStop(1, b[0] === 0 ? colorOf(this.player(pid)?.char) : ['#8ACBE9', '#ACCF8C', '#F7A8C4', '#F4CD62', '#B48AE0', '#7CC8EE'][b[0] % 6]);
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = gr; ctx.fill(); ctx.lineWidth = small ? 1 : 2; ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.stroke();
    }
  }
  draw_marble(ctx, s, now, g) {
    const L = this.mbLayout();
    const mine = s.f[this.me()];
    if (mine) {
      this.drawMarbleField(ctx, mine, L, s, false, this.me());
      for (const ev of mine.ev) if (now - ev.at < 900) this.text(ctx, ev.k === 'hole' ? '+30 쏙!' : '+10', L.x(ev.x), L.y(ev.y) - (now - ev.at) / 15, 50, '#FFD23F');
      if (this.mouse.down && this.playing() && !mine.busy) {
        const dx = this.mouse.sx - this.mouse.x, dy = this.mouse.sy - this.mouse.y, pw = Math.min(1, Math.hypot(dx, dy) / 280), a = Math.atan2(dy, dx);
        const sx = L.x(s.start.x), sy = L.y(s.start.y);
        ctx.strokeStyle = '#E5484D'; ctx.lineWidth = 8; ctx.setLineDash([16, 10]); ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a) * pw * 500, sy + Math.sin(a) * pw * 500); ctx.stroke(); ctx.setLineDash([]);
        this.text(ctx, `힘 ${Math.round(pw * 100)}%`, sx + 140, sy, 32);
      }
      this.text(ctx, mine.busy ? '데구르르…' : '아무 곳이나 눌러 뒤로 당겼다 놓기 (새총)', 760, 1050, 34);
    }
    const others = g.players.filter((p) => p.id !== this.me());
    others.forEach((p, i) => {
      const f = s.f[p.id];
      if (!f) return;
      const Ls = { S: 13, x: (v) => 1650 + v * 13, y: (v) => 230 + i * 215 + v * 13 };
      this.drawMarbleField(ctx, f, Ls, s, true, p.id);
      this.token(ctx, p.id, 1500, 230 + i * 215, 30);
    });
  }
  // ===== 땅따먹기 =====
  draw_land(ctx, s, now, g) {
    const C = 34, ox = (1920 - s.W * C) / 2, oy = 115;
    ctx.fillStyle = '#FFF8EA'; ctx.fillRect(ox, oy, s.W * C, s.H * C);
    const cols = g.players.map((p) => colorOf(p.char));
    if (this.grid) {
      const { o, t } = this.grid;
      for (let i = 0; i < o.length; i++) {
        const x = i % s.W, y = (i / s.W) | 0;
        if (o[i] !== '.') { ctx.fillStyle = cols[+o[i]]; ctx.globalAlpha = 0.75; ctx.fillRect(ox + x * C, oy + y * C, C, C); }
        if (t[i] !== '.') { ctx.fillStyle = cols[+t[i]]; ctx.globalAlpha = 0.4; ctx.fillRect(ox + x * C + 6, oy + y * C + 6, C - 12, C - 12); }
      }
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = 'rgba(139,90,43,.12)'; ctx.lineWidth = 1;
    for (let x = 0; x <= s.W; x++) { ctx.beginPath(); ctx.moveTo(ox + x * C, oy); ctx.lineTo(ox + x * C, oy + s.H * C); ctx.stroke(); }
    for (let y = 0; y <= s.H; y++) { ctx.beginPath(); ctx.moveTo(ox, oy + y * C); ctx.lineTo(ox + s.W * C, oy + y * C); ctx.stroke(); }
    ctx.strokeStyle = '#8B5A2B'; ctx.lineWidth = 8; ctx.strokeRect(ox, oy, s.W * C, s.H * C);
    const k = this.k();
    const prev = new Map((this.prev?.ps || []).map((p) => [p[0], p]));
    for (const p of s.ps) {
      const pv = prev.get(p[0]) || p;
      const jump = Math.abs(pv[1] - p[1]) + Math.abs(pv[2] - p[2]) > 2;
      const x = ox + (jump ? p[1] : lerp(pv[1], p[1], k)) * C + C / 2, y = oy + (jump ? p[2] : lerp(pv[2], p[2], k)) * C + C / 2;
      this.token(ctx, p[0], x, y, 24, { alpha: p[5] ? 0.5 : 1 });
    }
  }
  // ===== 연날리기 =====
  draw_kite(ctx, s, now, g) {
    const S = 46, ox = 40, oy = 70;
    const X = (v) => ox + v * S, Y = (v) => oy + v * S;
    for (let i = 0; i < 6; i++) { const x = ((now / 60 + i * 400) % 2300) - 200; ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(x, 160 + (i % 3) * 230, 120, 40, 0, 0, TAU); ctx.fill(); }
    // 바람
    const [wx, wy] = s.wind;
    ctx.save(); ctx.translate(1780, 170); ctx.rotate(Math.atan2(wy, wx));
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(-50, 0); ctx.lineTo(50, 0); ctx.lineTo(28, -20); ctx.moveTo(50, 0); ctx.lineTo(28, 20); ctx.stroke(); ctx.restore();
    this.text(ctx, `바람 ${Math.hypot(wx, wy).toFixed(1)}`, 1780, 240, 30);
    for (const c of s.coins) {
      const x = X(c[1]), y = Y(c[2]), r = c[3] > 10 ? 26 : 20;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = c[3] > 10 ? '#FFD23F' : '#E8B84A'; ctx.fill(); ctx.strokeStyle = '#8B5A2B'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#7EC8F0'; ctx.fillRect(x - r * 0.3, y - r * 0.3, r * 0.6, r * 0.6);
    }
    for (const o of s.obs) {
      const x = X(o[2]), y = Y(o[3]);
      if (o[1] === 'crow') { this.text(ctx, '🐦‍⬛', x, y, 60, '#222', 'rgba(0,0,0,0)'); ctx.fillStyle = '#222'; ctx.beginPath(); ctx.ellipse(x, y, 34, 20, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - 10, y); ctx.lineTo(x - 50, y - 30 * Math.sin(now / 80)); ctx.lineTo(x + 10, y); ctx.lineTo(x + 50, y - 30 * Math.sin(now / 80)); ctx.fill(); ctx.fillStyle = '#F4CD62'; ctx.beginPath(); ctx.moveTo(x + 30, y - 4); ctx.lineTo(x + 46, y); ctx.lineTo(x + 30, y + 4); ctx.fill(); }
      else { ctx.fillStyle = 'rgba(70,70,90,.85)'; for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.arc(x + k * 45, y + Math.abs(k) * 10, 55, 0, TAU); ctx.fill(); } this.text(ctx, '⚡', x, y + 60, 40, '#FFD23F'); }
    }
    const k = this.k();
    const prev = new Map((this.prev?.ks || []).map((q) => [q[0], q]));
    g.players.forEach((p, i) => {
      const kk = s.ks.find((q) => q[0] === p.id);
      if (!kk) return;
      const pv = prev.get(p.id) || kk;
      const x = X(lerp(pv[1], kk[1], k)), y = Y(lerp(pv[2], kk[2], k));
      const ax = 200 + i * ((1920 - 400) / Math.max(1, g.players.length - 1)), ay = 1080;
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + x) / 2, y + 300, x, y + 40); ctx.stroke();
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(now / 300 + i) * 0.12 + (kk[4] ? Math.sin(now / 40) * 0.6 : 0));
      ctx.globalAlpha = kk[5] && Math.floor(now / 100) % 2 ? 0.4 : 1;
      ctx.fillStyle = '#FFF6E6'; ctx.strokeStyle = colorOf(p.char); ctx.lineWidth = 8;
      ctx.beginPath(); ctx.rect(-42, -54, 84, 108); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-42, -54); ctx.lineTo(42, 54); ctx.moveTo(42, -54); ctx.lineTo(-42, 54); ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = colorOf(p.char); ctx.beginPath(); ctx.arc(0, 0, 16, 0, TAU); ctx.fill();
      ctx.fillStyle = '#7EC8F0'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, TAU); ctx.fill();
      ctx.strokeStyle = colorOf(p.char); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, 54); for (let t = 1; t < 6; t++) ctx.lineTo(Math.sin(now / 150 + t) * 14, 54 + t * 22); ctx.stroke();
      ctx.restore();
      this.text(ctx, p.nick, x, y - 76, p.id === this.me() ? 32 : 24, p.id === this.me() ? '#FFD23F' : '#fff');
    });
  }
}
