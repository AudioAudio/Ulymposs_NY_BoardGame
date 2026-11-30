// Cloudflare 배포용 정적 파일 모으기: client/ → .cf-assets/client, shared/ → .cf-assets/shared
// wrangler 가 dev/deploy 전에 자동으로 실행합니다 (wrangler.toml 의 [build]). 결과 폴더는 커밋하지 않습니다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, '.cf-assets');
fs.rmSync(OUT, { recursive: true, force: true });
for (const dir of ['client', 'shared']) fs.cpSync(path.join(ROOT, dir), path.join(OUT, dir), { recursive: true });
let n = 0;
const count = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) e.isDirectory() ? count(path.join(d, e.name)) : n++; };
count(OUT);
console.log(`[cf-assets] client/·shared/ → .cf-assets (${n}개 파일)`);
