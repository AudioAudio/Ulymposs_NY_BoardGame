// 주루마블 게임 진행 (서버 권한) — 모든 주사위·코인·이동·이벤트·순위는 여기서 결정됩니다.
import BOARD from '../shared/board-data.json' with { type: 'json' };
import { randomInt, ENV } from './rand.js';
import { CONFIG } from '../shared/config.js';
import { TILE_TYPES, MINIGAME_IDS, CHARACTER_IDS } from '../shared/defs.js';
import { createMinigame } from './minigames/index.js';

const NODES = new Map(BOARD.nodes.map((n) => [n.id, n]));
const MAIN_IDS = BOARD.nodes.filter((n) => n.route === 'main').map((n) => n.id);

const FAST = ENV.JURU_FAST ? Number(ENV.JURU_FAST) || 0.02 : 1; // 테스트용 시간 배율
const rnd = (n) => randomInt(n);
const d6 = () => rnd(6) + 1;
const pick = (arr) => arr[rnd(arr.length)];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const ITEM_KEYS = Object.keys(CONFIG.items);

export const GOLDEN_KEYS = [
  { id: 'stealLeader', title: '1등의 엽전 주머니', desc: '현재 코인 1등에게서 최대 300C를 가져옵니다.' },
  { id: 'exchange', title: '엽전 맞바꾸기', desc: '원하는 상대와 보유 코인을 통째로 교환합니다.' },
  { id: 'gather', title: '모두 이리 오너라!', desc: '모든 플레이어가 내 위치로 이동합니다.' },
  { id: 'gamble', title: '도깨비 내기', desc: '50% 확률로 500C 획득 또는 차감!' },
  { id: 'tribute', title: '세배 받기', desc: '다른 플레이어에게 각각 최대 50C를 받습니다.' },
  { id: 'equalize', title: '공평한 마을 잔치', desc: '모든 플레이어의 코인을 똑같이 나눕니다.' },
  { id: 'helpLast', title: '산신령의 자비', desc: '현재 코인 꼴등에게 500C를 줍니다.' },
  { id: 'randomItem', title: '복주머니', desc: '랜덤 아이템 1개를 얻습니다.', needs: 'items' },
  { id: 'loseItem', title: '구멍 난 주머니', desc: '보유 아이템 1개가 사라집니다.', needs: 'items' },
  { id: 'allAnju', title: '다 같이 안주 타임', desc: '모든 플레이어 안주 미션!' },
  { id: 'selfDrink', title: '주모! 한 잔 더', desc: '본인 술 미션!', needs: 'drink' },
  { id: 'shufflePos', title: '도깨비 장난', desc: '모든 플레이어의 위치가 무작위로 뒤섞입니다.' },
  { id: 'chooseDice', title: '신통한 주사위', desc: '다음 주사위 숫자를 직접 고릅니다.' },
  { id: 'tax', title: '세금 징수', desc: '보유 코인의 20%를 냅니다.' },
  { id: 'breakItem', title: '도깨비 방망이', desc: '원하는 상대의 아이템 1개를 없앱니다.', needs: 'items' },
  { id: 'loan', title: '주막 외상', desc: '지금 300C를 빌리고, 다음 내 차례에 갚습니다.' },
];

const MG_TEST_ROUNDS = 30;
class Aborted extends Error { constructor() { super('aborted'); } }

export class Game {
  constructor(room, settings) {
    this.room = room;
    this.settings = settings;
    this.phase = 'GAME_START';
    this.turn = 0;
    this.maxTurns = settings.turns;
    this.players = room.players.map((rp) => ({
      id: rp.id, coins: CONFIG.startCoins, node: BOARD.startNode, items: [], laps: 0, cp: 0,
      shield: 0, banana: 0, cursed: false, fixedDice: null, skipNext: false, loanDue: 0,
      stats: {
        earned: 0, lost: 0, spent: 0, lapBonus: 0, mgWins: 0, mgRankSum: 0, mgPlays: 0,
        drinkMissions: 0, drinkDone: 0, drinkSkipped: 0, anjuMissions: 0, anjuDone: 0, anjuSkipped: 0,
        itemsUsed: 0, keys: 0,
      },
    }));
    this.order = this.players.map((p) => p.id);
    this.current = null;
    this.prompts = [];
    this.log = [];
    this.lapFinishers = {};
    this.mgBag = [];
    this.lastMg = null;
    this.keyBag = [];
    this.mg = null;
    this.mgInfo = null;
    this.result = null;
    this.night = false;
    this.totalDrinkMissions = 0;
    this.aborted = false;
    this.waiters = new Set();
    this.promptSeq = 1;
    this.fxSeq = 1;
  }

  // ---------- 유틸 ----------
  P(id) { return this.players.find((p) => p.id === id); }
  rp(id) { return this.room.byId(id) || { nick: '?', char: CHARACTER_IDS[0], connected: false, isBot: true }; }
  nick(id) { return this.rp(id).nick; }
  others(p) { return this.players.filter((q) => q.id !== p.id); }
  sleep(ms) {
    return new Promise((res, rej) => {
      if (this.aborted) { rej(new Aborted()); return; }
      const w = { rej };
      w.t = setTimeout(() => { this.waiters.delete(w); res(); }, Math.max(0, ms * FAST));
      this.waiters.add(w);
    });
  }
  abort() {
    this.aborted = true;
    for (const w of this.waiters) { clearTimeout(w.t); w.rej(new Aborted()); }
    this.waiters.clear();
    for (const pr of this.prompts) { clearTimeout(pr.timer); clearTimeout(pr.autoTimer); pr.reject?.(new Aborted()); }
    this.prompts = [];
  }
  addLog(text, kind = 'info') {
    this.log.push({ t: Date.now(), text, kind, turn: this.turn });
    if (this.log.length > 80) this.log.shift();
  }
  fx(ev) { this.room.broadcast({ t: 'fx', seq: this.fxSeq++, fx: ev }); }
  setPhase(ph) { this.phase = ph; this.broadcastState(); }

