// 주루마블 클라이언트 진입점
import { Engine } from './engine.js';
import { World } from './world.js';
import { BoardView } from './board.js';
import { Net } from './net.js';
import { UI, esc } from './ui.js';
import { MinigameScreen } from './minigames.js';
import { audio } from './audio.js';
import { ModelViewer } from './viewer.js';
import { CONFIG } from '/shared/config.js';
import { TILE_TYPES, MINIGAME_IDS } from '/shared/defs.js';

const MG_PHASES = new Set(['MINIGAME_INSTRUCTION', 'MINIGAME_READY', 'MINIGAME_COUNTDOWN', 'MINIGAME_PLAY', 'MINIGAME_RESULT']);

class App {
  async init() {
    const boardData = window.__JURU_BOARD__ || await (await fetch('/shared/board-data.json')).json();
    // 칸 글자(텍스처)를 Jua 로 그리기 전에 글꼴을 기다림 (최대 3초, 실패해도 진행)
    try { await Promise.race([Promise.all(['66px Jua', '20px "Gowun Dodum"'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 3000))]); } catch {}
    this.E = new Engine(document.getElementById('gl'));
    this.world = new World(this.E, boardData);
    this.board = new BoardView(this.E, this.world, document.getElementById('labels'));
    this.net = new Net();
    this.ui = new UI(this);
    this.mg = new MinigameScreen(this);
    this.viewer = new ModelViewer(this); // (테스트용) 캐릭터 모델 보기
    this.room = null; this.state = null; this.you = null; this.spectator = false;
    this.bindNet();
    this.bindKeys();
    document.addEventListener('pointerdown', () => { audio.init(); if (!audio.bgmOn) audio.startBgm('menu'); }, { once: true });
    if (this.net.hasSaved?.()) this.boot(true); // 재접속할 자리가 있으면 메뉴 대신 "재접속 중" 표시
    await this.net.restore?.(); // 새로고침·탭 다시 열기 시 이전 자리 찾기
    if (!this.net.session) this.boot(false);
    await this.net.connect();
    if (window.__JURU_LOCAL__) this.ui.toast('체험판: 방을 만들면 봇 3명이 자동으로 들어옵니다!');
    if (this.net.session) this.net.send({ t: 'resume', code: this.net.session.code, token: this.net.session.token });
    else if (this.mgTestId()) { if (!this.ui.prefs.nick) this.ui.prefs.nick = '테스터'; this.solo(this.mgTestId()); } // 미니게임 단위 테스트
    let last = performance.now();
    const loop = (t) => {
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      this.E.time = t / 1000;
      this.world.update(dt, t / 1000);
      this.board.update(dt, t / 1000);
      this.viewer.update(dt, t / 1000);
      if (this.ui.screen !== 'mg') this.E.render(this.viewer.on && !this.viewer.v.bg ? [] : this.world.statics); // 모델 보기에서 배경 끔이면 정적 배경 생략
      else this.mg.frame();
      this.ui.tickCoins(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    window.__juru = this; // 디버그용
  }
  // 재접속 대기 화면: 성공하면 대기실/게임 화면으로 바뀌고, 실패·시간 초과면 메뉴로
  boot(on) {
    let el = document.getElementById('boot');
    clearTimeout(this.bootTimer);
    if (on) {
      if (!el) {
        el = document.createElement('div');
        el.id = 'boot'; el.className = 'wood';
        el.textContent = '🏮 게임에 다시 연결하는 중…';
        document.getElementById('stage').appendChild(el);
      }
      this.ui.show('boot');
      this.bootTimer = setTimeout(() => this.boot(false), 8000);
      return;
    }
    el?.remove();
    if (this.ui.screen === 'boot') this.ui.show('menu');
  }
  isHost() { return !!this.room && this.room.hostId === this.you; }
  inGame() { return this.room?.phase === 'GAME'; }
  me() { return this.state?.players.find((p) => p.id === this.you); }
  nickOf(id) { return this.state?.players.find((p) => p.id === id)?.nick ?? ''; }
  create() { this.net.send({ t: 'create', nick: this.ui.prefs.nick, char: this.ui.prefs.char }); }
  // ---- 검수용 솔로 플레이 (나중에 뺄 기능): 방을 만들고 최소 인원까지 봇을 채운 뒤 바로 시작 ----
  solo(mgTest = null) { this.soloRun = { count: 0, wait: false, mgTest }; this.create(); }
  // 미니게임 단위 테스트: 주소 뒤에 ?mg=tuho 처럼 붙이면 보드 없이 그 미니게임만 봇과 반복
  mgTestId() { try { const id = new URLSearchParams(location.search).get('mg'); return MINIGAME_IDS.includes(id) ? id : null; } catch { return null; } }
  soloStep(m) {
    const s = this.soloRun;
    if (!s || m.phase !== 'LOBBY' || m.hostId !== this.you) return;
    if (m.players.length !== s.count) { s.count = m.players.length; s.wait = false; }
    if (m.players.length >= m.minPlayers) { this.soloRun = null; this.net.send(s.mgTest ? { t: 'start', mgTest: s.mgTest } : { t: 'start' }); return; }
    if (!s.wait) { s.wait = true; this.net.send({ t: 'addBot' }); }
  }
  // ---- 검수용 솔로 플레이 끝 ----
  join(code) { this.net.send({ t: 'join', code, nick: this.ui.prefs.nick, char: this.ui.prefs.char }); }
  spectate(code) { this.net.send({ t: 'spectate', code }); }
  leave() {
    if (this.room?.phase === 'LOBBY') this.net.send({ t: 'leave' });
    this.net.clearSession();
    this.net.wantOpen = false;
    this.net.ws?.close();
    setTimeout(() => this.reloadHome(), 150);
  }
  // 새로고침해서 메인 화면으로. 미니게임 테스트(?mg=) 중이었다면 주소에서 mg 를 빼서 테스트가 다시 시작되지 않게 함
  reloadHome() {
    try { const u = new URL(location.href); if (u.searchParams.has('mg')) { u.searchParams.delete('mg'); location.replace(u.href); return; } } catch {}
    location.reload();
  }
  bindNet() {
    const N = this.net;
    N.on('joined', (m) => { this.you = m.you; this.spectator = m.spectator; if (m.resumed) this.ui.toast('게임에 재접속했습니다!'); });
    N.on('error', (m) => {
      this.ui.toast(m.msg, true);
      if (m.code === 'RESUME_FAIL' || m.code === 'NO_ROOM') { if (N.session && !this.room) N.clearSession(); this.boot(false); }
    });
    N.on('roomClosed', (m) => {
      this.room = null;
      this.ui.toast(`${m.by || '방장'}님이 게임을 즉시 종료했습니다. 메인 화면으로 돌아갑니다.`, true);
      N.wantOpen = false;
      setTimeout(() => { N.ws?.close(); this.reloadHome(); }, 1200);
    });
    N.on('kicked', () => { this.ui.toast('방에서 내보내졌습니다.', true); setTimeout(() => this.reloadHome(), 1200); });
    N.on('close', () => document.getElementById('conn').classList.remove('hidden'));
    N.on('open', () => document.getElementById('conn').classList.add('hidden'));
    N.on('room', (m) => this.onRoom(m));
    N.on('game', (m) => this.onGame(m));
    N.on('fx', (m) => this.onFx(m.fx));
    N.on('mg', (m) => this.mg.onSnap(m));
  }
  bindKeys() {
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      if (e.code === 'Escape') document.getElementById('modal').innerHTML = '';
      if (e.code === 'Space' && !e.repeat) {
        if (this.mg.readyPrompt) { e.preventDefault(); this.ui.answer(this.mg.readyPrompt, true); this.mg.readyPrompt = null; return; }
        if (this.ui.screen === 'game' && this.ui.primaryAction()) e.preventDefault();
      }
      if (e.code === 'KeyM' && this.ui.screen === 'game') document.getElementById('h-map')?.click();
    });
  }
  music(track) { if (audio.bgmOn) audio.track = track; else if (audio.ctx) audio.startBgm(track); }

