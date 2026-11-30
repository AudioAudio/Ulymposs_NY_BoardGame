/** 아주 작은 트윈 도구. 렌더 루프에서 update(now) 를 호출한다. */
export type Ease = (t: number) => number;
export const easeInOut: Ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
export const easeOut: Ease = (t) => 1 - (1 - t) ** 3;

interface Tween {
  start: number;
  duration: number;
  ease: Ease;
  onUpdate: (k: number) => void;
  resolve: () => void;
}

export class Tweens {
  private active: Tween[] = [];

  run(duration: number, onUpdate: (k: number) => void, ease: Ease = easeInOut): Promise<void> {
    return new Promise((resolve) => {
      this.active.push({ start: performance.now(), duration, ease, onUpdate, resolve });
    });
  }

  update(now: number): void {
    this.active = this.active.filter((t) => {
      const raw = Math.min(1, (now - t.start) / t.duration);
      t.onUpdate(t.ease(raw));
      if (raw >= 1) {
        t.resolve();
        return false;
      }
      return true;
    });
  }
}