  publicState() {
    return {
      t: 'game', phase: this.phase, turn: this.turn, maxTurns: this.maxTurns, night: this.night, current: this.current,
      order: this.order, settings: this.settings,
      players: this.players.map((p) => {
        const rp = this.rp(p.id);
        return {
          id: p.id, nick: rp.nick, char: rp.char, connected: rp.connected, isBot: rp.isBot, coins: p.coins, node: p.node,
          items: p.items, laps: p.laps, cp: p.cp, shield: p.shield, banana: p.banana, cursed: p.cursed, fixedDice: p.fixedDice,
          skipNext: p.skipNext, loanDue: p.loanDue, stats: p.stats,
        };
      }),
      prompts: this.prompts.map((p) => ({ id: p.id, pid: p.pid, kind: p.kind, data: p.data, deadline: p.deadline })),
      log: this.log.slice(-40), mg: this.mgInfo, result: this.result, totalDrinkMissions: this.totalDrinkMissions,
      serverNow: Date.now(),
    };
  }
  broadcastState() { if (!this.aborted) this.room.broadcast(this.publicState()); }
  sendFull(ctx) {
    this.room.mgr.send(ctx.conn, this.publicState());
    if (this.mg) this.room.mgr.send(ctx.conn, { t: 'mg', id: this.mgInfo?.id, s: this.mg.snapshot(), now: Date.now() });
  }

  // ---------- 입력 대기 (프롬프트) ----------
  ask(pid, kind, data, timeoutMs, { validate = (a) => a, fallback = () => null, bot = null } = {}) {
    return new Promise((resolve, reject) => {
      if (this.aborted) { reject(new Aborted()); return; }
      const pr = { id: this.promptSeq++, pid, kind, data, deadline: Date.now() + timeoutMs, validate, fallback, bot, reject, done: false };
      pr.resolve = (ans) => {
        if (pr.done) return;
        pr.done = true;
        clearTimeout(pr.timer); clearTimeout(pr.autoTimer);
        this.prompts = this.prompts.filter((x) => x !== pr);
        resolve(ans);
        this.broadcastState();
      };
      pr.timer = setTimeout(() => pr.resolve(pr.fallback()), timeoutMs);
      this.prompts.push(pr);
      this.scheduleAuto(pr);
      this.broadcastState();
    });
  }
  scheduleAuto(pr) {
    const rp = this.rp(pr.pid);
    clearTimeout(pr.autoTimer);
    if (rp.isBot) pr.autoTimer = setTimeout(() => pr.resolve(pr.bot ? pr.bot() : pr.fallback()), (500 + rnd(900)) * Math.max(FAST, 0.05));
    else if (!rp.connected) pr.autoTimer = setTimeout(() => pr.resolve(pr.fallback()), CONFIG.timeouts.disconnectedAuto * Math.max(FAST, 0.05));
  }
  onDisconnect(pid) {
    for (const pr of this.prompts) if (pr.pid === pid) this.scheduleAuto(pr);
    this.addLog(`${this.nick(pid)} 님의 접속이 끊겼습니다. (자동 진행)`, 'warn');
    this.broadcastState();
  }
  onReconnect(pid) {
    for (const pr of this.prompts) if (pr.pid === pid) clearTimeout(pr.autoTimer);
    this.addLog(`${this.nick(pid)} 님이 재접속했습니다.`, 'info');
    this.broadcastState();
  }
  hostForce() {
    for (const pr of [...this.prompts]) pr.resolve(pr.fallback());
  }
  onInput(pid, msg) {
    if (msg.t === 'answer') {
      const pr = this.prompts.find((x) => x.id === msg.promptId && x.pid === pid);
      if (!pr) return; // 중복 입력 / 만료된 입력 무시
      let v;
      try { v = pr.validate(msg.answer); } catch { v = undefined; }
      if (v === undefined) { this.room.sendTo(pid, { t: 'error', msg: '잘못된 입력입니다.' }); return; }
      pr.resolve(v);
      return;
    }
    if (msg.t === 'mg' && this.mg && this.phase === 'MINIGAME_PLAY') {
      try { this.mg.input(pid, msg.d || {}, Date.now()); } catch (e) { console.error('mg input', e); }
    }
  }

  // ---------- 코인 ----------
  addCoins(p, delta, reason = '') {
    const before = p.coins;
    p.coins = Math.max(0, Math.round(p.coins + delta));
    const real = p.coins - before;
    if (real > 0) p.stats.earned += real;
    if (real < 0) p.stats.lost += -real;
    if (real !== 0 || delta !== 0) this.fx({ type: 'coin', pid: p.id, delta: real, reason });
    return real;
  }
  spend(p, amount, reason) {
    const real = -this.addCoins(p, -amount, reason);
    p.stats.spent += real;
    p.stats.lost -= real; // 사용은 손실과 분리 집계
    return real;
  }
  transfer(from, to, amount, reason) {
    const real = -this.addCoins(from, -Math.min(amount, from.coins), reason);
    this.addCoins(to, real, reason);
    return real;
  }
  coinRank() { return [...this.players].sort((a, b) => b.coins - a.coins); }

  // ---------- 메인 루프 ----------
  async run() {
    try {
      this.addLog('주루마블 시작! 주루마을에 오신 것을 환영합니다.', 'big');
      this.setPhase('GAME_START');
      if (this.settings.mgTest) return await this.mgTestLoop();
      this.fx({ type: 'intro' });
      await this.sleep(CONFIG.anim.intro);
      await this.decideOrder();
      for (this.turn = 1; this.turn <= this.maxTurns; this.turn++) {
        const night = Math.floor((this.turn - 1) / CONFIG.dayNightEvery) % 2 === 1;
        if (night !== this.night) {
          this.night = night;
          this.addLog(night ? '🌙 밤이 되었습니다. 등불이 켜지고 도깨비가 활발해집니다!' : '☀️ 아침이 밝았습니다. 산신령이 깨어났습니다.', 'big');
          this.fx({ type: 'daynight', night });
        }
        this.addLog(`━━ ${this.turn} / ${this.maxTurns} 턴 ━━`, 'turn');
        this.setPhase('TURN_START');
        this.fx({ type: 'turn', turn: this.turn });
        await this.sleep(1400);
        for (const pid of this.order) await this.playerTurn(this.P(pid));
        this.current = null;
        await this.minigameRound();
        this.setPhase('NEXT_TURN');
        await this.sleep(700);
      }
      this.finish();
    } catch (e) {
      if (!(e instanceof Aborted)) throw e;
    }
  }