  onRoom(m) {
    this.room = m;
    if (this.soloRun) this.soloStep(m); // 검수용 솔로 플레이
    if (m.phase === 'LOBBY') {
      this.boot(false);
      this.state = null;
      this.ui.show('lobby');
      this.ui.renderLobby(m);
      document.getElementById('prompt').innerHTML = '';
      document.getElementById('overlay').innerHTML = '';
      this.board.syncPlayers([]);
      this.board.setCam('menu');
      this.music('menu');
    }
  }
  onGame(g) {
    const first = !this.state;
    document.getElementById('boot')?.remove(); clearTimeout(this.bootTimer);
    this.state = g;
    this.board.myId = this.you;
    this.board.applyState(g);
    this.world.setNight(g.night);
    if (g.phase === 'GAME_RESULT' && g.result) {
      if (this.ui.screen !== 'result') {
        this.ui.show('result');
        const order = g.result.standings.map((s) => s.pid);
        this.board.lineUpForResult(order);
        this.board.setCrowns(g.result.winners);
        this.music('result');
      }
      this.ui.renderResult(g);
      document.getElementById('prompt').innerHTML = '';
      return;
    }
    const inMg = MG_PHASES.has(g.phase) && g.mg && g.mg.stage !== 'select';
    if (inMg) { if (g.mg.stage !== 'result') this.ui.clearOverlay('center-panel'); this.ui.show('mg'); this.mg.renderHud(g); this.music('minigame'); }
    else {
      if (this.ui.screen !== 'game') { this.ui.show('game'); this.mg.hudKey = null; if (g.current) this.board.follow(g.current); }
      this.music(g.night ? 'night' : 'board');
    }
    if (first) { this.board.setCam(g.turn ? 'follow' : 'intro', { pid: g.current }); this.board.setCrowns([]); }
    this.ui.renderGame(g);
    this.ui.renderPrompt(g);
    this.ui.renderMission(g);
  }
  onFx(f) {
    const B = this.board, U = this.ui, P = this.state?.players || [];
    const av = (pid) => B.avatars.get(pid);
    const posOf = (pid) => av(pid)?.pos || [0, 0, 0];
    switch (f.type) {
      case 'intro': B.setCam('intro'); U.banner('주루마블', '주루마을 전통놀이 대잔치 개막!', 3200); audio.play('lap'); break;
      case 'orderRoll': U.orderRoll(f, P); audio.play('dice'); break;
      case 'order': U.showOrder(f.order, P); break;
      case 'daynight': this.world.setNight(f.night); U.banner(f.night ? '🌙 밤이 되었습니다' : '☀️ 아침이 밝았습니다', f.night ? '등불이 켜지고 도깨비가 활발해집니다' : '산신령이 깨어났습니다'); break;
      case 'turn': U.banner(`${f.turn}턴`, `전체 ${this.state?.maxTurns ?? ''}턴`, 1500); audio.play('count'); break;
      case 'focus': B.follow(f.pid); if (f.pid === this.you) { U.banner('내 차례!', '', 1200); audio.play('go'); } U.sel = { slot: null, target: null, number: null, cart: [] }; break;
      case 'dice': B.rollDice(f.pid, f.dice); setTimeout(() => B.floatText(posOf(f.pid), `${f.total}칸!`, 'big'), 1100); break;
      case 'move': B.move(f.pid, f.path); break;
      case 'warp': B.warp(f.moves); audio.play('item'); break;
      case 'coin': B.coinText(f.pid, f.delta); audio.play(f.delta > 0 ? 'coin' : 'coinLoss'); break;
      case 'tile': B.floatText(posOf(f.pid), TILE_TYPES[f.tile]?.name ?? '', ''); break;
      case 'lap': U.banner(`${this.nickOf(f.pid)} ${f.lap}바퀴 완주!`, `${f.place}등 완주 보너스 +${f.bonus}C`, 2400); audio.play('lap'); B.emote(f.pid, 'joy', 2); break;
      case 'npc':
        B.floatText(posOf(f.pid), f.npc === 'sansin' ? '⛰ 산신령 등장!' : '👹 도깨비 등장!', '');
        audio.play('key');
        if (f.npc === 'sansin') B.emote(f.pid, f.good ? 'joy' : 'sad', 1.5); else B.emote(f.pid, 'panic', 1.2);
        break;
      case 'card': U.showCard(f.key); audio.play('key'); B.emote(f.pid, 'jump', 1); break;
      case 'item': B.floatText(posOf(f.pid), `${CONFIG.items[f.item].icon} ${CONFIG.items[f.item].name}!`, ''); audio.play('item'); if (f.target) B.emote(f.target, 'panic', 1.2); break;
      case 'gotItem': B.floatText(posOf(f.pid), `🧧 ${CONFIG.items[f.item].name} 획득`, ''); audio.play('item'); break;
      case 'reflect': B.floatText(posOf(f.pid), '🪞 반사!', ''); audio.play('hit'); break;
      case 'blocked': B.floatText(posOf(f.pid), '🛡 방어!', ''); audio.play('hit'); break;
      case 'emote': B.emote(f.pid, f.emote, 1.8); if (f.emote === 'cry' || f.emote === 'sad') audio.play('bad'); break;
      case 'mission': U.missionDone = {}; audio.play('mission'); for (const pid of f.pids) B.emote(pid, 'panic', 1.2); break;
      case 'missionDone': U.missionDone = { ...(U.missionDone || {}), [f.pid]: f.result }; if (f.result === 'done') B.emote(f.pid, 'joy', 1.5); if (this.state) U.renderMission(this.state); break;
      case 'shop': B.floatText(posOf(f.pid), '🏪 어서 오시오!', ''); break;
      case 'secret': U.banner('🗝 비밀 통로 개방!', `${this.nickOf(f.pid)}이(가) 대나무 숲 비밀 길을 찾았다`, 2000); break;
      case 'mgSelect': B.setCam('overview'); U.mgSelect(f); this.music('minigame'); break;
      case 'mgResult': U.mgResult(f, P); audio.play(f.ranking[0]?.pid === this.you ? 'win' : 'go'); break;
      case 'final': audio.play('final'); U.banner('게임 종료!', '최종 결과 발표', 2600); break;
      default: break;
    }
  }
  // 결과 화면 캡처 (3D 장면 + 결과표를 한 장의 PNG로)
  capture() {
    const g = this.state;
    if (!g?.result) return;
    const c = document.createElement('canvas');
    c.width = 1920; c.height = 1080;
    const x = c.getContext('2d');
    this.E.render(this.world.statics);
    x.drawImage(this.E.canvas, 0, 0, 1920, 1080);
    x.fillStyle = 'rgba(255,241,214,.93)';
    x.beginPath(); x.roundRect(60, 560, 1800, 480, 30); x.fill();
    x.strokeStyle = '#C49365'; x.lineWidth = 6; x.stroke();
    x.font = '80px Jua, "Malgun Gothic", sans-serif'; x.textAlign = 'center'; x.fillStyle = '#fff'; x.strokeStyle = '#5E3A1E'; x.lineWidth = 10;
    const title = `👑 ${g.result.winners.map((id) => this.nickOf(id)).join(', ')} 우승!`;
    x.strokeText(title, 960, 120); x.fillText(title, 960, 120);
    const cols = ['순위', '플레이어', '최종 코인', '완주', '완주 보너스', '미니게임 1등', '평균 순위', '술 미션', '음주 완료', '아이템', '황금 열쇠'];
    const cx = [130, 330, 620, 800, 960, 1140, 1320, 1470, 1610, 1730, 1830];
    x.font = '28px Jua, "Malgun Gothic", sans-serif'; x.fillStyle = '#8B6A50';
    cols.forEach((t, i) => x.fillText(t, cx[i], 620));
    x.font = '36px Jua, "Malgun Gothic", sans-serif';
    g.result.standings.forEach((s, r) => {
      const y = 690 + r * 72;
      const vals = [s.rank, this.nickOf(s.pid), `${s.coins}C`, s.laps, s.lapBonus, s.mgWins, s.mgAvg ?? '-', s.drinkMissions, s.drinkDone, s.itemsUsed, s.keys];
      x.fillStyle = r === 0 ? '#C0392B' : '#4A2F1C';
      vals.forEach((v, i) => x.fillText(String(v), cx[i], y));
    });
    x.font = '24px Jua, "Malgun Gothic", sans-serif'; x.fillStyle = '#8B6A50';
    x.fillText(`주루마블 JURU MARBLE · ${new Date().toLocaleString('ko-KR')} · 음주 기록은 통계용이며 순위와 무관합니다`, 960, 1020);
    const a = document.createElement('a');
    a.download = `주루마블_결과_${Date.now()}.png`;
    a.href = c.toDataURL('image/png');
    a.click();
    this.ui.toast('결과 이미지를 저장했습니다!');
  }
}

new App().init().catch((e) => {
  console.error(e);
  document.body.insertAdjacentHTML('beforeend', `<div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#FFF1D6;font-size:28px;z-index:99;padding:40px;text-align:center">게임을 시작하지 못했습니다: ${esc(e.message)}<br>WebGL을 지원하는 최신 Chrome / Edge 브라우저를 사용해 주세요.</div>`);
});
