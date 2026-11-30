import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BOARD,
  addPlayer,
  createGame,
  currentPlayerId,
  rollDice,
  setConnected,
  skipDisconnectedTurn,
  isCurrentPlayerAway,
  startGame,
  walk,
  type PublicGameState,
  type RuleResult,
} from '../src';

function ok(r: RuleResult): PublicGameState {
  if (!r.ok) throw new Error(`expected ok, got ${r.error}`);
  return r.state;
}

function threePlayers(): PublicGameState {
  let s = createGame('ABCD');
  s = ok(addPlayer(s, 'a', 'Alice'));
  s = ok(addPlayer(s, 'b', 'Bob'));
  s = ok(addPlayer(s, 'c', '철수'));
  return s;
}

describe('board', () => {
  it('has 20 tiles forming a loop', () => {
    expect(DEFAULT_BOARD.tiles).toHaveLength(20);
    expect(DEFAULT_BOARD.tiles[0]!.kind).toBe('start');
  });
  it('wraps around and counts laps', () => {
    const { path, lapsCompleted } = walk(DEFAULT_BOARD, 18, 4);
    expect(path).toEqual([19, 0, 1, 2]);
    expect(lapsCompleted).toBe(1);
  });
});

describe('lobby', () => {
  it('first player becomes host and colors are unique', () => {
    const s = threePlayers();
    expect(s.hostId).toBe('a');
    expect(new Set(s.players.map((p) => p.color)).size).toBe(3);
  });
  it('rejects empty names', () => {
    const r = addPlayer(createGame('X'), 'a', '   ');
    expect(r).toEqual({ ok: false, error: 'bad_name' });
  });
  it('only host can start', () => {
    const s = threePlayers();
    expect(startGame(s, 'b')).toEqual({ ok: false, error: 'not_host' });
    expect(ok(startGame(s, 'a')).phase).toBe('rolling');
  });
  it('leaving in lobby removes the player and passes host', () => {
    const s = ok(setConnected(threePlayers(), 'a', false));
    expect(s.players.map((p) => p.id)).toEqual(['b', 'c']);
    expect(s.hostId).toBe('b');
  });
});

describe('turns', () => {
  it('enforces turn order and moves pieces', () => {
    let s = ok(startGame(threePlayers(), 'a'));
    expect(rollDice(s, 'b', 3)).toEqual({ ok: false, error: 'not_your_turn' });
    s = ok(rollDice(s, 'a', 3));
    expect(s.players.find((p) => p.id === 'a')!.position).toBe(3);
    expect(currentPlayerId(s)).toBe('b');
  });

  it('emits roundCompleted after everyone rolled once', () => {
    let s = ok(startGame(threePlayers(), 'a'));
    s = ok(rollDice(s, 'a', 1));
    s = ok(rollDice(s, 'b', 2));
    const r = rollDice(s, 'c', 6);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.events.map((e) => e.kind)).toEqual(['diceRolled', 'roundCompleted', 'turnChanged']);
    expect(r.state.round).toBe(2);
    expect(currentPlayerId(r.state)).toBe('a');
  });

  it('skips disconnected players when advancing', () => {
    let s = ok(startGame(threePlayers(), 'a'));
    s = ok(setConnected(s, 'b', false));
    s = ok(rollDice(s, 'a', 2));
    expect(currentPlayerId(s)).toBe('c');
  });

  it('keeps the turn for a dropped player until the server skips it', () => {
    let s = ok(startGame(threePlayers(), 'a'));
    s = ok(setConnected(s, 'a', false));
    expect(currentPlayerId(s)).toBe('a');
    expect(isCurrentPlayerAway(s)).toBe(true);
    // 유예 시간 안에 돌아오면 그대로 내 차례
    expect(currentPlayerId(ok(setConnected(s, 'a', true)))).toBe('a');
    // 안 돌아오면 서버가 넘김
    s = ok(skipDisconnectedTurn(s));
    expect(currentPlayerId(s)).toBe('b');
  });

  it('rejects rolls before the game starts', () => {
    expect(rollDice(threePlayers(), 'a', 4)).toEqual({ ok: false, error: 'wrong_phase' });
  });
});