  async decideOrder() {
    this.setPhase('GAME_START');
    let group = this.players.map((p) => p.id);
    const final = [];
    const rolls = {};
    let round = 0;
    const sortGroups = async (ids) => {
      round++;
      const res = await Promise.all(ids.map((id) => this.ask(id, 'orderRoll', { round }, CONFIG.timeouts.orderRoll,
        { validate: () => true, fallback: () => true, bot: () => true }).then(() => [id, d6()])));
      for (const [id, v] of res) rolls[id] = v;
      this.fx({ type: 'orderRoll', rolls: Object.fromEntries(res), round });
      this.addLog(`순서 정하기 ${round > 1 ? '(재대결) ' : ''}: ` + res.map(([id, v]) => `${this.nick(id)} ${v}`).join(', '));
      await this.sleep(CONFIG.anim.dice + 600);
      const byVal = new Map();
      for (const [id, v] of res) { if (!byVal.has(v)) byVal.set(v, []); byVal.get(v).push(id); }
      const out = [];
      for (const v of [...byVal.keys()].sort((a, b) => b - a)) {
        const ids2 = byVal.get(v);
        if (ids2.length === 1) out.push(ids2[0]);
        else { this.addLog(`동점! ${ids2.map((i) => this.nick(i)).join(', ')} 다시 굴립니다.`); out.push(...(await sortGroups(ids2))); }
      }
      return out;
    };
    final.push(...(await sortGroups(group)));
    this.order = final;
    this.addLog('진행 순서: ' + final.map((id, i) => `${i + 1}.${this.nick(id)}`).join('  '), 'big');
    this.fx({ type: 'order', order: final });
    this.broadcastState();
    await this.sleep(2000);
  }

  async playerTurn(p) {
    this.current = p.id;
    this.setPhase('TURN_START');
    this.fx({ type: 'focus', pid: p.id });
    await this.sleep(900);
    if (p.loanDue > 0) {
      const paid = this.spend(p, p.loanDue, '외상 상환');
      this.addLog(`${this.nick(p.id)} 주막 외상 ${paid}C 상환`);
      p.loanDue = 0;
      await this.sleep(900);
    }
    if (p.skipNext) {
      p.skipNext = false;
      this.addLog(`🏝 ${this.nick(p.id)} 무인도에서 한 턴 쉽니다.`);
      this.fx({ type: 'emote', pid: p.id, emote: 'cry' });
      await this.sleep(1400);
      this.setPhase('PLAYER_TURN_END');
      return;
    }
    let opts = { double: false, warp: 0, skipPrompt: false };
    const usable = p.items.filter((k) => !CONFIG.items[k].passive);
    if (this.settings.items && usable.length) {
      this.setPhase('ITEM_SELECT');
      const others = this.others(p).map((q) => q.id);
      const ans = await this.ask(p.id, 'item', { items: p.items }, CONFIG.timeouts.item, {
        validate: (a) => {
          if (!a || a.slot === null || a.slot === undefined) return { slot: null, roll: !!a?.roll };
          const key = p.items[a.slot];
          const def = CONFIG.items[key];
          if (!def || def.passive) return undefined;
          if (def.target && !others.includes(a.target)) return undefined;
          if (def.number && !(Number.isInteger(a.number) && a.number >= 1 && a.number <= 6)) return undefined;
          return { slot: a.slot, key, target: a.target, number: a.number, roll: !!a.roll };
        },
        fallback: () => ({ slot: null, roll: false }),
        bot: () => this.botItem(p, others),
      });
      if (ans.slot !== null) opts = { ...opts, ...(await this.useItem(p, ans)) };
      opts.skipPrompt = !!ans.roll;
    }
    await this.rollAndMove(p, opts, 0);
    this.setPhase('PLAYER_TURN_END');
    await this.sleep(400);
  }

  botItem(p, others) {
    const usable = p.items.map((k, i) => [k, i]).filter(([k]) => !CONFIG.items[k].passive);
    if (!usable.length || rnd(3) === 0) return { slot: null, roll: true };
    const [key, slot] = pick(usable);
    const rich = [...others].sort((a, b) => this.P(b).coins - this.P(a).coins)[0];
    return { slot, key, target: rich, number: 6, roll: true };
  }

  async useItem(p, ans) {
    const { key } = ans;
    p.items.splice(ans.slot, 1);
    p.stats.itemsUsed++;
    const def = CONFIG.items[key];
    this.addLog(`${def.icon} ${this.nick(p.id)} 「${def.name}」 사용${ans.target ? ` → ${this.nick(ans.target)}` : ''}`, 'item');
    this.fx({ type: 'item', pid: p.id, item: key, target: ans.target || null });
    await this.sleep(1200);
    switch (key) {
      case 'double': return { double: true };
      case 'golden': p.fixedDice = ans.number; return {};
      case 'warp5': return { warp: 5 };
      default:
        await this.attack(p, this.P(ans.target), key);
        return {};
    }
  }

