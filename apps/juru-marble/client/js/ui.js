// 화면 UI: 메뉴, 대기실, 게임 HUD, 입력 프롬프트, 연출 오버레이, 결과, 설정
import { CONFIG } from '/shared/config.js';
import { CHARACTERS, CHARACTER_IDS, TILE_TYPES, MINIGAME_IDS, MINIGAME_HELP } from '/shared/defs.js';
import { portraitColors } from './characters.js';
import { audio } from './audio.js';

const $ = (s, r = document) => r.querySelector(s);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MG_ICON = { yut: '🪵', alkkagi: '⚫', jegi: '🪶', tuho: '🏺', top: '🌀', marble: '🔮', land: '🗺️', kite: '🪁' };
export { MG_ICON };

export function portrait(charId, cls = '') {
  const c = portraitColors(charId);
  // 일러스트 초상화가 있는 캐릭터(예: 제울스)는 SVG 대신 그 이미지를 씀
  if (c.portraitUrl) return `<span class="portrait ${cls}" style="border-color:${c.accent}"><img src="${c.portraitUrl}" alt="${esc(c.name)}" draggable="false"></span>`;
  const ears = {
    cat: `<path d="M18 38 L24 8 L42 26Z" fill="${c.fur}"/><path d="M82 38 L76 8 L58 26Z" fill="${c.fur}"/><path d="M24 30 L26 16 L36 26Z" fill="${c.inner}"/><path d="M76 30 L74 16 L64 26Z" fill="${c.inner}"/>`,
    dog: `<ellipse cx="16" cy="52" rx="11" ry="22" fill="${c.inner}" transform="rotate(20 16 52)"/><ellipse cx="84" cy="52" rx="11" ry="22" fill="${c.inner}" transform="rotate(-20 84 52)"/>`,
    rabbit: `<ellipse cx="36" cy="16" rx="9" ry="24" fill="${c.fur}" stroke="#ddd"/><ellipse cx="64" cy="16" rx="9" ry="24" fill="${c.fur}" stroke="#ddd"/><ellipse cx="36" cy="18" rx="4.5" ry="17" fill="${c.inner}"/><ellipse cx="64" cy="18" rx="4.5" ry="17" fill="${c.inner}"/>`,
    bear: `<circle cx="22" cy="28" r="12" fill="${c.fur}"/><circle cx="78" cy="28" r="12" fill="${c.fur}"/><circle cx="22" cy="28" r="6" fill="${c.inner}"/><circle cx="78" cy="28" r="6" fill="${c.inner}"/>`,
    hamster: `<circle cx="26" cy="30" r="9" fill="${c.inner}"/><circle cx="74" cy="30" r="9" fill="${c.inner}"/>`,
  }[charId] || '';
  return `<span class="portrait ${cls}" style="border-color:${c.accent}"><svg viewBox="0 0 100 100">
    <rect width="100" height="100" fill="${c.hanbok}"/>
    ${ears}
    <ellipse cx="50" cy="58" rx="36" ry="32" fill="${c.fur}" stroke="${charId === 'rabbit' ? '#e6e6e6' : 'none'}"/>
    ${charId === 'hamster' ? `<circle cx="24" cy="68" r="12" fill="${c.muzzle}"/><circle cx="76" cy="68" r="12" fill="${c.muzzle}"/>` : ''}
    <ellipse cx="50" cy="70" rx="14" ry="10" fill="${c.muzzle}"/>
    <ellipse cx="37" cy="56" rx="5" ry="6.5" fill="#2B2230"/><ellipse cx="63" cy="56" rx="5" ry="6.5" fill="#2B2230"/>
    <circle cx="38.5" cy="54" r="1.8" fill="#fff"/><circle cx="64.5" cy="54" r="1.8" fill="#fff"/>
    <ellipse cx="27" cy="68" rx="6" ry="3.5" fill="#FF9AA8" opacity=".7"/><ellipse cx="73" cy="68" rx="6" ry="3.5" fill="#FF9AA8" opacity=".7"/>
    <ellipse cx="50" cy="66" rx="3" ry="2.2" fill="#5A3A3A"/><path d="M45 72 Q50 76 55 72" stroke="#7A3A3A" stroke-width="2" fill="none"/>
  </svg></span>`;
}
const tileDot = (type) => `<span class="tile-dot" style="background:${TILE_TYPES[type].color}" title="${TILE_TYPES[type].name}">${TILE_TYPES[type].glyph}</span>`;

