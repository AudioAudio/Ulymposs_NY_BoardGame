# CLAUDE.md

SOOP 스트리머 술방용 온라인 3D 파티 보드게임 (주루마블). 작업 전에 **[docs/COLLABORATOR_GUIDE.md](docs/COLLABORATOR_GUIDE.md)** 를 반드시 읽으세요.

핵심 규칙
- `main` 에 직접 push 금지. `feat/…`, `fix/…`, `art/…`, `docs/…`, `chore/…` 브랜치 → `main` 대상 PR → 리뷰어 `AudioAudio`. 머지는 오디오가 합니다.
- 메인 클라이언트(+임시 서버): `apps/juru-marble` (Node 20+, 외부 패키지 없음). 테스트: `cd apps/juru-marble && npm test && npm run test:reconnect`.
- **최종 서버는 Cloudflare Workers + Durable Objects (확정).** `apps/juru-marble/server` 의 Node 서버는 DO 로 이식할 때까지 쓰는 임시 서버이니, Node 전용 기능을 새로 늘리지 마세요.
- 서버 권한 원칙: 주사위·이동·코인·순위는 서버가 결정.
- 비밀 정보·`node_modules`·`dist` 커밋 금지, 승인 없이 실제 배포 금지.
- 아트 에셋 스타일은 별도 아트 담당 영역. 개발 쪽은 적용·검수만.
- 사용자와는 한국어로 소통.