  // 공격: 반사 부적 → 방어(상태/부적) → 적용
  async attack(src, dst, effect) {
    const ri = dst.items.indexOf('reflect');
    if (ri >= 0) {
      dst.items.splice(ri, 1);
      this.fx({ type: 'reflect', pid: dst.id, from: src.id });
      if (effect === 'swap') { this.addLog(`🪞 ${this.nick(dst.id)} 반사 부적! 자리 교환이 무효가 되었습니다.`); await this.sleep(1300); return; }
      this.addLog(`🪞 ${this.nick(dst.id)} 반사 부적! 효과가 ${this.nick(src.id)}에게 되돌아갑니다.`);
      await this.sleep(1300);
      await this.applyAttack(dst, src, effect);
      return;
    }
    if (dst.shield > 0 || dst.items.includes('shield')) {
      if (dst.shield > 0) dst.shield--; else dst.items.splice(dst.items.indexOf('shield'), 1);
      this.fx({ type: 'blocked', pid: dst.id, from: src.id });
      this.addLog(`🛡 ${this.nick(dst.id)} 방어 성공!`);
      await this.sleep(1300);
      return;
    }
    await this.applyAttack(src, dst, effect);
  }
  async applyAttack(src, dst, effect) {
    const n = (p) => this.nick(p.id);
    switch (effect) {
      case 'banana': dst.banana++; this.addLog(`🍌 ${n(dst)} 다음 이동 ${CONFIG.bananaMinus}칸 감소!`); this.fx({ type: 'emote', pid: dst.id, emote: 'fall' }); break;
      case 'curse': dst.cursed = true; this.addLog(`👿 ${n(dst)} 다음 주사위 1~3 제한!`); this.fx({ type: 'emote', pid: dst.id, emote: 'angry' }); break;
      case 'swap': {
        const a = src.node; src.node = dst.node; dst.node = a;
        this.addLog(`🔄 ${n(src)} ↔ ${n(dst)} 위치 교환!`);
        this.fx({ type: 'warp', moves: [{ pid: src.id, node: src.node }, { pid: dst.id, node: dst.node }] });
        break;
      }
      case 'hand': { const v = this.transfer(dst, src, CONFIG.items.hand.amount, '도깨비 손'); this.addLog(`✋ ${n(src)} ${n(dst)}에게서 ${v}C 빼앗음!`); break; }
      case 'thief': { const v = this.transfer(dst, src, CONFIG.tile.thief, '도둑'); this.addLog(`🥷 ${n(src)} ${n(dst)}에게서 ${v}C 훔침!`); break; }
      case 'coin': { const v = -this.addCoins(dst, -CONFIG.targetCoinLoss, '지목'); this.addLog(`👉 ${n(dst)} ${v}C 차감!`); break; }
      case 'itemThief': {
        if (!dst.items.length) { this.addLog(`🎒 ${n(dst)}에게 훔칠 아이템이 없습니다.`); break; }
        const i = rnd(dst.items.length);
        const [k] = dst.items.splice(i, 1);
        if (src.items.length < CONFIG.maxItems) { src.items.push(k); this.addLog(`🎒 ${n(src)} ${n(dst)}의 「${CONFIG.items[k].name}」 획득!`); }
        else this.addLog(`🎒 ${n(dst)}의 「${CONFIG.items[k].name}」을 빼앗았지만 가방이 가득 차 버렸습니다.`);
        break;
      }
      default: break;
    }
    this.broadcastState();
    await this.sleep(1300);
  }

  computeDice(p, double, warp) {
    let dice;
    const mods = [];
    if (p.fixedDice) { dice = [p.fixedDice]; mods.push('fixed'); p.fixedDice = null; }
    else {
      const roll = () => (p.cursed ? rnd(3) + 1 : d6());
      dice = double ? [roll(), roll()] : [roll()];
      if (p.cursed) mods.push('curse');
      if (double) mods.push('double');
    }
    p.cursed = false;
    let total = dice.reduce((a, b) => a + b, 0);
    if (p.banana) { total = Math.max(0, total - CONFIG.bananaMinus * p.banana); mods.push('banana'); p.banana = 0; }
    if (warp) { total += warp; mods.push('warp'); }
    return { dice, total, mods };
  }

  async rollAndMove(p, opts, depth) {
    this.setPhase('DICE_ROLL');
    if (!opts.skipPrompt) {
      await this.ask(p.id, 'roll', {}, CONFIG.timeouts.roll, { validate: () => true, fallback: () => true, bot: () => true });
    }
    const r = this.computeDice(p, opts.double, opts.warp);
    this.fx({ type: 'dice', pid: p.id, dice: r.dice, total: r.total, mods: r.mods });
    this.addLog(`🎲 ${this.nick(p.id)} 주사위 ${r.dice.join('+')}${r.mods.includes('banana') ? ` (바나나 -${CONFIG.bananaMinus})` : ''}${r.mods.includes('warp') ? ' (+5 순간이동권)' : ''} → ${r.total}칸`);
    await this.sleep(CONFIG.anim.dice);
    if (r.total > 0) await this.move(p, r.total);
    this.setPhase('TILE_EVENT');
    const extra = await this.tileEvent(p);
    if (extra) {
      if (depth === 0) { this.addLog(`🔁 ${this.nick(p.id)} 한 번 더!`); await this.rollAndMove(p, {}, 1); }
      else this.addLog('한 번 더 칸은 연속으로 적용되지 않습니다.');
    }
  }

  // ---------- 이동 ----------
  routeOfNode(id) { return NODES.get(id).route; }
  pathOptions(p, node) {
    const opts = [];
    for (const to of node.next) {
      const gate = node.gates?.[to] || null;
      const routeKey = this.routeOfNode(to);
      if (gate?.kind === 'secretKey' && !p.items.includes('secretKey')) continue;
      let label, tiles, steps;
      if (routeKey !== 'main') {
        const r = BOARD.routes[routeKey];
        label = r.label; tiles = r.nodes.map((id) => NODES.get(id).type); steps = r.nodes.length + 1;
      } else {
        const br = Object.values(BOARD.routes).find((r) => r.from === node.id);
        const ids = [];
        let cur = to;
        while (br && cur !== br.to && ids.length < 20) { ids.push(cur); cur = NODES.get(cur).next[0]; }
        label = '큰길 (기본 경로)'; tiles = ids.map((id) => NODES.get(id).type); steps = ids.length + 1;
      }
      let disabled = false, note = '';
      if (gate?.kind === 'toll') { note = `통행료 ${gate.cost}C`; if (p.coins < gate.cost) { disabled = true; note += ' (코인 부족)'; } }
      if (gate?.kind === 'secretKey') note = '비밀 열쇠 사용';
      opts.push({ to, label, tiles, steps, gate, disabled, note });
    }
    return opts;
  }