export class UI {
  constructor(app) {
    this.app = app;
    this.prefs = Object.assign({ nick: '', char: CHARACTER_IDS[0], bgm: 0.5, sfx: 0.7, ui: 1, big: false, hideCode: false }, (() => { try { return JSON.parse(localStorage.getItem('juru.prefs') || '{}'); } catch { return {}; } })());
    if (!CHARACTER_IDS.includes(this.prefs.char)) this.prefs.char = CHARACTER_IDS[0]; // 숨긴 캐릭터(예: 예전 기본값 고양이)를 저장해 둔 경우
    this.screen = null;
    this.sel = { slot: null, target: null, number: null, cart: [] };
    this.lastPromptKey = '';
    this.logCollapsed = false;
    this.applyPrefs();
    this.renderMenu();
    this.show('menu');
    window.addEventListener('resize', () => this.fit());
    this.fit();
    document.addEventListener('click', (e) => { if (e.target.closest('button')) audio.play('click'); }, true);
  }
  savePrefs() { try { localStorage.setItem('juru.prefs', JSON.stringify(this.prefs)); } catch {} this.applyPrefs(); }
  applyPrefs() {
    audio.setVolumes(this.prefs.bgm, this.prefs.sfx);
    document.documentElement.style.setProperty('--ui', this.prefs.ui);
    document.body.classList.toggle('big-text', !!this.prefs.big);
    this.fit();
  }
  fit() {
    const s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    const st = $('#stage');
    st.style.transform = `translate(${(window.innerWidth - 1920 * s) / 2}px, ${(window.innerHeight - 1080 * s) / 2}px) scale(${s})`;
    // UI 크기 조절: HUD 요소만 확대/축소
    for (const el of document.querySelectorAll('.top-bar,.players-panel,.bottom-bar,.log')) el.style.zoom = this.prefs.ui;
  }
  show(name) {
    if (this.screen === name) return;
    this.screen = name;
    for (const el of document.querySelectorAll('.screen')) el.classList.toggle('on', el.id === 'scr-' + name);
  }
  toast(msg, err = false) {
    const el = document.createElement('div');
    el.className = 'toast' + (err ? ' err' : '');
    el.textContent = msg;
    $('#toasts').appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  // ================= 메뉴 =================
  renderMenu() {
    const el = $('#scr-menu');
    el.innerHTML = `
      <div class="menu-wrap"><div class="logo">주루마블<small>JURU MARBLE</small></div></div>
      <div class="menu-box hanji dc">
        <div class="row" style="margin-bottom:22px">${portrait(this.prefs.char)}<input id="m-nick" class="field" style="flex:1" maxlength="12" placeholder="닉네임" value="${esc(this.prefs.nick)}"></div>
        <button class="btn big" id="m-start">🏮 게임 시작</button>
        <div class="row"><button class="btn sky" id="m-create" style="flex:1">방 만들기</button><button class="btn lime" id="m-join" style="flex:1">방 참가하기</button></div>
        <div class="row"><button class="btn yellow small" id="m-char" style="flex:1">캐릭터 선택</button><button class="btn wood-btn small" id="m-set" style="flex:1">환경설정</button></div>
        <div class="row"><button class="btn small" id="m-solo" style="flex:1">🤖 솔로 플레이 (검수용 · 봇 3명)</button></div>
        <div class="row"><button class="btn wood-btn small" id="m-help" style="flex:1">게임 설명</button><button class="btn wood-btn small" id="m-quit" style="flex:1">종료</button></div>
      </div>
      <div class="menu-right hanji dc" style="font-size:24px;line-height:1.5">
        <div style="font-size:34px;margin-bottom:6px">🎉 주루마을 전통놀이 대잔치</div>
        <div style="font-family:'Gowun Dodum',sans-serif;font-weight:bold">4~5명이 함께 한옥 마을을 돌며 엽전을 모으는 파티 보드게임! 매 턴 전통놀이 미니게임이 열립니다. 정해진 턴이 끝났을 때 코인이 가장 많은 사람이 우승!</div>
      </div>
      <div class="menu-test hanji">
        <div class="t">🧪 테스트 메뉴</div>
        <button class="btn small yellow" id="m-viewer">🧍 캐릭터 모델 보기</button>
        <button class="btn small lime" id="m-mgtest">🎯 미니게임 따로 테스트</button>
      </div>`;
    const nick = () => { this.prefs.nick = $('#m-nick').value.trim(); this.savePrefs(); return this.prefs.nick; };
    const need = () => { if (!nick()) { this.toast('닉네임을 입력하세요!', true); $('#m-nick').focus(); return false; } return true; };
    $('#m-start').onclick = () => { if (need()) this.joinDialog(true); };
    $('#m-create').onclick = () => { if (need()) this.app.create(); };
    $('#m-join').onclick = () => { if (need()) this.joinDialog(false); };
    $('#m-char').onclick = () => this.charDialog();
    $('#m-set').onclick = () => this.settingsDialog();
    $('#m-solo').onclick = () => { if (need()) this.app.solo(); }; // 검수용 솔로 플레이 — 나중에 이 줄과 #m-solo 버튼, main.js 의 solo 부분을 지우면 됨
    $('#m-help').onclick = () => this.howtoDialog();
    $('#m-viewer').onclick = () => this.app.viewer.open(); // (테스트용) viewer.js
    $('#m-mgtest').onclick = () => this.mgTestDialog();
    $('#m-quit').onclick = () => { window.close(); this.toast('브라우저 창/탭을 닫으면 종료됩니다.'); };
  }
  modal(html, onClose) {
    const m = $('#modal');
    m.innerHTML = `<div class="back"></div><div class="mbox hanji dc">${html}</div>`;
    const close = () => { m.innerHTML = ''; onClose?.(); };
    m.querySelector('.back').onclick = close;
    return { root: m.querySelector('.mbox'), close };
  }
  joinDialog(withCreate) {
    const { root, close } = this.modal(`<h2>${withCreate ? '게임 시작' : '방 참가하기'}</h2>
      <div class="col">
        ${withCreate ? '<button class="btn big sky" id="j-create">새 방 만들기</button><div style="text-align:center;font-size:26px;color:#8B6A50">또는 친구 방 코드 입력</div>' : ''}
        <div class="row"><input id="j-code" class="field" style="flex:1;font-size:48px;letter-spacing:10px;text-transform:uppercase" maxlength="6" placeholder="방 코드"><button class="btn lime" id="j-go">참가</button></div>
        <button class="btn wood-btn small" id="j-spec">👀 관전자로 입장</button>
        <button class="btn wood-btn small" id="j-x">닫기</button>
      </div>`);
    if (withCreate) root.querySelector('#j-create').onclick = () => { close(); this.app.create(); };
    const code = () => root.querySelector('#j-code').value.trim().toUpperCase();
    root.querySelector('#j-go').onclick = () => { if (code()) { close(); this.app.join(code()); } };
    root.querySelector('#j-spec').onclick = () => { if (code()) { close(); this.app.spectate(code()); } };
    root.querySelector('#j-code').onkeydown = (e) => { if (e.key === 'Enter') root.querySelector('#j-go').click(); };
    root.querySelector('#j-x').onclick = close;
    setTimeout(() => root.querySelector('#j-code').focus(), 50);
  }
  charDialog() {
    const { root, close } = this.modal(`<h2>캐릭터 선택</h2><div class="char-pick" style="justify-content:center">${CHARACTER_IDS.map((id) => `<div class="opt ${this.prefs.char === id ? 'sel' : ''}" data-c="${id}">${portrait(id)}${CHARACTERS[id].name}</div>`).join('')}</div>
      <p style="font-size:24px;text-align:center;color:#8B6A50">대기실에서도 바꿀 수 있어요. 다른 사람이 먼저 고른 캐릭터는 선택할 수 없습니다.</p><div style="text-align:center"><button class="btn" id="c-ok">확인</button></div>`, () => this.renderMenu());
    root.querySelectorAll('.opt').forEach((o) => { o.onclick = () => { this.prefs.char = o.dataset.c; this.savePrefs(); root.querySelectorAll('.opt').forEach((x) => x.classList.toggle('sel', x === o)); }; });
    root.querySelector('#c-ok').onclick = close;
  }
  settingsDialog() {
    const p = this.prefs;
    const { root, close } = this.modal(`<h2>환경설정</h2><div class="col" style="gap:20px">
      <div class="setting-row">🎵 배경음악 <input type="range" id="s-bgm" min="0" max="1" step="0.05" value="${p.bgm}"></div>
      <div class="setting-row">🔔 효과음 <input type="range" id="s-sfx" min="0" max="1" step="0.05" value="${p.sfx}"></div>
      <div class="setting-row">🔍 UI 크기 <input type="range" id="s-ui" min="0.75" max="1.3" step="0.05" value="${p.ui}"></div>
      <div class="setting-row">🔠 방송용 큰 글씨 <button class="toggle ${p.big ? 'on' : ''}" id="s-big"></button></div>
      <div class="setting-row">🙈 방 코드 숨기기 (방송용) <button class="toggle ${p.hideCode ? 'on' : ''}" id="s-hide"></button></div>
      <div class="setting-row">🖥 전체 화면 <button class="btn small sky" id="s-fs">전체 화면 전환 (F11)</button></div>
      <div style="font-size:20px;color:#8B6A50;font-family:'Gowun Dodum',sans-serif;font-weight:bold">테두리 없는 창 모드: 동봉된 start-app.bat / start-app.sh 로 실행하면 주소창 없는 앱 창으로 열립니다. OBS는 '게임 캡처' 대신 '윈도우 캡처' 또는 '브라우저 소스'를 사용하세요.</div>
      ${this.app.inGame() ? '<button class="btn wood-btn small" id="s-leave">방 나가기 (재접속 가능)</button>' : ''}
      ${this.app.isHost() && this.app.inGame() ? '<button class="btn wood-btn small" id="s-skip">⏩ (방장) 멈춘 입력 강제 진행</button>' : ''}
      ${this.app.isHost() && this.app.inGame() ? '<button class="btn small" id="s-end" style="background:#C0392B">⛔ (방장·검수용) 게임 즉시 종료</button>' : ''}
      <div style="text-align:center"><button class="btn" id="s-ok">닫기</button></div></div>`);
    const upd = () => { p.bgm = +root.querySelector('#s-bgm').value; p.sfx = +root.querySelector('#s-sfx').value; p.ui = +root.querySelector('#s-ui').value; this.savePrefs(); };
    for (const id of ['#s-bgm', '#s-sfx', '#s-ui']) root.querySelector(id).oninput = upd;
    root.querySelector('#s-big').onclick = (e) => { p.big = !p.big; e.target.classList.toggle('on', p.big); this.savePrefs(); };
    root.querySelector('#s-hide').onclick = (e) => { p.hideCode = !p.hideCode; e.target.classList.toggle('on', p.hideCode); this.savePrefs(); if (this.app.room) this.renderLobby(this.app.room); };
    root.querySelector('#s-fs').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); };
    root.querySelector('#s-leave')?.addEventListener('click', () => { close(); this.app.leave(); });
    root.querySelector('#s-skip')?.addEventListener('click', () => { this.app.net.send({ t: 'hostSkip' }); this.toast('대기 중인 입력을 기본값으로 진행했습니다.'); });
    root.querySelector('#s-end')?.addEventListener('click', () => this.endGameDialog());
    root.querySelector('#s-ok').onclick = close;
  }
  // (검수용) 게임 즉시 종료 확인 창 — 확인하면 방 전체가 끝나고 모두 메인 화면으로 돌아감
  endGameDialog() {
    const { root, close } = this.modal(`<h2>⛔ 게임 즉시 종료</h2>
      <p style="font-size:26px;text-align:center">진행 중인 게임을 바로 끝내고<br><b>모든 플레이어·관전자</b>를 메인 화면으로 돌려보냅니다.<br>결과는 저장되지 않고, 방도 사라집니다.</p>
      <div class="row" style="justify-content:center;gap:20px"><button class="btn" id="e-yes" style="background:#C0392B">종료하기</button><button class="btn wood-btn" id="e-no">취소</button></div>`);
    root.querySelector('#e-yes').onclick = () => {
      close();
      this.app.net.send({ t: 'endGame' });
      // 서버 응답(roomClosed)이 3초 안에 없으면 적어도 내 화면은 메인으로 돌려보냄
      setTimeout(() => { if (this.app.room) { console.warn('[juru] endGame: 서버 응답 없음 → 혼자 나감'); this.toast('서버 응답이 없어 내 화면만 메인으로 돌아갑니다.', true); this.app.leave(); } }, 3000);
    };
    root.querySelector('#e-no').onclick = close;
  }
  // (테스트용) 미니게임 하나만 봇과 반복 — 기존 ?mg=<id> 테스트 모드로 새로 엶 (보드 진행 없음, 술 미션 끔)
  mgTestDialog() {
    const { root, close } = this.modal(`<h2>🎯 미니게임 따로 테스트</h2>
      <p style="font-size:24px;color:#8B6A50;font-family:'Gowun Dodum',sans-serif;font-weight:bold;margin-top:0">고른 미니게임만 봇 3명과 계속 반복합니다 (보드 진행 없음 · 술 미션 꺼짐). 준비 화면에서 <b>스페이스바</b>를 누르세요. 끝내려면 ⚙ 환경설정 → 방 나가기.</p>
      <div class="mg-test-list">${MINIGAME_IDS.map((m) => `<button class="mg-test-opt" data-mg="${m}"><span class="ic">${MG_ICON[m]}</span><span class="nm">${esc(CONFIG.minigames[m].name)}</span><span class="hp">${esc(MINIGAME_HELP[m].controls)}</span></button>`).join('')}</div>
      <div style="text-align:center;margin-top:20px"><button class="btn wood-btn" id="g-x">닫기</button></div>`);
    root.querySelectorAll('[data-mg]').forEach((b) => {
      b.onclick = () => {
        if (!this.prefs.nick) { this.prefs.nick = this.prefs.nick || '테스터'; this.savePrefs(); }
        const u = new URL(location.href);
        u.searchParams.set('mg', b.dataset.mg);
        location.href = u.href;
      };
    });
    root.querySelector('#g-x').onclick = close;
  }
  howtoDialog() {
    const tiles = Object.entries(TILE_TYPES).map(([k, t]) => `<div class="row" style="gap:10px">${tileDot(k)} <b style="width:130px">${t.name}</b> ${t.desc}</div>`).join('');
    const items = Object.values(CONFIG.items).map((it) => `<div>${it.icon} <b>${it.name}</b> (${it.price}C) — ${it.desc}</div>`).join('');
    const { root, close } = this.modal(`<h2>게임 설명</h2><div class="howto">
      <h3>🎯 목표</h3>정해진 턴(10/15/20)이 끝났을 때 <b>코인이 가장 많은 사람</b>이 우승! 한 바퀴를 먼저 돈다고 끝나지 않아요.
      <h3>🔁 한 턴의 흐름</h3>① 아이템 사용(선택) → ② 주사위(스페이스바) → ③ 이동(갈림길에선 방향 선택) → ④ 칸 이벤트 → 모두 끝나면 ⑤ 전원 참가 전통놀이 미니게임 (1등 300C · 2등 200C · 3등 100C · 4·5등 술 미션)
      <h3>🏮 완주 보너스</h3>출발점(전통 주막)을 지나가면 그 바퀴를 완주한 순서대로 1000/700/400/200/100C. 순간이동·자리교환으로는 완주가 인정되지 않아요(체크포인트 3곳 통과 필요).
      <h3>🗺 갈림길</h3>저잣거리 골목길 · 산신당 돌계단(같은 길이, 다른 칸) · 연못 나룻배 지름길(통행료 ${CONFIG.shortcutToll}C) · 대나무 숲 비밀 통로(비밀 열쇠 필요, 잭팟 칸!)
      <h3>👹 NPC</h3>대나무 숲 도깨비(지나가면 코인/아이템 장난, 밤에는 2배) · 산신당 산신령(지나가면 축복 또는 꾸지람, 밤에는 주무심)
      <h3>🍶 술 미션 안내</h3>술 미션은 방송 재미용 기록일 뿐 <b>코인·이동·우승에 아무 영향이 없습니다.</b> 건너뛰어도 불이익 없고, 방장이 끌 수 있어요. 무리하지 마세요!
      <h3>🟡 보드 칸</h3>${tiles}
      <h3>🧧 아이템 (최대 3개, 주사위 전 1개 사용)</h3>${items}
      <h3>🎪 미니게임</h3>${MINIGAME_IDS.map((m) => `<div>${MG_ICON[m]} <b>${CONFIG.minigames[m].name}</b> — ${MINIGAME_HELP[m].controls}</div>`).join('')}
      </div><div style="text-align:center;margin-top:20px"><button class="btn" id="h-ok">닫기</button></div>`);
    root.querySelector('#h-ok').onclick = close;
  }

  // ================= 대기실 =================
  renderLobby(room) {
    const el = $('#scr-lobby');
    const me = room.players.find((p) => p.id === this.app.you);
    const host = room.hostId === this.app.you;
    const s = room.settings;
    const taken = Object.fromEntries(room.players.map((p) => [p.char, p]));
    const focused = document.activeElement?.id === 'l-nick';
    const nickVal = focused ? document.activeElement.value : me?.nick ?? '';
    const slots = [];
    for (let i = 0; i < CONFIG.maxPlayers; i++) {
      const p = room.players[i];
      slots.push(p ? `<div class="slot filled">${portrait(p.char)}<div><div>${esc(p.nick)}${p.id === this.app.you ? ' <span style="color:var(--red)">(나)</span>' : ''}</div><div style="font-size:22px;color:#8B6A50">${CHARACTERS[p.char].name}</div></div>
        <div class="badges"><span class="dot ${p.connected ? '' : 'off'}" title="${p.connected ? '접속 중' : '연결 끊김'}"></span>${p.id === room.hostId ? '<span class="badge host">👑 방장</span>' : ''}${p.isBot ? '<span class="badge bot">🤖 봇</span>' : ''}
        ${p.id === room.hostId ? '' : p.ready ? '<span class="badge ready">준비 완료</span>' : '<span class="badge wait">대기 중</span>'}
        ${host && p.id !== this.app.you ? `<button class="btn small wood-btn" data-kick="${p.id}">내보내기</button>` : ''}</div></div>`
        : `<div class="slot"><span style="color:#B9ADA0">빈 자리 — 방 코드를 친구에게 알려주세요</span>${host ? '<div class="badges"><button class="btn small sky" data-bot>🤖 봇 추가</button></div>' : ''}</div>`);
    }
    const readyN = room.players.filter((p) => p.ready || p.id === room.hostId).length;
    const canStart = room.players.length >= room.minPlayers && readyN === room.players.length;
    const spect = this.app.spectator;
    el.innerHTML = `
      <div class="lobby-left hanji dc">
        <div class="logo-mini">주루마블 대기실</div>
        <div style="font-size:26px;color:#8B6A50">방 코드 ${this.prefs.hideCode ? '(숨김 — 클릭해서 복사)' : '(클릭해서 복사)'}</div>
        <div class="room-code wood ${this.prefs.hideCode ? 'blur' : ''}" id="l-code" style="cursor:pointer">${esc(room.code)}</div>
        ${spect ? '<div style="font-size:30px">👀 관전자 모드로 보는 중</div>' : `
        <div class="row"><input id="l-nick" class="field" style="flex:1" maxlength="12" value="${esc(nickVal)}"><button class="btn small sky" id="l-nick-ok">닉네임 변경</button></div>
        <div style="font-size:26px">캐릭터 선택</div>
        <div class="char-pick">${CHARACTER_IDS.map((id) => { const t = taken[id]; const mine = t && t.id === this.app.you; return `<div class="opt ${mine ? 'sel' : ''} ${t && !mine ? 'taken' : ''}" data-c="${id}">${portrait(id)}${CHARACTERS[id].name}${t && !mine ? `<small>${esc(t.nick)}</small>` : ''}</div>`; }).join('')}</div>`}
        <div style="font-size:30px;margin-top:6px">⚙️ 방 설정 ${host ? '' : '<span style="font-size:22px;color:#8B6A50">(방장만 변경 가능)</span>'}</div>
        <div class="setting-row">턴 수 <span class="seg">${CONFIG.turnOptions.map((t) => `<button data-turns="${t}" class="${s.turns === t ? 'on' : ''}" ${host ? '' : 'disabled'}>${t}턴${t === CONFIG.defaultTurns ? '★' : ''}</button>`).join('')}</span></div>
        <div class="setting-row">아이템 사용 <button class="toggle ${s.items ? 'on' : ''}" data-opt="items" ${host ? '' : 'disabled'}></button></div>
        <div class="setting-row">이벤트(황금열쇠·NPC) <button class="toggle ${s.events ? 'on' : ''}" data-opt="events" ${host ? '' : 'disabled'}></button></div>
        <div class="setting-row">술 미션 <button class="toggle ${s.drink ? 'on' : ''}" data-opt="drink" ${host ? '' : 'disabled'}></button></div>
        <div style="font-size:26px">미니게임</div>
        <div class="chips">${MINIGAME_IDS.map((m) => `<span class="chip ${s.minigames.includes(m) ? 'on' : ''}" data-mg="${m}">${MG_ICON[m]} ${CONFIG.minigames[m].name}</span>`).join('')}</div>
      </div>
      <div class="lobby-right hanji dc">
        <div class="row"><div style="font-size:40px">플레이어 ${room.players.length} / ${CONFIG.maxPlayers}</div><div style="margin-left:auto;font-size:24px;color:#8B6A50">최소 ${room.minPlayers}명 · 관전자 ${room.spectators}명</div></div>
        ${slots.join('')}
        <div class="row" style="margin-top:auto;justify-content:flex-end">
          <button class="btn wood-btn" id="l-leave">나가기</button>
          ${spect ? '' : host ? `<button class="btn big" id="l-start" ${canStart ? '' : 'disabled'}>🎲 게임 시작</button>` : `<button class="btn big ${me?.ready ? 'yellow' : 'lime'}" id="l-ready">${me?.ready ? '준비 취소' : '✋ 준비 완료'}</button>`}
        </div>
        ${host && !canStart ? `<div style="text-align:right;font-size:22px;color:#8B6A50">${room.players.length < room.minPlayers ? `${room.minPlayers}명 이상 모이면 시작할 수 있어요 (봇으로 채우기 가능)` : '모든 플레이어가 준비해야 시작할 수 있어요'}</div>` : ''}
      </div>`;
    const N = this.app.net;
    $('#l-code').onclick = () => { try { navigator.clipboard?.writeText(room.code); } catch {} this.toast('방 코드를 복사했습니다!'); };
    $('#l-nick-ok')?.addEventListener('click', () => { const v = $('#l-nick').value.trim(); if (v) { N.send({ t: 'setNick', nick: v }); this.prefs.nick = v; this.savePrefs(); } });
    $('#l-nick')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#l-nick-ok').click(); });
    if (focused) { const i = $('#l-nick'); i?.focus(); i?.setSelectionRange(i.value.length, i.value.length); }
    el.querySelectorAll('.char-pick .opt').forEach((o) => { o.onclick = () => { if (!o.classList.contains('taken')) { N.send({ t: 'setChar', char: o.dataset.c }); this.prefs.char = o.dataset.c; this.savePrefs(); } }; });
    const sendSettings = (patch) => N.send({ t: 'settings', settings: { ...s, ...patch } });
    if (host) {
      el.querySelectorAll('[data-turns]').forEach((b) => { b.onclick = () => sendSettings({ turns: +b.dataset.turns }); });
      el.querySelectorAll('[data-opt]').forEach((b) => { b.onclick = () => sendSettings({ [b.dataset.opt]: !s[b.dataset.opt] }); });
      el.querySelectorAll('[data-mg]').forEach((b) => {
        b.onclick = () => {
          const m = b.dataset.mg;
          const list = s.minigames.includes(m) ? s.minigames.filter((x) => x !== m) : [...s.minigames, m];
          if (!list.length) { this.toast('미니게임은 최소 1개 이상 선택해야 합니다.', true); return; }
          sendSettings({ minigames: list });
        };
      });
      el.querySelectorAll('[data-bot]').forEach((b) => { b.onclick = () => N.send({ t: 'addBot' }); });
      el.querySelectorAll('[data-kick]').forEach((b) => { b.onclick = () => N.send({ t: 'kick', id: b.dataset.kick }); });
    }
    $('#l-start')?.addEventListener('click', () => N.send({ t: 'start' }));
    $('#l-ready')?.addEventListener('click', () => N.send({ t: 'ready', ready: !me?.ready }));
    $('#l-leave').onclick = () => this.app.leave();
  }

  // ================= 게임 HUD =================
  renderGame(g) {
    const el = $('#scr-game');
    if (!el.dataset.built) {
      el.dataset.built = '1';
      el.innerHTML = `
        <div class="top-bar hanji"><div class="logo-mini">주루마블</div><div class="turn" id="h-turn"></div><div class="daynight" id="h-dn"></div><div class="now" id="h-now"></div><div class="grow"></div>
          <button class="icon-btn" id="h-map" title="전체 맵 보기">🗺</button><button class="icon-btn" id="h-help" title="게임 설명">❔</button><button class="icon-btn" id="h-set" title="설정">⚙️</button></div>
        <div class="players-panel" id="h-players"></div>
        <div class="bottom-bar hanji"><button class="btn big dice-btn" id="h-dice" disabled>🎲 주사위</button><div class="inv" id="h-inv"></div><button class="btn sky" id="h-use" disabled>아이템 사용</button><div class="grow" style="flex:1"></div><div id="h-status" style="font-size:24px;max-width:420px"></div></div>
        <div class="log hanji" id="h-log" title="클릭해서 접기/펴기"></div>
        <div id="h-wait"></div>`;
      $('#h-map').onclick = () => { const b = this.app.board; if (b.cam.mode === 'overview') b.follow(this.app.state?.current || this.app.you); else b.setCam('overview'); };
      $('#h-help').onclick = () => this.howtoDialog();
      $('#h-set').onclick = () => this.settingsDialog();
      $('#h-log').onclick = () => { this.logCollapsed = !this.logCollapsed; $('#h-log').classList.toggle('collapsed', this.logCollapsed); };
      $('#h-dice').onclick = () => this.primaryAction();
      $('#h-use').onclick = () => this.useSelectedItem();
      this.fit();
    }
    $('#h-turn').textContent = g.turn ? `${g.turn} / ${g.maxTurns} 턴` : '준비 중';
    $('#h-dn').textContent = g.night ? '🌙' : '☀️';
    const cur = g.players.find((p) => p.id === g.current);
    $('#h-now').innerHTML = cur ? `${portrait(cur.char)} <span>${esc(cur.nick)}의 차례</span>` : '';
    const now = $('#h-now .portrait'); if (now) { now.style.width = '64px'; now.style.height = '64px'; }
    const ranked = [...g.players].sort((a, b) => b.coins - a.coins);
    const rankOf = (p) => 1 + ranked.filter((q) => q.coins > p.coins).length;
    const order = g.order.map((id) => g.players.find((p) => p.id === id)).filter(Boolean);
    $('#h-players').innerHTML = order.map((p) => {
      const r = rankOf(p);
      const st = [p.shield ? `🛡${p.shield > 1 ? p.shield : ''}` : '', p.cursed ? '👿' : '', p.banana ? '🍌' : '', p.skipNext ? '🏝' : '', p.loanDue ? '💳' : '', p.fixedDice ? `🎯${p.fixedDice}` : ''].join('');
      return `<div class="pcard ${p.id === g.current ? 'active' : ''} ${p.connected ? '' : 'off'}"><div class="rank ${r === 1 ? 'r1' : ''}">${r}</div>${portrait(p.char)}
        <div style="min-width:0"><div class="nm">${esc(p.nick)}${p.id === this.app.you ? ' ⭐' : ''}${p.connected ? '' : ' ⚡'}</div><div class="coins" data-coin="${p.id}">${this.coinDisplay(p.id, p.coins)}C</div>
        <div class="meta"><span>🏮 완주 ${p.laps}</span><span>🍶 ${p.stats.drinkDone}</span><span>🧧 ${p.items.length}/3</span></div></div><div class="status">${st}</div></div>`;
    }).join('');
    // 인벤토리
    const me = g.players.find((p) => p.id === this.app.you);
    const inv = me ? me.items : [];
    const myItemPrompt = this.myPrompt(g, 'item');
    $('#h-inv').innerHTML = [0, 1, 2].map((i) => {
      const k = inv[i];
      if (!k) return '<div class="slot-i"></div>';
      const it = CONFIG.items[k];
      return `<div class="slot-i has ${it.passive ? 'passive' : ''} ${this.sel.slot === i && myItemPrompt ? 'sel' : ''}" data-slot="${i}" title="${it.name}: ${it.desc}">${it.icon}<small>${it.name}</small></div>`;
    }).join('');
    $('#h-inv').querySelectorAll('[data-slot]').forEach((s) => {
      s.onclick = () => {
        const i = +s.dataset.slot;
        const it = CONFIG.items[inv[i]];
        if (!this.myPrompt(this.app.state, 'item')) { this.toast(`${it.name}: ${it.desc}`); return; }
        if (it.passive) { this.toast(`${it.name}은(는) 자동으로 발동됩니다.`); return; }
        this.sel = { slot: i, target: null, number: null, cart: [] };
        this.renderGame(this.app.state); this.renderPrompt(this.app.state, true);
      };
    });
    $('#h-status').innerHTML = me ? `${me.cp ? `체크포인트 ${me.cp}/3 통과` : '다음 바퀴 진행 중'}` : this.app.spectator ? '👀 관전 중' : '';
    // 로그
    $('#h-log').innerHTML = [...g.log].reverse().map((l) => `<div class="lg-${l.kind}">${esc(l.text)}</div>`).join('');
    const rollable = this.myPrompt(g, 'roll') || this.myPrompt(g, 'item') || this.myPrompt(g, 'orderRoll');
    $('#h-dice').disabled = !rollable;
    $('#h-dice').classList.toggle('yellow', !!rollable);
    $('#h-use').disabled = !(myItemPrompt && this.sel.slot !== null);
    // 대기 표시
    const others = g.prompts.filter((p) => p.pid !== this.app.you && !['mission', 'mgReady', 'orderRoll'].includes(p.kind));
    const w = others[0];
    const KIND = { item: '아이템 고르는 중', roll: '주사위 굴리는 중', path: '길 고르는 중', target: '상대 고르는 중', shop: '상점 구경 중', number: '숫자 고르는 중' };
    $('#h-wait').innerHTML = w ? `<div class="wait-chip">${portrait(g.players.find((p) => p.id === w.pid)?.char)}<span>${esc(g.players.find((p) => p.id === w.pid)?.nick)} — ${KIND[w.kind] || '선택 중'}…</span><div class="timebar"><i data-deadline="${w.deadline}" data-total="${CONFIG.timeouts[w.kind] || 15000}"></i></div></div>` : '';
    const wp = $('#h-wait .portrait'); if (wp) { wp.style.width = '56px'; wp.style.height = '56px'; }
  }
  coinDisplay(pid, coins) {
    this.coinAnim ||= {};
    const a = this.coinAnim[pid];
    if (!a) { this.coinAnim[pid] = { shown: coins, target: coins }; return coins; }
    a.target = coins;
    return Math.round(a.shown);
  }
  tickCoins(dt) {
    if (!this.coinAnim) return;
    for (const [pid, a] of Object.entries(this.coinAnim)) {
      if (a.shown === a.target) continue;
      const d = a.target - a.shown;
      a.shown += Math.sign(d) * Math.max(1, Math.min(Math.abs(d), Math.abs(d) * dt * 4 + 3));
      if (Math.abs(a.target - a.shown) < 1) a.shown = a.target;
      const el = document.querySelector(`[data-coin="${pid}"]`);
      if (el) el.textContent = `${Math.round(a.shown)}C`;
    }
    for (const bar of document.querySelectorAll('.timebar i')) {
      const left = +bar.dataset.deadline - this.app.net.now();
      bar.style.width = `${Math.max(0, Math.min(100, (left / +bar.dataset.total) * 100))}%`;
    }
  }

  // ================= 프롬프트 =================
  myPrompt(g, kind) { return g?.prompts?.find((p) => p.pid === this.app.you && (!kind || p.kind === kind)); }
  answer(pr, ans) { this.app.net.send({ t: 'answer', promptId: pr.id, answer: ans }); this.answered = pr.id; $('#prompt').innerHTML = ''; }
  primaryAction() {
    const g = this.app.state;
    const pr = this.myPrompt(g, 'roll') || this.myPrompt(g, 'orderRoll');
    if (pr && this.answered !== pr.id) { this.answer(pr, true); return true; }
    const it = this.myPrompt(g, 'item');
    if (it && this.answered !== it.id) { this.answer(it, { slot: null, roll: true }); this.sel.slot = null; return true; }
    return false;
  }
  useSelectedItem() {
    const g = this.app.state, pr = this.myPrompt(g, 'item');
    if (!pr || this.sel.slot === null) return;
    const me = g.players.find((p) => p.id === this.app.you);
    const it = CONFIG.items[me.items[this.sel.slot]];
    if (it.target && !this.sel.target) { this.toast('대상을 선택하세요!', true); return; }
    if (it.number && !this.sel.number) { this.toast('숫자를 선택하세요!', true); return; }
    this.answer(pr, { slot: this.sel.slot, target: this.sel.target, number: this.sel.number, roll: false });
    this.sel = { slot: null, target: null, number: null, cart: [] };
  }
  renderPrompt(g, force = false) {
    const el = $('#prompt');
    const pr = g.prompts.find((p) => p.pid === this.app.you && !['mission', 'mgReady'].includes(p.kind));
    const key = pr ? `${pr.id}:${this.sel.slot}:${this.sel.target}:${this.sel.number}:${this.sel.cart.join(',')}` : '';
    if (!force && key === this.lastPromptKey) return;
    this.lastPromptKey = key;
    if (!pr || this.answered === pr.id) { el.innerHTML = ''; return; }
    if (pr.kind !== 'item' && pr.kind !== 'shop') this.sel = { slot: null, target: null, number: null, cart: [] };
    const players = g.players;
    const pcards = (ids, onSel, selId) => `<div class="opts">${ids.map((id) => { const p = players.find((q) => q.id === id); return `<div class="optcard" data-id="${id}" style="width:250px;text-align:center;${selId === id ? 'border-color:var(--red);background:#FFE7E3' : ''}">${portrait(p.char)}<h3>${esc(p.nick)}</h3><div style="color:#B57A00">${p.coins}C · 🧧${p.items.length}</div></div>`; }).join('')}</div>`;
    let html = '';
    switch (pr.kind) {
      case 'orderRoll': html = `<h2>🎲 순서 정하기</h2><p>주사위를 굴려 진행 순서를 정합니다! (스페이스바)</p><button class="btn big yellow" data-act="roll">주사위 굴리기</button>`; break;
      case 'roll': html = `<h2>🎲 내 차례!</h2><p>스페이스바 또는 버튼으로 주사위를 굴리세요</p><button class="btn big yellow" data-act="roll">주사위 굴리기</button>`; break;
      case 'item': {
        const me = players.find((p) => p.id === this.app.you);
        const it = this.sel.slot !== null ? CONFIG.items[me.items[this.sel.slot]] : null;
        html = `<h2>🧧 아이템을 사용할까요?</h2><p>${it ? `${it.icon} <b>${it.name}</b> — ${it.desc}` : '아래 가방에서 아이템을 클릭하거나, 바로 주사위를 굴리세요'}</p>`;
        if (it?.target) html += pcards(players.filter((p) => p.id !== this.app.you).map((p) => p.id), null, this.sel.target);
        if (it?.number) html += `<div class="num-btns">${[1, 2, 3, 4, 5, 6].map((n) => `<button class="btn ${this.sel.number === n ? '' : 'yellow'}" data-num="${n}">${n}</button>`).join('')}</div>`;
        html += `<div class="row" style="justify-content:center;margin-top:22px">${it ? '<button class="btn sky" data-act="use">사용하기</button>' : ''}<button class="btn yellow" data-act="skip">사용 안 하고 주사위 🎲</button></div>`;
        break;
      }
      case 'path':
        html = `<h2>🗺 갈림길! 어느 길로 갈까요?</h2><p>남은 이동 ${pr.data.stepsLeft}칸</p><div class="opts">${pr.data.options.map((o) => `<div class="optcard ${o.disabled ? 'dis' : ''}" data-to="${o.to}"><h3>${esc(o.label)}</h3><div>합류까지 ${o.steps}칸 ${o.note ? `<span style="color:var(--red)">· ${esc(o.note)}</span>` : ''}</div><div class="tile-dots">${o.tiles.map(tileDot).join('')}</div></div>`).join('')}</div>`;
        break;
      case 'target': html = `<h2>👉 ${esc(pr.data.title)}</h2><p>상대를 클릭하세요</p>${pcards(pr.data.candidates)}`; break;
      case 'number': html = `<h2>🎯 ${esc(pr.data.title)}</h2><div class="num-btns" style="margin-top:20px">${[1, 2, 3, 4, 5, 6].map((n) => `<button class="btn yellow" data-pick="${n}">${n}</button>`).join('')}</div>`; break;
      case 'shop': {
        const total = this.sel.cart.reduce((s, k) => s + CONFIG.items[k].price, 0);
        html = `<h2>🏪 저잣거리 상점</h2><p>보유 ${pr.data.coins}C · 가방 빈 칸 ${pr.data.space}개 · 장바구니 ${total}C</p><div class="shop-grid">${pr.data.catalog.map((c) => {
          const it = CONFIG.items[c.key];
          const inCart = this.sel.cart.includes(c.key);
          const can = inCart || (total + c.price <= pr.data.coins && this.sel.cart.length < pr.data.space);
          return `<div class="shop-item ${inCart ? 'in' : ''} ${can ? '' : 'no'}" data-buy="${c.key}"><div class="ic">${it.icon}</div>${it.name}<div class="pr">${c.price}C</div><div class="ds">${it.desc}</div></div>`;
        }).join('')}</div><div class="row" style="justify-content:center"><button class="btn" data-act="buy" ${this.sel.cart.length ? '' : 'disabled'}>구매하기</button><button class="btn wood-btn" data-act="leave">나가기</button></div>`;
        break;
      }
      default: html = '';
    }
    el.innerHTML = html ? `<div class="panel hanji dc" style="${pr.kind === 'shop' ? 'bottom:180px;width:1240px' : ''}">${html}</div>` : '';
    el.querySelectorAll('[data-act]').forEach((b) => {
      b.onclick = () => {
        const a = b.dataset.act;
        if (a === 'roll') this.answer(pr, true);
        if (a === 'skip') { this.answer(pr, { slot: null, roll: true }); this.sel.slot = null; }
        if (a === 'use') this.useSelectedItem();
        if (a === 'buy') { this.answer(pr, { buy: this.sel.cart }); this.sel.cart = []; }
        if (a === 'leave') { this.answer(pr, { buy: [] }); this.sel.cart = []; }
      };
    });
    el.querySelectorAll('[data-to]').forEach((c) => { c.onclick = () => { if (!c.classList.contains('dis')) this.answer(pr, { to: +c.dataset.to }); }; });
    el.querySelectorAll('[data-pick]').forEach((c) => { c.onclick = () => this.answer(pr, +c.dataset.pick); });
    el.querySelectorAll('[data-num]').forEach((c) => { c.onclick = () => { this.sel.number = +c.dataset.num; this.renderPrompt(g, true); this.renderGame(g); }; });
    el.querySelectorAll('[data-buy]').forEach((c) => {
      c.onclick = () => {
        const k = c.dataset.buy;
        if (c.classList.contains('no')) return;
        const i = this.sel.cart.indexOf(k);
        if (i >= 0) this.sel.cart.splice(i, 1); else this.sel.cart.push(k);
        this.renderPrompt(g, true);
      };
    });
    el.querySelectorAll('[data-id]').forEach((c) => {
      c.onclick = () => {
        if (pr.kind === 'target') this.answer(pr, c.dataset.id);
        else { this.sel.target = c.dataset.id; this.renderPrompt(g, true); this.renderGame(g); }
      };
    });
    if (pr.kind === 'path') this.app.board.setCam('node', { node: pr.data.from });
  }

  // ================= 연출 오버레이 =================
  clearOverlay(cls) { for (const el of document.querySelectorAll(`#overlay .${cls}`)) el.remove(); }
  overlay(html, ms, cls = 'ov') {
    const d = document.createElement('div');
    d.className = cls;
    d.innerHTML = html;
    $('#overlay').appendChild(d);
    if (ms) setTimeout(() => d.remove(), ms);
    return d;
  }
  banner(text, sub = '', ms = 2300) { this.clearOverlay('banner'); this.overlay(`${esc(text)}${sub ? `<small>${esc(sub)}</small>` : ''}`, ms, 'banner'); }
  showCard(key) {
    this.clearOverlay('card');
    this.overlay(`<div class="kicon">🔑</div><div style="font-size:26px;color:#8B6A50">황금 열쇠</div><h2>${esc(key.title)}</h2><p>${esc(key.desc)}</p>`, 2600, 'card');
  }
  orderRoll(fx, players) {
    this.clearOverlay('center-panel');
    const d = this.overlay(`<h2 style="font-size:54px">🎲 순서 정하기 ${fx.round > 1 ? '(동점 재대결)' : ''}</h2><div class="order-dice">${Object.entries(fx.rolls).map(([id, v]) => { const p = players.find((q) => q.id === id); return `<div class="od">${portrait(p.char)}<div class="face" data-v="${v}">🎲</div>${esc(p.nick)}</div>`; }).join('')}</div>`, 2200, 'center-panel hanji dc');
    let n = 0;
    const iv = setInterval(() => {
      n++;
      d.querySelectorAll('.face').forEach((f) => { f.textContent = n < 8 ? 1 + Math.floor(Math.random() * 6) : f.dataset.v; });
      if (n >= 8) clearInterval(iv);
    }, 110);
  }
  showOrder(order, players) {
    this.clearOverlay('center-panel');
    this.overlay(`<h2 style="font-size:54px">진행 순서</h2><div class="order-dice">${order.map((id, i) => { const p = players.find((q) => q.id === id); return `<div class="od"><div style="font-size:44px;color:var(--red)">${i + 1}</div>${portrait(p.char)}${esc(p.nick)}</div>`; }).join('')}</div>`, 2000, 'center-panel hanji dc');
  }
  renderMission(g) {
    const ms = g.prompts.filter((p) => p.kind === 'mission');
    let el = $('#overlay .mission');
    if (!ms.length) { if (el && !el.dataset.closing) { el.dataset.closing = '1'; setTimeout(() => el.remove(), 900); } return; }
    if (!el || el.dataset.closing) { el?.remove(); el = this.overlay('', 0, 'mission hanji dc'); }
    const kind = ms[0].data.kind;
    const drink = kind === 'drink';
    const mine = ms.find((p) => p.pid === this.app.you);
    const done = this.missionDone || {};
    const all = [...new Set([...ms.map((p) => p.pid), ...Object.keys(done)])];
    el.innerHTML = `<div class="cup">${drink ? '🍶' : '🥟'}</div><h2>${drink ? '술 미션!' : '안주 미션!'}</h2>
      <div style="font-size:26px;color:#8B6A50">${esc(ms[0].data.reason)}</div>
      <div class="who">${all.map((pid) => { const p = g.players.find((q) => q.id === pid); const d = done[pid]; return `<div class="pw ${d ? 'done' : ''}">${portrait(p.char)}${esc(p.nick)}${d ? (d === 'done' ? ' ✅' : ' ⏭') : ''}</div>`; }).join('')}</div>
      ${mine && this.answered !== mine.id ? `<div class="row" style="justify-content:center"><button class="btn big" data-m="done">${drink ? '🍶 마셨어요!' : '🥟 먹었어요!'}</button><button class="btn big wood-btn" data-m="skip">건너뛰기</button></div>` : '<div style="font-size:28px">완료를 기다리는 중…</div>'}
      <div class="note">${drink ? '음주는 자유! 건너뛰어도 코인·이동·순위에 영향이 없습니다. 기록은 통계로만 쓰여요.' : '안주 미션은 재미용 기록입니다.'}</div>`;
    el.querySelectorAll('[data-m]').forEach((b) => { b.onclick = () => this.answer(mine, b.dataset.m); });
  }
  mgSelect(fx) {
    this.clearOverlay('center-panel');
    const d = this.overlay(`<h2 style="font-size:60px">🎪 전통놀이 미니게임!</h2><div class="roulette">${MINIGAME_IDS.map((m) => `<div data-m="${m}" class="${fx.pool.includes(m) ? '' : 'off'}"><span>${MG_ICON[m]}</span>${CONFIG.minigames[m].name}</div>`).join('')}</div>`, 3300, 'center-panel hanji dc');
    const pool = fx.pool;
    let i = 0, delay = 70;
    const spin = () => {
      d.querySelectorAll('.roulette div').forEach((x) => x.classList.toggle('hot', x.dataset.m === pool[i % pool.length]));
      audio.play('hover');
      i++;
      if (delay < 420 || pool[(i - 1) % pool.length] !== fx.id) { delay *= 1.12; setTimeout(spin, Math.min(delay, 420)); }
      else { audio.play('go'); }
    };
    spin();
  }
  mgResult(fx, players) {
    this.clearOverlay('center-panel');
    this.overlay(`<h2 style="font-size:60px">🏆 ${CONFIG.minigames[fx.id].name} 결과</h2><div class="rank-list">${fx.ranking.map((r, i) => {
      const p = players.find((q) => q.id === r.pid);
      return `<div class="rank-row" style="animation-delay:${i * 0.12}s"><span class="rk">${r.rank}등</span>${portrait(p.char)}<span>${esc(p.nick)}</span><span class="sc">${esc(r.label)}${r.tiebreak ? ' · 동점 추첨' : ''}</span><span class="rw">${r.coins ? `+${r.coins}C` : r.drink ? '🍶 술 미션' : '—'}</span></div>`;
    }).join('')}</div>`, 4400, 'center-panel hanji dc');
  }

  // ================= 결과 =================
  renderResult(g) {
    const el = $('#scr-result');
    const r = g.result;
    const P = (id) => g.players.find((p) => p.id === id);
    const host = this.app.isHost();
    el.innerHTML = `
      <div class="winner"><div class="logo" style="font-size:96px">👑 ${r.winners.map((id) => esc(P(id).nick)).join(', ')} 우승!<small>최종 보유 ${r.standings[0].coins}C</small></div></div>
      <div class="res-panel hanji dc">
        <table><tr><th>순위</th><th>플레이어</th><th>최종 코인</th><th>누적 획득</th><th>누적 사용</th><th>완주</th><th>완주 보너스</th><th>미니게임 1등</th><th>평균 순위</th><th>술 미션</th><th>음주 완료</th><th>안주 완료</th><th>아이템 사용</th><th>황금 열쇠</th></tr>
        ${r.standings.map((s) => `<tr class="${s.rank === 1 ? 'first' : ''}"><td style="font-size:34px;color:var(--red)">${s.rank}</td><td class="nm">${portrait(P(s.pid).char)}${esc(P(s.pid).nick)}${r.mostDrink.includes(s.pid) ? ' <span title="최다 음주 완료 (통계)">🍶</span>' : ''}</td>
          <td style="font-size:30px;color:#B57A00">${s.coins}C</td><td>${s.earned}</td><td>${s.spent}</td><td>${s.laps}</td><td>${s.lapBonus}</td><td>${s.mgWins}</td><td>${s.mgAvg ?? '-'}</td><td>${s.drinkMissions}</td><td>${s.drinkDone}</td><td>${s.anjuDone}</td><td>${s.itemsUsed}</td><td>${s.keys}</td></tr>`).join('')}
        </table>
        <div style="font-size:20px;color:#8B6A50;text-align:center;margin-top:8px">전체 술 미션 ${r.totalDrinkMissions}회 · 최다 음주 완료 ${r.maxDrink}회 ${r.mostDrink.length ? `(${r.mostDrink.map((id) => esc(P(id).nick)).join(', ')})` : ''} — 음주 기록은 통계일 뿐 순위·보상과 무관합니다.</div>
        <div class="res-btns"><button class="btn sky" id="r-cap">📸 결과 화면 저장</button>${host ? '<button class="btn" id="r-again">🔁 다시 플레이</button><button class="btn lime" id="r-lobby">대기실로</button>' : '<span style="font-size:26px;align-self:center">방장이 다음 진행을 선택합니다</span>'}</div>
      </div>`;
    $('#r-cap').onclick = () => this.app.capture();
    $('#r-again')?.addEventListener('click', () => this.app.net.send({ t: 'rematch' }));
    $('#r-lobby')?.addEventListener('click', () => this.app.net.send({ t: 'backToLobby' }));
  }
}
