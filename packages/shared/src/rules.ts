/**
 * 게임 규칙. 부수효과 없는 순수 함수로만 구성한다.
 * 서버(Durable Object)가 권위를 갖고 이 함수들을 호출하며, 테스트도 이 함수들을 대상으로 한다.
 * 난수(주사위 값)는 호출하는 쪽에서 넣어준다 → 테스트에서 결정적으로 재현 가능.
 */
import { DEFAULT_BOARD, walk, type BoardDef } from './board';
import type { GameEvent, Player, PublicGameState } from './state';

export const MAX_PLAYERS = 8;
export const MAX_NAME_LENGTH = 16;
export const DIE_SIDES = 6;

export const PLAYER_COLORS = [
  0xe63946, 0x457b9d, 0x2a9d8f, 0xe9c46a, 0x9b5de5, 0xf4a261, 0x00bbf9, 0x8ac926,
];

export type RuleError = 'room_full' | 'not_host' | 'not_your_turn' | 'wrong_phase' | 'bad_name';

export type RuleResult =
  | { ok: true; state: PublicGameState; events: GameEvent[] }
  | { ok: false; error: RuleError };

const boards: Record<string, BoardDef> = { [DEFAULT_BOARD.id]: DEFAULT_BOARD };
export function getBoard(id: string): BoardDef {
  const b = boards[id];
  if (!b) throw new Error(`unknown board ${id}`);
  return b;
}

export function createGame(roomCode: string, boardId = DEFAULT_BOARD.id): PublicGameState {
  return {
    roomCode,
    phase: 'lobby',
    hostId: null,
    players: [],
    turnOrder: [],
    turnIndex: 0,
    round: 1,
    boardId,
    version: 0,
  };
}

export function sanitizeName(raw: string): string | null {
  const name = raw.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, MAX_NAME_LENGTH);
  return name.length > 0 ? name : null;
}

export function currentPlayerId(s: PublicGameState): string | null {
  return s.turnOrder[s.turnIndex] ?? null;
}

function bump(s: PublicGameState): PublicGameState {
  return { ...s, version: s.version + 1 };
}

function pickColor(s: PublicGameState): number {
  const used = new Set(s.players.map((p) => p.color));
  return PLAYER_COLORS.find((c) => !used.has(c)) ?? PLAYER_COLORS[s.players.length % PLAYER_COLORS.length]!;
}

/** 새 참가자. 게임 도중 들어오면 차례 순서 맨 뒤에 붙는다. */
export function addPlayer(s: PublicGameState, id: string, rawName: string): RuleResult {
  const name = sanitizeName(rawName);
  if (!name) return { ok: false, error: 'bad_name' };
  if (s.players.length >= MAX_PLAYERS) return { ok: false, error: 'room_full' };
  const player: Player = { id, name, color: pickColor(s), position: 0, laps: 0, connected: true };
  const next: PublicGameState = {
    ...s,
    players: [...s.players, player],
    turnOrder: [...s.turnOrder, id],
    hostId: s.hostId ?? id,
  };
  return { ok: true, state: bump(next), events: [{ kind: 'playerJoined', playerId: id }] };
}

/**
 * 접속 상태 변경.
 * - 대기실에서 나가면 아예 제거.
 * - 게임 중에 끊기면 자리 유지(재접속 가능).
 */
export function setConnected(s: PublicGameState, id: string, connected: boolean): RuleResult {
  const player = s.players.find((p) => p.id === id);
  if (!player) return { ok: true, state: s, events: [] };

  if (!connected && s.phase === 'lobby') {
    const players = s.players.filter((p) => p.id !== id);
    const turnOrder = s.turnOrder.filter((pid) => pid !== id);
    const hostId = s.hostId === id ? (players[0]?.id ?? null) : s.hostId;
    return { ok: true, state: bump({ ...s, players, turnOrder, hostId, turnIndex: 0 }), events: [{ kind: 'playerLeft', playerId: id }] };
  }

  const next: PublicGameState = {
    ...s,
    players: s.players.map((p) => (p.id === id ? { ...p, connected } : p)),
  };
  const events: GameEvent[] = [];
  if (!connected) {
    events.push({ kind: 'playerLeft', playerId: id });
    if (next.hostId === id) {
      next.hostId = next.players.find((p) => p.connected)?.id ?? next.hostId;
    }
    // 차례는 바로 넘기지 않는다. 새로고침 등으로 금방 돌아올 수 있으므로
    // 서버가 유예 시간 뒤에 skipDisconnectedTurn() 을 호출한다.
  } else {
    events.push({ kind: 'playerJoined', playerId: id });
    if (next.hostId && !next.players.find((p) => p.id === next.hostId)?.connected) next.hostId = id;
  }
  return { ok: true, state: bump(next), events };
}

