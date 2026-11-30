// 플랫폼 공용 난수 — Web Crypto(globalThis.crypto) 만 사용
// Node 20+, Cloudflare Workers(Durable Objects), 브라우저(체험판) 어디서나 같은 코드로 동작합니다.
const buf = new Uint32Array(1);
const u32 = () => { globalThis.crypto.getRandomValues(buf); return buf[0]; };

// 0 이상 n 미만 정수 (편향 없는 rejection sampling)
export function randomInt(n) {
  if (!(n > 0)) throw new RangeError('randomInt: n must be > 0');
  const limit = 0x100000000 - (0x100000000 % n);
  for (;;) { const x = u32(); if (x < limit) return x % n; }
}

// 길이 bytes 의 16진수 문자열 (재접속 토큰 등)
export function randomHex(bytes) {
  const b = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

// 환경 변수 (Node 는 process.env, Workers 는 Durable Object 가 시작할 때 채워 줌)
export const ENV = globalThis.process?.env ?? {};
