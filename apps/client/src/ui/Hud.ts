import { currentPlayerId, type PublicGameState } from '@ulymposs/shared';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

const PHASE_LABEL: Record<PublicGameState['phase'], string> = {
  lobby: '대기 중',
  rolling: '주사위 차례',
  minigame: '미니게임',
};

export class Hud {
  readonly rollBtn = $<HTMLButtonElement>('roll');
  readonly startBtn = $<HTMLButtonElement>('start');

  show(roomCode: string): void {
    $('lobby').classList.add('hidden');
    $('hud').classList.remove('hidden');
    $('room-code').textContent = roomCode;
    $('copy-link').onclick = () => {
      const url = `${location.origin}${location.pathname}?room=${roomCode}`;
      void navigator.clipboard?.writeText(url);
      this.log('참가 링크를 복사했습니다');
    };
  }

  setConnected(ok: boolean): void {
    $('conn').classList.toggle('hidden', ok);
  }

  render(state: PublicGameState, me: string | null, busy: boolean): void {
    $('round').textContent = String(state.round);
    $('phase').textContent = PHASE_LABEL[state.phase];
    const turnId = currentPlayerId(state);

    const ul = $('players');
    ul.replaceChildren(
      ...state.players.map((p) => {
        const li = document.createElement('li');
        if (state.phase === 'rolling' && p.id === turnId) li.classList.add('turn');
        if (!p.connected) li.classList.add('off');
        const sw = document.createElement('span');
        sw.className = 'swatch';
        sw.style.background = hex(p.color);
        const tags = [p.id === me ? '나' : '', p.id === state.hostId ? '방장' : '', p.connected ? '' : '연결 끊김']
          .filter(Boolean)
          .join(', ');
        li.append(sw, `${p.name}${tags ? ` (${tags})` : ''} · ${p.position}칸 · ${p.laps}바퀴`);
        return li;
      }),
    );

    this.startBtn.classList.toggle('hidden', !(state.phase === 'lobby' && state.hostId === me));

    const turnName = state.players.find((p) => p.id === turnId)?.name ?? '';
    const myTurn = state.phase === 'rolling' && turnId === me;
    $('turn').textContent =
      state.phase === 'lobby' ? '방장이 게임을 시작하면 주사위를 굴릴 수 있어요' : myTurn ? '내 차례!' : `${turnName} 님의 차례`;
    this.rollBtn.disabled = !myTurn || busy;
  }

  log(text: string): void {
    const li = document.createElement('li');
    li.textContent = text;
    const ol = $('log');
    ol.prepend(li);
    while (ol.children.length > 50) ol.lastChild?.remove();
  }

  lobbyError(text: string): void {
    $('lobby-error').textContent = text;
  }
}