/** 현재 차례인 사람이 접속이 끊겨 있으면 차례를 넘긴다 (서버가 유예 시간 뒤 호출). */
export function skipDisconnectedTurn(s: PublicGameState): RuleResult {
  if (s.phase !== 'rolling') return { ok: true, state: s, events: [] };
  const cur = s.players.find((p) => p.id === currentPlayerId(s));
  if (!cur || cur.connected) return { ok: true, state: s, events: [] };
  const adv = advanceTurn(s);
  return { ok: true, state: bump(adv.state), events: adv.events };
}

/** 지금 차례인 사람이 접속이 끊겨 있는가 */
export function isCurrentPlayerAway(s: PublicGameState): boolean {
  if (s.phase !== 'rolling') return false;
  const cur = s.players.find((p) => p.id === currentPlayerId(s));
  return !!cur && !cur.connected;
}

export function startGame(s: PublicGameState, byId: string): RuleResult {
  if (s.phase !== 'lobby') return { ok: false, error: 'wrong_phase' };
  if (s.hostId !== byId) return { ok: false, error: 'not_host' };
  const next: PublicGameState = { ...s, phase: 'rolling', turnIndex: 0, round: 1 };
  const first = currentPlayerId(next);
  const events: GameEvent[] = [{ kind: 'gameStarted' }];
  if (first) events.push({ kind: 'turnChanged', playerId: first });
  return { ok: true, state: bump(next), events };
}

/**
 * 다음 차례로. 접속이 끊긴 사람은 건너뛴다 (모두 끊겼으면 바로 다음 사람).
 * 차례가 한 바퀴 돌면(turnOrder 끝 → 처음) 라운드 종료 이벤트를 낸다.
 */
function advanceTurn(s: PublicGameState): { state: PublicGameState; events: GameEvent[] } {
  const n = s.turnOrder.length;
  const events: GameEvent[] = [];
  if (n === 0) return { state: s, events };
  let idx = s.turnIndex;
  let round = s.round;
  for (let i = 0; i < n; i++) {
    idx++;
    if (idx >= n) {
      idx = 0;
      events.push({ kind: 'roundCompleted', round });
      round++;
    }
    const pid = s.turnOrder[idx]!;
    if (s.players.find((p) => p.id === pid)?.connected) break;
  }
  const state = { ...s, turnIndex: idx, round };
  events.push({ kind: 'turnChanged', playerId: s.turnOrder[idx]! });
  return { state, events };
}

/** 주사위 굴리기. value 는 서버가 만든 난수(1..DIE_SIDES). */
export function rollDice(s: PublicGameState, byId: string, value: number): RuleResult {
  if (s.phase !== 'rolling') return { ok: false, error: 'wrong_phase' };
  if (currentPlayerId(s) !== byId) return { ok: false, error: 'not_your_turn' };
  if (!Number.isInteger(value) || value < 1 || value > DIE_SIDES) throw new Error(`bad die value ${value}`);

  const board = getBoard(s.boardId);
  const player = s.players.find((p) => p.id === byId)!;
  const { path, lapsCompleted } = walk(board, player.position, value);
  const to = path[path.length - 1]!;
  const moved: PublicGameState = {
    ...s,
    players: s.players.map((p) => (p.id === byId ? { ...p, position: to, laps: p.laps + lapsCompleted } : p)),
  };
  const events: GameEvent[] = [
    { kind: 'diceRolled', playerId: byId, value, from: player.position, path, lapsCompleted },
  ];
  const adv = advanceTurn(moved);
  events.push(...adv.events);
  return { ok: true, state: bump(adv.state), events };
}