  async move(p, steps) {
    this.setPhase('PLAYER_MOVE');
    let path = [];
    const flush = async () => {
      if (!path.length) return;
      this.fx({ type: 'move', pid: p.id, path });
      this.broadcastState();
      await this.sleep(CONFIG.anim.step * path.length + 150);
      path = [];
    };
    let guard = 0;
    while (steps > 0 && guard++ < 60) {
      const node = NODES.get(p.node);
      const opts = this.pathOptions(p, node);
      const enabled = opts.filter((o) => !o.disabled);
      let choice = enabled[0] || opts[0];
      if (opts.length > 1 && enabled.length > 1) {
        await flush();
        this.setPhase('PATH_SELECT');
        const ans = await this.ask(p.id, 'path', { from: node.id, options: opts, stepsLeft: steps }, CONFIG.timeouts.path, {
          validate: (a) => (enabled.some((o) => o.to === a?.to) ? a.to : undefined),
          fallback: () => enabled[0].to,
          bot: () => {
            const br = enabled.find((o) => o.gate && (o.gate.kind === 'secretKey' || p.coins > 500));
            return br ? br.to : pick(enabled).to;
          },
        });
        choice = enabled.find((o) => o.to === ans);
        this.setPhase('PLAYER_MOVE');
        if (choice.gate?.kind === 'toll') {
          this.spend(p, choice.gate.cost, '나룻배 통행료');
          this.addLog(`⛵ ${this.nick(p.id)} 통행료 ${choice.gate.cost}C를 내고 나룻배 지름길로!`);
        }
        if (choice.gate?.kind === 'secretKey') {
          p.items.splice(p.items.indexOf('secretKey'), 1);
          p.stats.itemsUsed++;
          this.addLog(`🗝 ${this.nick(p.id)} 비밀 열쇠로 대나무 숲 비밀 통로를 열었습니다!`, 'item');
          this.fx({ type: 'secret', pid: p.id, node: node.id });
          await this.sleep(1200);
        }
      }
      p.node = choice.to;
      steps--;
      path.push(p.node);
      const nn = NODES.get(p.node);
      if (nn.checkpoint && nn.checkpoint === p.cp + 1) p.cp = nn.checkpoint;
      if (nn.lapLine) {
        if (p.cp >= BOARD.checkpoints) { await flush(); await this.lapComplete(p); }
        p.cp = 0;
      }
      if (nn.event === 'sansin' || nn.event === 'dokkaebi') {
        if (this.settings.events) { await flush(); await this.npcEvent(p, nn.event); }
      }
    }
    await flush();
  }

  async lapComplete(p) {
    p.laps++;
    const lap = p.laps;
    const list = (this.lapFinishers[lap] ||= []);
    list.push(p.id);
    const place = list.length;
    const bonus = CONFIG.lapBonus[place - 1] ?? CONFIG.lapBonus[CONFIG.lapBonus.length - 1];
    p.stats.lapBonus += bonus;
    this.addLog(`🏮 ${this.nick(p.id)} ${lap}바퀴 완주! (${place}등) 완주 보너스 +${bonus}C`, 'big');
    this.fx({ type: 'lap', pid: p.id, lap, place, bonus });
    this.addCoins(p, bonus, '완주 보너스');
    await this.sleep(2200);
  }

  async npcEvent(p, kind) {
    const n = this.nick(p.id);
    if (kind === 'sansin') {
      if (this.night) { this.addLog(`🌙 산신령은 밤이라 주무시고 계십니다...`); return; }
      const bless = rnd(2) === 0;
      this.fx({ type: 'npc', npc: 'sansin', pid: p.id, good: bless });
      await this.sleep(1000);
      if (bless) {
        const [a, b] = CONFIG.npc.sansinBless;
        const v = a + rnd(b - a + 1);
        if (rnd(3) === 0) { p.shield = Math.min(2, p.shield + 1); this.addLog(`⛰ 산신령의 축복! ${n} 방어 효과 획득`); }
        else { this.addCoins(p, v, '산신령 축복'); this.addLog(`⛰ 산신령의 축복! ${n} +${v}C`); }
      } else {
        const [a, b] = CONFIG.npc.sansinCurse;
        const v = a + rnd(b - a + 1);
        const real = -this.addCoins(p, -v, '산신령 저주');
        this.addLog(`⛰ 산신령의 꾸지람... ${n} -${real}C`);
      }
    } else {
      const mult = this.night ? 2 : 1;
      this.fx({ type: 'npc', npc: 'dokkaebi', pid: p.id });
      await this.sleep(1000);
      const r = rnd(4);
      const [a, b] = CONFIG.npc.dokkaebiCoin;
      const v = (a + rnd(b - a + 1)) * mult;
      if (r === 0) { this.addCoins(p, v, '도깨비'); this.addLog(`👹 도깨비가 엽전을 줬다! ${n} +${v}C${mult > 1 ? ' (밤 2배)' : ''}`); }
      else if (r === 1) { const real = -this.addCoins(p, -v, '도깨비'); this.addLog(`👹 도깨비가 엽전을 훔쳐갔다! ${n} -${real}C${mult > 1 ? ' (밤 2배)' : ''}`); }
      else if (r === 2 && this.settings.items) { this.giveItem(p, pick(ITEM_KEYS), '도깨비 선물'); }
      else if (r === 3 && this.settings.items && p.items.length) { const [k] = p.items.splice(rnd(p.items.length), 1); this.addLog(`👹 도깨비가 ${n}의 「${CONFIG.items[k].name}」을 가져갔다!`); }
      else this.addLog(`👹 도깨비가 ${n}에게 윙크만 하고 사라졌다.`);
    }
    this.broadcastState();
    await this.sleep(1300);
  }

  giveItem(p, key, why) {
    if (p.items.length >= CONFIG.maxItems) {
      this.addLog(`🎒 ${this.nick(p.id)} 가방이 가득 차 「${CONFIG.items[key].name}」을 받지 못했습니다.`);
      return false;
    }
    p.items.push(key);
    this.addLog(`🧧 ${this.nick(p.id)} 「${CONFIG.items[key].name}」 획득! (${why})`, 'item');
    this.fx({ type: 'gotItem', pid: p.id, item: key });
    return true;
  }

  async chooseTarget(p, title) {
    const cands = this.others(p).map((q) => q.id);
    return this.ask(p.id, 'target', { title, candidates: cands }, CONFIG.timeouts.target, {
      validate: (a) => (cands.includes(a) ? a : undefined),
      fallback: () => pick(cands),
      bot: () => [...cands].sort((a, b) => this.P(b).coins - this.P(a).coins)[0],
    });
  }

