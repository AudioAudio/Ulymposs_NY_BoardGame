/** 서버 권위 주사위. crypto 난수 + 편향 없는 rejection sampling. */
export function rollDie(sides = 6): number {
  const limit = 256 - (256 % sides);
  const buf = new Uint8Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    if (buf[0]! < limit) return (buf[0]! % sides) + 1;
  }
}
