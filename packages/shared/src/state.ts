export type GamePhase =
  /** 대기실: 참가자 모집, 호스트가 시작 */
  | 'lobby'
  /** 주사위 굴리는 중 */
  | 'rolling'
  /** (다음 마일스톤) 라운드 끝 미니게임 진행 중 */
  | 'minigame';

export interface Player {
  id: string;
  name: string;
  /** 0xRRGGBB. 말 색상. */
  color: number;
  /** 현재 칸 index */
  position: number;
  laps: number;
  connected: boolean;
}

export interface PublicGameState {
  roomCode: string;
  phase: GamePhase;
  hostId: string | null;
  players: Player[];
  /** 차례 순서 (player id) */
  turnOrder: string[];
  /** turnOrder 기준 현재 차례 index */
  turnIndex: number;
  /** 1부터 시작. 모든 참가자가 한 번씩 굴리면 1 증가 */
  round: number;
  boardId: string;
  /** 상태가 바뀔 때마다 증가. 클라이언트가 오래된 상태를 버리는 데 쓴다. */
  version: number;
}

/**
 * 게임 안에서 일어난 일. 연출(애니메이션)과 로그에 쓰이고,
 * 나중에 미니게임/후원 이벤트도 여기에 종류를 추가한다.
 */
export type GameEvent =
  | { kind: 'playerJoined'; playerId: string }
  | { kind: 'playerLeft'; playerId: string }
  | { kind: 'gameStarted' }
  | { kind: 'diceRolled'; playerId: string; value: number; from: number; path: number[]; lapsCompleted: number }
  | { kind: 'turnChanged'; playerId: string }
  /** 모든 참가자가 한 번씩 굴림. 다음 마일스톤에서 여기서 미니게임으로 넘어간다. */
  | { kind: 'roundCompleted'; round: number };