  // ---------- 칸 이벤트 ----------
  async tileEvent(p) {
    const node = NODES.get(p.node);
    const type = node.type;
    const n = this.nick(p.id);
    this.fx({ type: 'tile', pid: p.id, node: node.id, tile: type });
    let extra = false;
    switch (type) {
      case 'start': this.addLog(`🏮 ${n} 전통 주막에 도착했습니다.`); break;
      case 'rest': this.addLog(`🍵 ${n} 휴식 칸 — 잠시 쉬어갑니다.`); break;
      case 'coinGain': this.addCoins(p, CONFIG.tile.coinGain, '코인 칸'); this.addLog(`💰 ${n} +${CONFIG.tile.coinGain}C`); break;
      case 'coinLoss': { const v = -this.addCoins(p, -CONFIG.tile.coinLoss, '코인 차감'); this.addLog(`💸 ${n} -${v}C`); this.fx({ type: 'emote', pid: p.id, emote: 'sad' }); break; }
      case 'jackpot': this.addCoins(p, CONFIG.tile.jackpot, '잭팟'); this.addLog(`🎉 잭팟!! ${n} +${CONFIG.tile.jackpot}C`, 'big'); this.fx({ type: 'emote', pid: p.id, emote: 'joy' }); break;
      case 'drink':
        if (this.settings.drink) await this.missions([p.id], 'drink', '술 칸');
        else this.addLog(`🍶 ${n} 술 칸 (술 미션 꺼짐 — 건배만!)`);
        break;
      case 'anju': await this.missions([p.id], 'anju', '안주 칸'); break;
      case 'golden':
        if (this.settings.events) await this.goldenKey(p);
        else this.addLog(`🔑 황금 열쇠 칸 (이벤트 꺼짐)`);
        break;
      case 'item':
        if (this.settings.items) this.giveItem(p, pick(ITEM_KEYS), '아이템 칸');
        else this.addLog('아이템 칸 (아이템 꺼짐)');
        break;
      case 'shop':
        if (this.settings.items) await this.shop(p);
        else this.addLog('상점이 문을 닫았습니다. (아이템 꺼짐)');
        break;
      case 'target': {
        const t = await this.chooseTarget(p, '방해할 상대를 지목하세요');
        const eff = pick(CONFIG.targetEffects);
        this.addLog(`👉 ${n} → ${this.nick(t)} 지목!`);
        await this.attack(p, this.P(t), eff);
        break;
      }
      case 'swap': {
        const t = await this.chooseTarget(p, '자리를 바꿀 상대를 고르세요');
        await this.attack(p, this.P(t), 'swap');
        break;
      }
      case 'thief': {
        const t = await this.chooseTarget(p, `코인 ${CONFIG.tile.thief}C를 훔칠 상대를 고르세요`);
        await this.attack(p, this.P(t), 'thief');
        break;
      }
      case 'extra': extra = true; break;
      case 'island': p.skipNext = true; this.addLog(`🏝 ${n} 무인도! 다음 보드 행동을 1회 쉽니다.`); this.fx({ type: 'emote', pid: p.id, emote: 'cry' }); break;
      case 'teleport': {
        const cands = MAIN_IDS.filter((id) => id !== p.node && id !== BOARD.startNode && NODES.get(id).type !== 'teleport');
        const dest = pick(cands);
        p.node = dest;
        this.addLog(`🌀 ${n} 순간이동! → ${NODES.get(dest).id}번 칸 (이벤트 없음)`);
        this.fx({ type: 'warp', moves: [{ pid: p.id, node: dest }] });
        break;
      }
      case 'defense': p.shield = Math.min(2, p.shield + 1); this.addLog(`🛡 ${n} 방어 효과 획득! (보유 ${p.shield})`); break;
      default: break;
    }
    this.broadcastState();
    await this.sleep(CONFIG.anim.event);
    return extra;
  }

  async missions(pids, kind, reason) {
    const prev = this.phase;
    this.setPhase('MISSION');
    for (const id of pids) {
      const s = this.P(id).stats;
      if (kind === 'drink') { s.drinkMissions++; this.totalDrinkMissions++; } else s.anjuMissions++;
    }
    this.addLog(`${kind === 'drink' ? '🍶 술 미션' : '🥟 안주 미션'}: ${pids.map((id) => this.nick(id)).join(', ')} (${reason})`, 'mission');
    this.fx({ type: 'mission', kind, pids, reason });
    await Promise.all(pids.map((id) => this.ask(id, 'mission', { kind, reason }, CONFIG.timeouts.mission, {
      validate: (a) => (a === 'done' || a === 'skip' ? a : undefined),
      fallback: () => 'skip',
      bot: () => 'skip',
    }).then((a) => {
      const s = this.P(id).stats;
      if (kind === 'drink') { if (a === 'done') s.drinkDone++; else s.drinkSkipped++; }
      else if (a === 'done') s.anjuDone++; else s.anjuSkipped++;
      this.addLog(`${this.nick(id)} ${kind === 'drink' ? '술' : '안주'} 미션 ${a === 'done' ? '완료 ✅' : '건너뜀'}`);
      this.fx({ type: 'missionDone', pid: id, kind, result: a });
    })));
    this.phase = prev;
    this.broadcastState();
  }

  async shop(p) {
    this.fx({ type: 'shop', pid: p.id });
    const catalog = ITEM_KEYS.map((k) => ({ key: k, price: CONFIG.items[k].price }));
    const ans = await this.ask(p.id, 'shop', { catalog, coins: p.coins, space: CONFIG.maxItems - p.items.length }, CONFIG.timeouts.shop, {
      validate: (a) => {
        const buy = Array.isArray(a?.buy) ? a.buy : [];
        if (buy.length > CONFIG.maxItems - p.items.length) return undefined;
        if (!buy.every((k) => CONFIG.items[k])) return undefined;
        const total = buy.reduce((s, k) => s + CONFIG.items[k].price, 0);
        if (total > p.coins) return undefined;
        return buy;
      },
      fallback: () => [],
      bot: () => {
        const aff = ITEM_KEYS.filter((k) => CONFIG.items[k].price + 200 <= p.coins);
        return aff.length && p.items.length < CONFIG.maxItems && rnd(2) ? [pick(aff)] : [];
      },
    });
    if (!ans.length) { this.addLog(`🏪 ${this.nick(p.id)} 구경만 하고 나왔습니다.`); return; }
    for (const k of ans) {
      this.spend(p, CONFIG.items[k].price, '상점');
      p.items.push(k);
    }
    this.addLog(`🏪 ${this.nick(p.id)} 구매: ${ans.map((k) => CONFIG.items[k].name).join(', ')}`, 'item');
  }

