# 멘헤라공 (menheragong) Candidate01 ArtTune v1 — 개발 검수

- 날짜: 2026-12-09 · 브랜치 `claude/project-thread-r3nmf3` (main d834367 기준) · **main 배포 보류 (기획 승인 대기)**
- 납품: `Menheragong_Candidate01.zip` + `DEVELOPER_AI_PROMPT_v1.md` (아트 AI). 원본 보관 `apps/juru-marble/art-src/characters/menheragong/Candidate01/`

## 적용 내용
| 항목 | 값 |
|---|---|
| 캐릭터 ID / 표시명 | `menheragong` / 멘헤라공 (신규 선택 캐릭터, 기존 캐릭터 교체 없음) |
| 런타임 메시 | `client/assets/characters/menheragong/menheragong.json` — juru-mesh-2, 1파트, 7,582 tris, 5,791 verts, 422,811 B |
| 텍스처 | `menheragong_basecolor.jpg` 1024², 332,592 B, SHA-256 `9f6c9357c2480470f948f109db10a54734eabfe3479eb137eba8b48c6f7bb797` (납품 JPG 와 동일) |
| 셰이더 | `SOFT_CLAY_V1_MENHERAGONG` (납품값 그대로) + `CHARACTER_SHADERS.menheragong`. 다른 프리셋·공통 조명·헤어마스크 변경 없음. `?shader=flat` 유지 |
| 초상화 | 원화 미납품 → 정면 미리보기 얼굴 크롭 256² (임시) |
| 등록 | `shared/defs.js` CHARACTERS, `client/js/characters.js` 대체 도형 항목 |

참고: 납품 문서에는 `Runtime/menheragong.json` 이 있다고 적혀 있으나 ZIP 에 Runtime 폴더가 없어, 문서에 적힌 변환 명령으로 GLB 에서 직접 만들었습니다. 수치(tris/verts)는 문서와 같고 크기만 530 B 차이 (직렬화).

## 결과 (SwiftShader, 실제 GPU 아님)
- 정면/좌우/후면·근접: 오른손 볼 접촉, 왼손 지팡이, 안경·눈, 베레모 눈꽃, 치마 공작깃털, 발판 장식·접지 모두 정상. 뒷머리–몸통 관통·발판 중복 없음. → `screenshots/01_turnaround.jpg`, `03_head.jpg`
- ArtTune v1 vs 포세르키돈 프리셋 vs flat: 차이는 작음 (ArtTune 이 살짝 밝고 채도 낮음). → `02_arttune_vs_poserkidon_vs_flat.jpg`
- 보드 카메라·4명 동시·8명 라인업(낮/밤): 실루엣 구분 잘 됨, 남색 치마가 로스터에서 유일한 색. → `04_board.jpg`, `05_lineup8.jpg`
- 지팡이는 보드 거리에서도 금색으로 읽힘. 안경 테는 보드 거리에서는 거의 안 보임 (근접에서는 보임).
- 머리 분홍: 베레모(진한 분홍)와 머리(연분홍)가 구분됨. 과하지 않음.

## 피부 HSV (낮, 근접 정면, 7×7 중앙값)
| 위치 | H | S | V | 목표 |
|---|---|---|---|---|
| 얼굴 (밝은 면) | 9–10° | 0.28 | 0.90–0.91 | H18–25°, S0.22–0.32, V≥0.95 |
| 얼굴 (턱 그림자, 분리) | 10° | 0.34 | 0.84 | — |
| 손 (볼 받친 손) | 11° | 0.30 | 0.96 | S≤0.35 |
| 손 (지팡이 손) | 6° | 0.30 | 0.97 | S≤0.35 |

→ 채도·손은 목표 안. **얼굴 H 가 목표보다 붉음(9–10° vs 18–25°), V 도 0.90 으로 목표 0.95 미만.** 규칙대로 전역 보정·JPG 변경은 하지 않고 보고만 함.
밤 (같은 위치): 얼굴 S0.21–0.22 V0.41–0.42, 손 S0.20–0.23 V0.43–0.44 (밤 환경색으로 보라 쪽 H).

## 실제 플레이 (npm run offline = wrangler 로컬, 창 2개 + 봇 2)
캐릭터 선택 창에서 멘헤라공 선택 → 방 만들기 → 참가 → 게임 시작, 오류·실패 요청 없음. 선택 가능 캐릭터 8명 (maxPlayers 5 그대로). → `06_select.jpg`, `07_lobby.jpg`, `08_game.jpg`

## 테스트
- `npm run check` 통과
- `npm run asset-report`: menheragong 7,582 tris, 드로우콜 1, 텍스처 1장, 파일 738KB. 6명 장면 합계 260,808 / 300,000
- 실제 GPU FPS 는 이 환경(SwiftShader)에서 측정 불가 → 실제 Chrome 확인 필요

## 남은 일
- 초상화 원화 (기획/아트) → 받으면 교체
- 얼굴 피부 색조(H)·밝기(V) 목표 미달 → 필요하면 아트 AI 텍스처 SkinTone 후속

## 2026-12-09 ArtTune v1 정식 ZIP (`Menheragong_Candidate01_ArtTune_v1.zip`) 비교
- ZIP 안의 `Runtime/menheragong.json` (423,341 B, SHA-256 `2d69dbd1…efc827`) 으로 교체. 꼭짓점·노멀·UV·인덱스 값은 배포본(62a1d37, 개발 쪽 변환)과 **완전히 같음** (최대 차이 0, 직렬화만 다름).
- 텍스처 JPG·셰이더 프리셋·GLB 원본·개발 프롬프트 모두 이전 납품과 동일 (해시 일치).
- 같은 카메라 낮/밤 정면·3/4·뒤 렌더 비교: 캐릭터 픽셀 차이 0 (차이는 흔들리는 배경 나무뿐). → `screenshots/09_deployed_vs_arttune_v1_zip.jpg`
- ZIP 의 CHANGELOG·QA_REPORT_v1·프리셋·SHA256SUMS 는 `art-src/characters/menheragong/Candidate01/ArtTune_v1/` 에 보관.
- 초상화: 기획이 준 원화 시트(`art-src/characters/menheragong/Menheragong_Concept.png`) 왼쪽 '컨셉 아트(정면 메인)' 얼굴 크롭 256² 로 교체. → `screenshots/10_portrait_select.jpg`
- 참고: 원화는 머리가 연한 라벤더·흰색인데 3D 텍스처는 분홍 쪽 (베레모도 원화가 더 연보라). 필요하면 헤어 텍스처 후속으로.
