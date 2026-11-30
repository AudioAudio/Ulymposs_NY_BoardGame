/**
 * 보드 정의. 서버(이동 계산)와 클라이언트(3D 배치)가 같은 데이터를 쓴다.
 *
 * 지금은 6x6 격자의 테두리를 도는 20칸짜리 순환 보드.
 * 나중에 칸 종류(이벤트, 함정, 후원 칸 등)를 늘릴 때는 TileKind 와 BOARD.tiles 만 바꾸면 된다.
 */

export type TileKind = 'start' | 'normal';

export interface TileDef {
  index: number;
  kind: TileKind;
  /** 보드 격자 좌표(칸 단위). 클라이언트는 이를 월드 좌표로 바꿔 배치한다. */
  grid: { x: number; z: number };
}

export interface BoardDef {
  id: string;
  tiles: TileDef[];
}

/** side x side 격자의 테두리를 시계 방향으로 도는 칸 목록을 만든다. */
export function buildLoopBoard(id: string, side: number): BoardDef {
  if (side < 2) throw new Error('side must be >= 2');
  const coords: { x: number; z: number }[] = [];
  const max = side - 1;
  for (let x = 0; x < max; x++) coords.push({ x, z: 0 });
  for (let z = 0; z < max; z++) coords.push({ x: max, z });
  for (let x = max; x > 0; x--) coords.push({ x, z: max });
  for (let z = max; z > 0; z--) coords.push({ x: 0, z });
  return {
    id,
    tiles: coords.map((grid, index) => ({
      index,
      kind: index === 0 ? 'start' : 'normal',
      grid,
    })),
  };
}

export const DEFAULT_BOARD: BoardDef = buildLoopBoard('loop-20', 6);

/** from 칸에서 steps 만큼 앞으로 갈 때 지나는 칸(도착 칸 포함)과 한 바퀴를 돌았는지 여부. */
export function walk(board: BoardDef, from: number, steps: number): { path: number[]; lapsCompleted: number } {
  const n = board.tiles.length;
  const path: number[] = [];
  let lapsCompleted = 0;
  let pos = from;
  for (let i = 0; i < steps; i++) {
    pos = (pos + 1) % n;
    if (pos === 0) lapsCompleted++;
    path.push(pos);
  }
  return { path, lapsCompleted };
}