  drawKey() {
    if (!this.keyBag.length) {
      this.keyBag = shuffle(GOLDEN_KEYS.filter((k) => !k.needs || this.settings[k.needs]).map((k) => k.id));
    }
    const id = this.keyBag.pop();
    return GOLDEN_KEYS.find((k) => k.id === id);
  }

  async goldenKey(p) {
    const key = this.drawKey();
    p.stats.keys++;
    const n = this.nick(p.id);
    this.addLog(`🔑 ${n} 황금 열쇠: 「${key.title}」 ${key.desc}`, 'key');
    this.fx({ type: 'card', pid: p.id, key });
    await this.sleep(CONFIG.anim.card);
    const K = CONFIG.key;
    switch (key.id) {
      case 'stealLeader': {
        const leader = this.coinRank().find((q) => q.id !== p.id && q.coins > 0);
        const top = this.coinRank()[0];
        if (top.id === p.id || !leader) { this.addLog(`${n} 이미 1등이라 가져올 곳이 없습니다!`); break; }
        const v = this.transfer(top, p, K.stealLeaderMax, '황금 열쇠');
        this.addLog(`${n} ${this.nick(top.id)}에게서 ${v}C 획득!`);
        break;
      }
      case 'exchange': {
        const t = this.P(await this.chooseTarget(p, '코인을 교환할 상대를 고르세요'));
        const a = p.coins, b = t.coins;
        this.addCoins(p, b - a, '코인 교환'); this.addCoins(t, a - b, '코인 교환');
        this.addLog(`${n} ↔ ${this.nick(t.id)} 코인 교환! (${a}C ↔ ${b}C)`);
        break;
      }
      case 'gather': {
        const moves = this.others(p).map((q) => { q.node = p.node; return { pid: q.id, node: p.node }; });
        this.fx({ type: 'warp', moves });
        this.addLog(`모든 플레이어가 ${n}의 위치로 모였습니다!`);
        break;
      }
      case 'gamble': {
        if (rnd(2)) { this.addCoins(p, K.coinFlip, '도깨비 내기'); this.addLog(`${n} 내기 승리! +${K.coinFlip}C`); this.fx({ type: 'emote', pid: p.id, emote: 'joy' }); }
        else { const v = -this.addCoins(p, -K.coinFlip, '도깨비 내기'); this.addLog(`${n} 내기 패배... -${v}C`); this.fx({ type: 'emote', pid: p.id, emote: 'cry' }); }
        break;
      }
      case 'tribute': { let sum = 0; for (const q of this.others(p)) sum += this.transfer(q, p, K.eachTakeMax, '세배'); this.addLog(`${n} 세뱃돈 총 ${sum}C!`); break; }
      case 'equalize': {
        const total = this.players.reduce((s, q) => s + q.coins, 0);
        const each = Math.floor(total / this.players.length);
        for (const q of this.players) this.addCoins(q, each - q.coins, '균등 분배');
        this.addLog(`모든 플레이어 코인이 ${each}C로 균등 분배되었습니다!`);
        break;
      }
      case 'helpLast': {
        const last = this.coinRank().at(-1);
        this.addCoins(last, K.lastPlaceGift, '산신령의 자비');
        this.addLog(`꼴등 ${this.nick(last.id)}에게 +${K.lastPlaceGift}C!`);
        break;
      }
      case 'randomItem': this.giveItem(p, pick(ITEM_KEYS), '황금 열쇠'); break;
      case 'loseItem': {
        if (!p.items.length) { this.addLog(`${n} 잃을 아이템이 없어 다행!`); break; }
        const [k] = p.items.splice(rnd(p.items.length), 1);
        this.addLog(`${n} 「${CONFIG.items[k].name}」 소멸...`);
        break;
      }
      case 'allAnju': await this.missions(this.players.map((q) => q.id), 'anju', '황금 열쇠'); break;
      case 'selfDrink': await this.missions([p.id], 'drink', '황금 열쇠'); break;
      case 'shufflePos': {
        const pos = shuffle(this.players.map((q) => q.node));
        const moves = this.players.map((q, i) => { q.node = pos[i]; return { pid: q.id, node: q.node }; });
        this.fx({ type: 'warp', moves });
        this.addLog('모든 플레이어 위치가 뒤섞였습니다!');
        break;
      }
      case 'chooseDice': {
        const v = await this.ask(p.id, 'number', { title: '다음 주사위 숫자를 고르세요' }, CONFIG.timeouts.choice, {
          validate: (a) => (Number.isInteger(a) && a >= 1 && a <= 6 ? a : undefined), fallback: () => 6, bot: () => 1 + rnd(6),
        });
        p.fixedDice = v;
        this.addLog(`${n} 다음 주사위를 ${v}(으)로 정했습니다.`);
        break;
      }
      case 'tax': { const v = -this.addCoins(p, -Math.floor(p.coins * K.taxRate), '세금'); this.addLog(`${n} 세금 ${v}C 납부`); break; }
      case 'breakItem': {
        const withItems = this.others(p).filter((q) => q.items.length);
        if (!withItems.length) { this.addLog('아이템을 가진 상대가 없습니다.'); break; }
        const cands = withItems.map((q) => q.id);
        const t = await this.ask(p.id, 'target', { title: '아이템을 없앨 상대를 고르세요', candidates: cands }, CONFIG.timeouts.target, {
          validate: (a) => (cands.includes(a) ? a : undefined), fallback: () => pick(cands), bot: () => pick(cands),
        });
        const q = this.P(t);
        const [k] = q.items.splice(rnd(q.items.length), 1);
        this.addLog(`${this.nick(q.id)}의 「${CONFIG.items[k].name}」이 부서졌습니다!`);
        break;
      }
      case 'loan': {
        this.addCoins(p, K.loan, '외상');
        p.loanDue += K.loan;
        this.addLog(`${n} 주막 외상 +${K.loan}C (다음 차례에 상환)`);
        break;
      }
      default: break;
    }
    this.broadcastState();
    await this.sleep(1000);
  }

