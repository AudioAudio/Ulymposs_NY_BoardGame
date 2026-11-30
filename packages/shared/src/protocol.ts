/**
 * 클라이언트 <-> 서버 WebSocket 메시지 정의.
 * 모든 메시지는 JSON 이며 `type` 필드로 구분한다.
 * 프로토콜이 깨지는 변경을 하면 PROTOCOL_VERSION 을 올린다.
 */
import type { GameEvent, PublicGameState } from './state';

export const PROTOCOL_VERSION = 1;

export type ClientMessage =
  | { type: 'join'; name: string; resumeToken?: string; protocol: number }
  | { type: 'start' }
  | { type: 'roll' }
  | { type: 'ping'; t: number };

export type ServerMessage =
  | { type: 'welcome'; playerId: string; resumeToken: string; state: PublicGameState }
  | { type: 'state'; state: PublicGameState }
  /** 상태 변화와 함께 일어난 일들(연출용). 클라이언트는 events 를 재생한 뒤 state 로 맞춘다. */
  | { type: 'events'; events: GameEvent[]; state: PublicGameState }
  | { type: 'error'; code: ErrorCode; message: string }
  | { type: 'pong'; t: number };

export type ErrorCode =
  | 'bad_message'
  | 'protocol_mismatch'
  | 'not_joined'
  | 'room_full'
  | 'not_host'
  | 'not_your_turn'
  | 'wrong_phase'
  | 'bad_name';
