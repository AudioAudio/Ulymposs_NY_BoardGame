import type { GameEvent, PublicGameState, ServerMessage } from '@ulymposs/shared';
import { AssetRegistry } from './assets/AssetRegistry';
import { GameClient, createRoom } from './net/GameClient';
import { BoardScene } from './scene/BoardScene';
import { Hud } from './ui/Hud';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const NAME_KEY = 'ulymposs.name';

const ERROR_TEXT: Record<string, string> = {
  room_full: '방이 가득 찼습니다',
  bad_name: '닉네임을 입력하세요',
  not_your_turn: '아직 내 차례가 아닙니다',
  not_host: '방장만 시작할 수 있습니다',
  wrong_phase: '지금은 할 수 없는 동작입니다',
  protocol_mismatch: '게임이 업데이트되었습니다. 새로고침 해주세요',
};

async function main() {
  const assets = new AssetRegistry();
  await assets.preload();
  const scene = new BoardScene($<HTMLCanvasElement>('scene'), assets);
  const hud = new Hud();

  const nameInput = $<HTMLInputElement>('name');
  const roomInput = $<HTMLInputElement>('room');
  nameInput.value = localStorage.getItem(NAME_KEY) ?? '';
  roomInput.value = new URLSearchParams(location.search).get('room') ?? '';

  let client: GameClient | null = null;
  let me: string | null = null;
  let latest: PublicGameState | null = null;
  let busy = false;
  /** 서버 메시지를 순서대로 처리 (연출이 겹치지 않도록) */
  let queue: Promise<void> = Promise.resolve();

  const nameOf = (id: string) => latest?.players.find((p) => p.id === id)?.name ?? '?';

  function render() {
    if (latest) hud.render(latest, me, busy);
  }

  async function playEvents(events: GameEvent[], state: PublicGameState) {
    for (const e of events) {
      switch (e.kind) {
        case 'playerJoined':
          // 이름을 알기 위해 상태를 먼저 반영
          latest = state;
          hud.log(`${nameOf(e.playerId)} 님 입장`);
          break;
        case 'playerLeft':
          hud.log(`${nameOf(e.playerId)} 님 연결 끊김`);
          break;
        case 'gameStarted':
          hud.log('게임 시작!');
          break;
        case 'diceRolled':
          busy = true;
          render();
          await scene.playDice(e.value);
          hud.log(`${nameOf(e.playerId)} 님이 ${e.value}을(를) 굴렸습니다`);
          await scene.playMove(e.playerId, e.path);
          scene.hideDice();
          if (e.lapsCompleted > 0) hud.log(`${nameOf(e.playerId)} 님 한 바퀴 완주!`);
          break;
        case 'roundCompleted':
          // 다음 마일스톤: 여기서 미니게임 화면으로 전환
          hud.log(`라운드 ${e.round} 종료 (미니게임 자리)`);
          break;
        case 'turnChanged':
          break;
      }
    }
    busy = false;
    latest = state;
    scene.applyState(state);
    render();
  }

  function handle(msg: ServerMessage) {
    switch (msg.type) {
      case 'welcome':
        me = msg.playerId;
        latest = msg.state;
        scene.applyState(msg.state);
        render();
        break;
      case 'state':
        latest = msg.state;
        scene.applyState(msg.state);
        render();
        break;
      case 'events': {
        const { events, state } = msg;
        queue = queue.then(() => playEvents(events, state));
        break;
      }
      case 'error':
        hud.log(`⚠ ${ERROR_TEXT[msg.code] ?? msg.message}`);
        hud.lobbyError(ERROR_TEXT[msg.code] ?? msg.message);
        break;
      case 'pong':
        break;
    }
  }

  function enter(roomCode: string) {
    const name = nameInput.value.trim();
    if (!name) return hud.lobbyError('닉네임을 입력하세요');
    localStorage.setItem(NAME_KEY, name);
    history.replaceState(null, '', `?room=${roomCode}`);
    client = new GameClient(roomCode, name);
    client.on((m) => handle(m));
    client.onConnectionChange = (ok) => hud.setConnected(ok);
    client.connect();
    hud.show(roomCode);
  }

  $('create').onclick = async () => {
    try {
      enter(await createRoom());
    } catch (e) {
      hud.lobbyError(String(e));
    }
  };
  $('join').onclick = () => {
    const code = roomInput.value.trim().toUpperCase();
    if (!/^[A-Z0-9]{4,8}$/.test(code)) return hud.lobbyError('방 코드를 확인하세요');
    enter(code);
  };
  hud.startBtn.onclick = () => client?.send({ type: 'start' });
  hud.rollBtn.onclick = () => {
    hud.rollBtn.disabled = true;
    client?.send({ type: 'roll' });
  };
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !hud.rollBtn.disabled && document.activeElement?.tagName !== 'INPUT') hud.rollBtn.click();
  });
}

void main();