  // ---------- 미니게임 ----------
  nextMinigame() {
    const pool = this.settings.minigames.filter((m) => MINIGAME_IDS.includes(m));
    if (!this.mgBag.length) {
      this.mgBag = shuffle([...pool]);
      if (this.mgBag.length > 1 && this.mgBag[this.mgBag.length - 1] === this.lastMg) {
        [this.mgBag[0], this.mgBag[this.mgBag.length - 1]] = [this.mgBag[this.mgBag.length - 1], this.mgBag[0]];
      }
    }
    this.lastMg = this.mgBag.pop();
    return this.lastMg;
  }

  // 미니게임 단위 테스트: 보드·턴 없이 같은 미니게임을 반복 (최대 MG_TEST_ROUNDS 판 뒤 종료)
  async mgTestLoop() {
    this.turn = 1;
    this.addLog(`🧪 미니게임 테스트: ${CONFIG.minigames[this.settings.mgTest].name}`, 'big');
    for (let i = 0; i < MG_TEST_ROUNDS; i++) {
      await this.minigameRound();
      await this.sleep(800);
    }
    this.finish();
  }

  async minigameRound() {
    const id = this.nextMinigame();
    const ids = this.players.map((p) => p.id);
    this.mgInfo = { id, stage: 'select', pool: this.settings.minigames };
    this.setPhase('MINIGAME_SELECT');
    this.fx({ type: 'mgSelect', id, pool: this.settings.minigames });
    this.addLog(`🎪 미니게임: ${CONFIG.minigames[id].name}!`, 'big');
    await this.sleep(this.settings.mgTest ? 300 : CONFIG.anim.mgSelect);

    this.mgInfo = { id, stage: 'instruction' };
    this.setPhase('MINIGAME_INSTRUCTION');
    await this.sleep(500);
    this.mgInfo = { id, stage: 'ready' };
    this.setPhase('MINIGAME_READY');
    await Promise.all(ids.map((pid) => this.ask(pid, 'mgReady', { id }, CONFIG.timeouts.mgReady,
      { validate: () => true, fallback: () => true, bot: () => true })));

    const mg = createMinigame(id, this, ids);
    this.mg = mg;
    const countdownEnd = Date.now() + CONFIG.anim.countdown * FAST;
    this.mgInfo = { id, stage: 'countdown', startsAt: countdownEnd };
    this.setPhase('MINIGAME_COUNTDOWN');
    this.room.broadcast({ t: 'mg', id, s: mg.snapshot(), now: Date.now() });
    await this.sleep(CONFIG.anim.countdown);

    const dur = CONFIG.minigames[id].seconds * 1000 * FAST;
    const start = Date.now();
    const end = start + dur;
    mg.start(start, end);
    this.mgInfo = { id, stage: 'play', endsAt: end };
    this.setPhase('MINIGAME_PLAY');
    let last = start, k = 0;
    const bots = ids.filter((pid) => this.rp(pid).isBot);
    while (Date.now() < end && !mg.done) {
      await this.sleep(33 / FAST);
      const now = Date.now();
      for (const b of bots) { try { mg.bot(b, now); } catch (e) { console.error('bot', e); } }
      mg.tick(Math.min(0.1, (now - last) / 1000), now);
      last = now;
      if (++k % 2 === 0) this.room.broadcast({ t: 'mg', id, s: mg.snapshot(), now });
    }
    mg.finish?.(Date.now());
    this.room.broadcast({ t: 'mg', id, s: mg.snapshot(), now: Date.now() });
    const ranking = mg.ranking(); // [{pid, score, sub, label, tiebreak}]
    this.mg = null;

    const rewards = ranking.map((r, i) => {
      const coins = CONFIG.minigameRewards[i] || 0;
      const drink = this.settings.drink && i + 1 >= CONFIG.drinkMissionFromRank;
      return { ...r, rank: i + 1, coins, drink };
    });
    this.mgInfo = { id, stage: 'result', ranking: rewards };
    this.setPhase('MINIGAME_RESULT');
    this.fx({ type: 'mgResult', id, ranking: rewards });
    this.addLog(`🏆 ${CONFIG.minigames[id].name} 결과: ` + rewards.map((r) => `${r.rank}.${this.nick(r.pid)}`).join(' '), 'big');
    await this.sleep(CONFIG.anim.mgResult);

    this.setPhase('REWARD');
    for (const r of rewards) {
      const p = this.P(r.pid);
      p.stats.mgPlays++; p.stats.mgRankSum += r.rank;
      if (r.rank === 1) p.stats.mgWins++;
      if (r.coins) this.addCoins(p, r.coins, `${CONFIG.minigames[id].name} ${r.rank}등`);
    }
    this.broadcastState();
    await this.sleep(1200);
    const drinkers = rewards.filter((r) => r.drink).map((r) => r.pid);
    if (drinkers.length) await this.missions(drinkers, 'drink', `${CONFIG.minigames[id].name} 하위 순위`);
    this.mgInfo = null;
    this.broadcastState();
  }

  // ---------- 종료 ----------
  finish() {
    const sorted = [...this.players].sort((a, b) => b.coins - a.coins);
    let rank = 0, prev = null;
    const standings = sorted.map((p, i) => {
      if (p.coins !== prev) { rank = i + 1; prev = p.coins; }
      const s = p.stats;
      return {
        pid: p.id, rank, coins: p.coins, laps: p.laps, ...s,
        mgAvg: s.mgPlays ? +(s.mgRankSum / s.mgPlays).toFixed(2) : null,
      };
    });
    const maxDrink = Math.max(...this.players.map((p) => p.stats.drinkDone));
    this.result = {
      standings,
      winners: standings.filter((s) => s.rank === 1).map((s) => s.pid),
      mostDrink: maxDrink > 0 ? this.players.filter((p) => p.stats.drinkDone === maxDrink).map((p) => p.id) : [],
      maxDrink,
      totalDrinkMissions: this.totalDrinkMissions,
    };
    this.current = null;
    this.addLog(`👑 최종 우승: ${this.result.winners.map((id) => this.nick(id)).join(', ')}!`, 'big');
    this.setPhase('GAME_RESULT');
    this.fx({ type: 'final', result: this.result });
  }
}

export { BOARD, NODES };
