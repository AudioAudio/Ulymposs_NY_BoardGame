import { Yut } from './yut.js';
import { Alkkagi } from './alkkagi.js';
import { Jegi } from './jegi.js';
import { Tuho } from './tuho.js';
import { Top } from './top.js';
import { Marble } from './marble.js';
import { Land } from './land.js';
import { Kite } from './kite.js';

const REG = { yut: Yut, alkkagi: Alkkagi, jegi: Jegi, tuho: Tuho, top: Top, marble: Marble, land: Land, kite: Kite };

export function createMinigame(id, game, ids) {
  const C = REG[id];
  if (!C) throw new Error('unknown minigame ' + id);
  return new C(game, ids);
}
