# SOOP Developers 개발 참고 문서 (Claude 전달용)

> 출처: https://developers.sooplive.com (Docs 전체 19개 페이지 + Updates), 2026-11-30 기준 수집
> 이 문서는 SOOP(구 아프리카TV) 개발자 문서를 **하나로 합친 레퍼런스**입니다. 페이지 본문뿐 아니라 이미지 안의 정보(화면 크기 가이드, 디자인 가이드, 패키징 구조, 등록 폼 항목)도 텍스트로 옮겼습니다.
> 원문에 있는 오탈자·불일치는 고치지 않고, 각 위치에 **⚠️ 주의** 표시로 따로 적었습니다.

---

## 0. 한눈에 보기

SOOP 개발 도구는 세 가지입니다.

| 구분 | 무엇 | 실행 환경 | 주 용도 |
|---|---|---|---|
| **Open API** | REST API (`https://openapi.sooplive.com`) | 서버/클라이언트 어디서나 | 인증, 방송 송출 설정, 방송 리스트, VOD, 방송국 정보 |
| **Chat SDK** | 브라우저용 JS SDK | 웹 브라우저 (JavaScript만 지원, Android/iOS 미지원) | **본인 방송** 채팅 읽기/보내기/관리, 후원 이벤트 수신 |
| **Extensions** | SOOP 안에서 돌아가는 HTML/JS/CSS 웹앱 + Extension SDK | SOOP 플레이어/방송 도구 내부 (PC·모바일) | 팝업형 / 화면 송출형(오버레이) 확장 프로그램, 심사 후 마켓 출시 |

공통 흐름:
1. SOOP 계정으로 Developers 사이트 로그인 → 우측 상단 **‘내 계정’**에서 개발자 등록
2. API·Chat SDK → **애플리케이션 생성** (Client ID / Client Secret 발급, Scope 선택)
3. Extensions → **내 계정 > 내 Extensions > [확장 프로그램 추가]**

### 필수 스크립트 (2026-11-03 경로 변경 반영)

```html
<!-- Chat SDK -->
<script src="https://static.sooplive.com/build/chat-sdk/sooplive-chat-sdk.js"></script>

<!-- Extension SDK -->
<script src="https://static.sooplive.com/build/extension-helper/soop-extension-sdk.js"></script>
```

- 옛 경로 `/asset/app/chat-sdk/`, `/asset/app/extension-helper`도 같은 파일을 계속 제공하지만, **새로 작성하는 코드는 `/build/...` 경로를 쓸 것**.

---

## 1. 시작하기 — 개발자 등록 & 애플리케이션 생성

### 1.1 개발자 등록
- SOOP 계정이 없으면 회원 가입 → 로그인 → Developers 사이트 우측 상단 ‘내 계정’에서 개발자 등록.

### 1.2 애플리케이션 생성 (API, Chat SDK 사용 시 필수)
- 대시보드 > 내 프로그램 > 애플리케이션 > **[+] 애플리케이션 추가** → 생성 페이지.
- 입력 항목 (등록 화면 이미지 기준):
  - **애플리케이션 이름**: 최대 20자. 한글, 영문 대소문자, 숫자, 하이픈만 사용 가능(이미지 안내문 기준).
  - **Redirect URL**: `https://` 또는 `http://`로 시작하는 유효한 URL.
  - **애플리케이션 로고**: 1MB 이하, 권장 600×600, JPG/JPEG/PNG/SVG.
  - **API & SDK 사용 범위(Scope)**: [+ 추가하기]로 선택.
- 앱 이름과 로고는 **OAuth 동의 페이지에 노출**됨.
- 앱별 API 호출 통계 페이지 제공.

### 1.3 Scope 권한 체계
| 분류 | 의미 |
|---|---|
| **Public** | 선택 즉시 사용 가능, 별도 승인 없음 |
| **Consent** | 별도 심사 필요. 요청 양식에 이메일, 구현하려는 기능, 기대효과, 홈페이지, 연관 스트리머, 회사명, 개인정보처리방침, 첨부 파일 등을 입력 → 운영팀 검토 후 승인 |

- 앱 등록 시 선택한 Scope에 해당하는 API/SDK만 호출 가능.
- Client ID / Client Secret은 **Developers > 내 계정**에서 확인.

---

## 2. Open API

### 2.0 공통 규칙
- Base URL: `https://openapi.sooplive.com`
- 요청 헤더: `Content-Type: application/x-www-form-urlencoded`, `Accept: */*`
- 대부분의 응답: `result` (1 = 성공, 음수 = 에러), `msg` (결과 메시지)
  - 예외: `broad/review/list`는 대문자 `RESULT`, `MSG`, `DATA`.
- 토큰 만료: `expires_in` 28800초(8시간) 예시. 만료 시 refresh_token으로 재발급.

### 2.1 Scope 명세서

| Scope | API 이름 | 설명 |
|---|---|---|
| `aqua_component_get` | 전자비서 컴포넌트 | 전자비서 컴포넌트 URL 제공 |
| `broad_rtmp` | 방송 송출 기본 구성 | RTMP url + 스트림 키 제공 |
| `broad_info_update` | 방송 송출 정보 변경 | 제목, 카테고리, 속성, 해시태그, 종료 인사말 등 변경 |
| `broad_rtmp_reset` | 방송 송출 스트림키 변경 | RTMP url·스트림 키 변경 |
| `broad_review_list` | 다시보기 리스트 | 특정 유저의 전체 공개 다시보기 VOD 리스트 |
| `validate_live_status` | 방송 여부 체크 | 현재 생방송 상태·상세 정보 |
| `validate_vod_owner` | VOD 게시물 유효성 검증 | 게시물 유효 여부, 소유/권한 검증 |
| `user_stationinfo` | 방송국 정보 조회 | 방송국 이름·프로필·최근 방송일·애청자 수 등 |
| `broad_access_chatinfo` | 채팅 메시지 조회 및 보내기 | 채팅 관리, 메시지 조회/보내기, 후원 메시지 조회 (**Chat SDK에 필요**) |

### 2.2 인증 및 토큰 (OAuth)

흐름: **① 인증 요청 → ② 인증 코드(code) 발급 → ③ 토큰 발급 → ④ 인증 완료**

#### 2.2.1 인증 코드 발급 — GET (브라우저 리다이렉트 방식)
`GET /auth/code`
- 미리 등록한 Redirect URI 필요.
- 로그인 안 된 상태면 로그인 페이지로 이동 → 완료 후 `Redirect URI?code=...`로 코드 전달.

| 파라미터 | 타입 | 필수 | 설명 |
|---|---|---|---|
| client_id | string | ✅ | 클라이언트 아이디 |
| scope | string | - | 사용할 Open API 범위 (공백 구분) |

```bash
curl -X GET -G "https://openapi.sooplive.com/auth/code?client_id=ae1d3e4XXXXXXX&scope=broad_review_list broad_rtmp" \
  -H "Content-Type: application/x-www-form-urlencoded" -H "Accept: */*"
# → https://sooplive.com?code=34197c7e4XXXXXXXX
```

#### 2.2.2 인증 코드 발급 — POST (인증번호 방식)
`POST /auth/code`
- 로그인 대신 SOOP 모바일 앱 > 내 정보 > **인증 번호(6자리)** 사용.

| 파라미터 | 타입 | 필수 | 설명 |
|---|---|---|---|
| client_id | string | ✅ | 클라이언트 아이디 |
| auth_type | string | - | `"api"` 고정 |
| certification_number | integer | - | 모바일 앱의 6자리 인증 번호 |
| scope | string | - | 사용할 Open API 범위 |

```bash
curl -X POST "https://openapi.sooplive.com/auth/code" \
  -H "Content-Type: application/x-www-form-urlencoded" -H "Accept: */*" \
  -d 'client_id=ae1d3e4XXXXXXX&auth_type=api&certification_number=111111&scope=broad_review_list broad_rtmp'
```
응답: `{ "code": "34197c7e4XXXXXXXX" }`

#### 2.2.3 토큰 발급 / 재발급
`POST /auth/token`
- **code는 1회용**, 재사용 불가.

| 파라미터 | 타입 | 필수 | 설명 |
|---|---|---|---|
| grant_type | string | ✅ | 발급: `authorization_code` / 재발급: `refresh_token` |
| client_id | string | ✅ | 클라이언트 아이디 |
| client_secret | string | ✅ | 클라이언트 비밀 키 |
| redirect_uri | string | - | 콜백 주소 (URL 인코딩 값) |
| code | string | 발급 시 ✅ | auth/code의 인증 코드 |
| refresh_token | string | 재발급 시 ✅ | 이전 발급 시 받은 refresh_token |

```bash
curl -X POST "https://openapi.sooplive.com/auth/token" \
  -H "Content-Type: application/x-www-form-urlencoded" -H "Accept: */*" \
  -d 'grant_type=authorization_code&client_id=ae1d3e4XXXXXXX&client_secret=dafgc12fvXXXXXXX&code=cfacf4bXXXXXXX'
```
응답:
| 필드 | 타입 | 설명 |
|---|---|---|
| access_token | string | 토큰 |
| expires_in | integer | 만료 시간(초) |
| token_type | string | `"Bearer"` 고정 |
| scope | string | 사용 가능 범위 |
| refresh_token | string | 재발급용 토큰 |

```json
{ "access_token": "a3b2d88XXXXXXXX", "expires_in": 28800, "token_type": "Bearer", "scope": null, "refresh_token": "a924bfXXXXXXXX" }
```

> 🔐 client_secret은 서버 측에서만 사용하고 웹 클라이언트 코드에 넣지 말 것.

### 2.3 방송 송출

#### 방송 송출 기본 구성 — `POST /broad/rtmp` (Consent, `broad_rtmp`)
외부장치(사용자 지정 RTMP) 송출용 RTMP url과 스트림 키 제공.

| 파라미터 | 타입 | 필수 | 설명 |
|---|---|---|---|
| platform_type | string | ✅ | 제휴 업체명 |
| auth_type | string | - | `"api"` 고정 |
| access_token | ⚠️ 문서엔 integer | - | 토큰값 (실제로는 문자열) |

응답 `data`: `rtmp`, `key`, 그리고 등록 정보(`title`, `category`, `language`, `allowed_view_cnt`, `is_password`, `broad_hidden`(0 노출/1 숨김), `broad_grade`(19 연령제한/0 일반), `hashtags`, `broad_ending_msg`, `is_wait`, `waiting_time`, `water_mark`(1~6 위치), `broad_tune_out`(0 탐방허용/1 탐방사절), `paid_promotion`(0/1))
```json
{ "result": 1, "msg": "Success",
  "data": { "rtmp": "rtmp://stream.sooplive.com/app/", "key": "afid-1234567",
    "data": { "title": "nickname`s SOOP stream", "category": "00000000", "language": "ko_KR",
      "allowed_view_cnt": 100000, "is_password": 0, "broad_hidden": 0, "broad_grade": 0,
      "hashtags": "", "broad_ending_msg": "", "is_wait": 0, "waiting_time": 10,
      "water_mark": 1, "broad_tune_out": 1, "paid_promotion": 0 } } }
```

#### 방송 송출 정보 변경 — `POST /broad/info/update` (Consent, `broad_info_update`)

| 파라미터 | 타입 | 필수 | 설명 / 제약 |
|---|---|---|---|
| access_token | string | ✅ | 토큰 |
| title | string | - | 최대 75자 |
| category | integer | - | 카테고리 번호 (카테고리 리스트 API 참고) |
| allowed_view_cnt | integer | - | 최대 시청자 수, 기본 최대 100,000 |
| broad_pwd_chk | integer | - | 비밀번호 방송 0 해제 / 1 설정 |
| broad_pwd | string | - | 영문+숫자 조합, 6자 이상 |
| broad_tune_out | integer | - | 0 탐방허용 / 1 탐방사절 (무단 재송출 거절 UI) |
| paid_promotion | integer | - | 유료광고 포함 표시 0/1 |
| broad_grade | integer | - | 19 연령제한 / 0 일반 |
| hashtags | string | - | 최대 5개, 특수문자 불가, 띄어쓰기·`,`로 구분 |
| broad_ending_msg | string | - | 종료 자동 인사말, 최대 40자 |
| is_wait | string | - | 방송 대기(비정상 종료 시 대기 전환) 0/1 |
| waiting_time | integer | - | 1~10분, 1분 단위 |
| water_mark | string | - | 19/잠금 표시 위치 1좌상 2중상 3우상 4좌하 5중하 6우하 |

(예시 cURL에 `language`, `broad_hidden`도 등장하나 파라미터 표에는 없음)

응답: `{ "result": 1, "msg": "Broadcast information change processed successfully." }`

#### 스트림 키 변경 — `POST /broad/rtmp/reset` (Consent, `broad_rtmp_reset`)
- 방송 중 변경 시 **진행 중 방송 종료** + 새 키 발급.
- 방송 대기 상태에서 변경 시 키는 즉시 발급되지만 대기 시간이 끝난 뒤 방송 가능.
- 스트림 키는 비밀번호와 같으므로 노출 주의.
- 파라미터: `access_token` (필수)
- 응답: `{ "result": 1, "msg": "Success", "stream_key": "afid-1234567" }`

#### 카테고리 리스트 — `GET /broad/category/list` (Public)

| 파라미터 | 필수 | 설명 |
|---|---|---|
| client_id | ✅ | ⚠️ 문서 표에는 `access_token`으로 적혀 있지만 설명과 cURL 예시는 client_id |
| locale | - | `ko_KR`(기본), `en_US`, `zh_CN`, `zh_TW`, `ja_JP`, `th_TH`, `vi_VN` |

```bash
curl -X GET -G "https://openapi.sooplive.com/broad/category/list?client_id=ae1d3e4XXXXXXX&locale=ko_KR"
```
응답: `broad_category[]` → `cate_name`, `cate_no`, `child[]`(하위 카테고리)
```json
{ "broad_category": [
  { "cate_name": "토크/캠방", "cate_no": "00130000", "child": [] },
  { "cate_name": "먹방/쿡방", "cate_no": "00330000", "child": [] },
  { "cate_name": "게임", "cate_no": "00040000", "child": [
      { "cate_name": "LOL", "cate_no": "00040019" },
      { "cate_name": "TFT", "cate_no": "00040075" },
      { "cate_name": "레전드 오브 룬테라", "cate_no": "00040103" },
      { "cate_name": "배틀그라운드", "cate_no": "00040066" } ] } ] }
```

### 2.4 방송 시청

#### 방송 리스트 — `GET /broad/list` (Public)
- 현재 방송 중 리스트, 페이지당 최대 60개.
- 시청 페이지: `http://play.sooplive.com/{user_id}/{broad_no}`
- **임베디드 플레이어**: `http://play.sooplive.com/{user_id}/{broad_no}/embed` (앱 안에 SOOP 플레이어 삽입)

| 파라미터 | 필수 | 설명 |
|---|---|---|
| client_id | ✅ | 클라이언트 아이디 |
| select_key | - | `cate`(기본) / `lang` |
| select_value | - | 카테고리 번호. 비우면 전체. 대카테고리 입력 시 하위 포함 |
| order_type | - | `view_cnt`(시청자순, 기본) / `broad_start`(최신순) |
| page_no | - | 페이지 번호 |
| callback | - | JSONP 콜백 |

응답: `total_cnt`, `page_no`, `page_block`, `time`(유닉스 타임), `broad[]`:
`broad_title`, `visit_broad_type`(탐방사절 0/1), `is_password`, `broad_cate_no`, `broad_no`, `user_id`, `user_nick`, `profile_img`, `broad_thumb`(480×270 JPG), `broad_start`, `broad_grade`, `broad_bps`(kbps, 최대 8000), `broad_resolution`, `total_view_cnt`, `paid_promotion`
```json
{ "total_cnt": 6, "page_no": 1, "page_block": 60, "time": 1586326329,
  "broad": [ { "broad_title": "[생]꿀잼님의 SOOP 방송", "visit_broad_type": "1", "is_password": "1",
    "broad_cate_no": "00130000", "broad_no": "2232", "user_id": "soop1234", "user_nick": "꿀잼",
    "profile_img": "//profile.img.sooplive.com/LOGO/af/soop1234/soop1234.jpg?dummy=123456789",
    "broad_thumb": "//liveimg.sooplive.com/m/2232", "broad_start": "2020-01-15 15:26:31",
    "broad_grade": "0", "broad_bps": "2000", "broad_resolution": "1280x720",
    "paid_promotion": 0, "total_view_cnt": "2232" } ] }
```
> 숫자 값이 대부분 **문자열**로 옴. URL은 `//`로 시작(프로토콜 생략)하므로 `https:`를 붙여 사용.

#### 방송 필터링 (Public) — `/filter/{type}`, type = `streamer` | `category` | `keyword`
공통 body: `client_id`, `client_secret` (필수)

| 메서드 | 용도 | 추가 파라미터 | 응답 |
|---|---|---|---|
| POST | 등록/수정 | `black_id`(streamer), `cate_no`(category), `keyword`(최대 20자, 이모지 불가), `reason` | `{result:1, msg:"Register Complete"}` |
| DELETE | 삭제 (SOOP 자체 필터는 삭제 불가) | 위와 동일(사유 제외) | `{result:1, msg:"Deletion complete"}` |
| GET | 목록 | - | `filter_list[]`: `black_id`/`cate_name`/`cate_no`/`keyword`, `reason`, `type`(1 본인 등록, 2 SOOP 등록) |

#### 방송 여부 — `POST /validate/live/status` (Consent, `validate_live_status`)
- 파라미터: `access_token` (필수)
- 응답 `data`: `user_id`, `status`(`streaming` / `streamend`), 방송 중일 때 `broad_no`, `broad_title`, `broad_start`(KST, 자정 넘기면 자정으로 초기화), `current_view_cnt`, `broad_cate_no`, `broad_thumb`, `link`
```json
{ "result": 1, "msg": "성공", "data": { "broad_no": 1111111111, "user_id": "xxxxxxxx",
  "broad_title": "xxxx", "broad_start": "2025-03-07 16:12:04", "current_view_cnt": 0,
  "broad_cate_no": 40075, "broad_thumb": "//liveimg.sooplive.com/m/11111111",
  "link": "//play.sooplive.com/zzzzzzzz/11111111", "status": "streaming" } }
// 방송 중이 아닐 때
{ "result": 1, "msg": "성공", "data": { "user_id": "xxxxxxxx", "status": "streamend" } }
```

### 2.5 전자비서 — `POST /aqua/component/get` (Consent, `aqua_component_get`)
- 전자비서 컴포넌트(오버레이) URL 제공. 스타일/설정 변경은 `https://dashboard.sooplive.com/overlay`에서.

| 파라미터 | 설명 |
|---|---|
| access_token (필수) | 토큰 |
| platform_type | `pc` / `mobile` |
| component_type | `chat`(채팅) / `notice`(알림) / `goal`(목표그래프) |

응답: `{ "result": 1, "msg": "성공", "data": { "component_url": "https://aqua.sooplive.com/component.php?szKey=..." } }`

### 2.6 VOD

#### 게시판 VOD 영상 첨부 (oEmbed) — `GET|POST /oembed/oembedinfo` (Public)
| 파라미터 | 필수 | 설명 |
|---|---|---|
| vod_url | ✅ | 예) `https://vod.sooplive.com/player/71303073`, 구 `https://v.afreecatv.com/...`도 가능 |
| width / height | - | 기본 640×480 |

응답: `version`, `type`("video"), `provider_name`("SOOP"), `provider_url`, `width`, `height`, `title`, `author_name`, `author_url`(하드코딩 금지), `html`(iframe 태그)

#### VOD 유효성 검증 — `POST /validate/vod/owner` (Consent, `validate_vod_owner`)
- 파라미터: `access_token`, `idx`(VOD 고유 식별자) 모두 필수
- 응답 `data`: `status`(`exist`/`notexist`), `is_owner`(Y/N), `user_id`, `title`, `duration`(초), `titleImage`, `read_cnt`, `like_cnt`, `comment_cnt`

#### 다시보기 리스트 — `POST /broad/review/list` (Consent, `broad_review_list`)
- 파라미터: `access_token`, `idx`(조회할 방송 번호) 필수
- 응답 (대문자 키): `RESULT`, `MSG`, `DATA[]` → `title_no`, `grade`, `thumb_list`, `paid_promotion`, `hashtags`, `title_name`, `user_id`, `user_nick`, `broad_no`, `broad_bps`, `broad_resolution`, `reg_date`, `duration`

### 2.7 멤버십 — 방송국 정보 조회 `POST /user/stationinfo` (Consent, `user_stationinfo`)
- 파라미터: `access_token` 필수
- 응답 `data`: `user_nick`, `profile_image`, `lately_broad_date`, `favorite_cnt`(애청자 수)
- ⚠️ 2026-10-20부로 API 응답에서 `station_name`(방송국 이름) 파라미터 **제거됨**. 사용하지 말 것.

---

## 3. Chat SDK

### 3.1 개요
- 브라우저에서 방송 채팅창을 다루는 JS SDK. 외부장치(OBS 등)로 방송할 때 송출 프로그램에서 채팅 관리에 활용.
- 지원: **JavaScript(O) / Android(X) / iOS(X)**
- **현재 SDK로 만든 프로그램은 본인 방송에만 접속 가능** (다른 방송 접속은 향후 지원 예정).
- 필요 Scope: `broad_access_chatinfo` (Consent → 심사 필요)

### 3.2 기본 사용 예시
```html
<script src="https://static.sooplive.com/build/chat-sdk/sooplive-chat-sdk.js"></script>
<script>
  // 2026-10-01부터 Client Secret은 선택. 웹에서는 Client ID만 넣는 것을 권장.
  const chat = new window.SOOP.ChatSDK(CLIENT_ID /*, CLIENT_SECRET */);
  chat.init();
  chat.setAuth(access_token);
  chat.connect()
    .then((res) => console.log(res))
    .catch((err) => console.log(err));
</script>
```
> ⚠️ OAuth 페이지 예시는 `new ChatSDK(CLIENT_ID)`로, 개요 예시는 `new window.SOOP.ChatSDK(...)`로 표기됨. 스크립트 태그로 불러올 땐 `window.SOOP.ChatSDK`를 쓰는 것이 안전.

### 3.3 OAuth (SDK 내장 인증 도우미)

| 함수 | 설명 |
|---|---|
| `new ChatSDK(CLIENT_ID, CLIENT_SECRET?)` | 인스턴스 생성. Secret은 선택 |
| `openAuth()` | 로그인·동의 진행 → 앱에 등록된 redirectUrl에 `?code=` 로 인증 코드 전달 (1회용) |
| `getAuth(authCode)` | code로 `{access_token, refresh_token}` 발급. **생성 시 Client Secret을 넘기지 않았으면 호출 불가** |
| `refreshAuth(refreshToken)` | 토큰 재발급 (문서 설명이 getAuth 복사본으로 되어 있으나 함수명상 refresh_token을 받음). Secret 없으면 호출 불가 |
| `setAuth(accessToken)` | 토큰 설정. **`connect()` 전에 호출** |

> 💡 Secret 없이 인스턴스를 만들면 `getAuth/refreshAuth`를 쓸 수 없으므로, 토큰 교환은 **서버에서 `POST /auth/token`**으로 처리하고 웹엔 access_token만 넘기는 구성이 권장 흐름과 맞음.

```js
// main.html
if (accessToken) { chatSdk.setAuth(accessToken); chatSdk.connect(); }
else { chatSdk.openAuth(); }

// redirect.html
if (code) { // URL의 code 파라미터
  const tokens = await chatSdk.getAuth(code);
  chatSdk.setAuth(tokens.access_token);
  chatSdk.connect();
}
```

### 3.4 채팅 연결
| 함수 | 설명 |
|---|---|
| `connect()` | 채팅 서버 접속 (Promise). 현재 본인 방송만 |
| `disconnect()` | 접속 해제 |
| `getRoomInfo()` | `{ chatNumber: Number, bjId: String }` (await) |
| `handleChatClosed(cb)` | 연결 종료 시 호출 |
| `handleError((code, message) => {})` | 요청 실패 사유 수신 |

### 3.5 채팅 관리 (스트리머 권한)
| 함수 | 결과 action | 설명 |
|---|---|---|
| `freezeChat()` | - | 채팅 얼리기(스트리머·매니저만 채팅 가능). `Promise<{isSuccess, failMessage}>` |
| `unfreezeChat()` | - | 얼리기 해제. 반환 동일 |
| `banUser(userId, chatMessage)` | `BANNED` | 강제 퇴장 (차단 사유 채팅 메시지 함께 전달) |
| `unbanUser(userId)` | `BAN_REVOKED` | 차단 해제 |
| `requestBannedUserList()` | `BANNED_USER_LIST` | 차단 목록 요청 (결과는 이벤트로 수신) |
| `setSlowMode(duration)` | `SLOW_MODE` | 저속 모드. 허용값 5, 10, 20, 30, 60초 (그 외 → 30) |
| `unsetSlowMode()` | `SLOW_MODE` | 저속 모드 해제 |

### 3.6 메시지 전송
| 함수 | action | 설명 |
|---|---|---|
| `sendMessage(message)` | `MESSAGE` | 일반 채팅 |
| `sendManagerMessage(message)` | `MANAGER_MESSAGE` | 매니저 채팅 |

### 3.7 메시지 수신
```js
chatSdk.handleMessageReceived((action, message) => {
  switch (action) {
    case 'MESSAGE': console.log(message.message); break;
    case 'BALLOON_GIFTED': console.log(message.count); break;
  }
});
```
- `ADMIN_NOTICE`만 `message`가 **문자열**, 나머지는 객체.

#### userStatus 공통 필드 (Boolean)
`isBJ`(스트리머), `isManager`, `isGuest`(비로그인), `isTopFan`(열혈팬), `isFan`, `isFollower`(구독자), `isSupporter`, `hasAppliedQuickview`, `isTranslatable`(번역 가능)

대부분 이벤트의 사용자 정보에 `userId`, `userNickname`, `userStatus`, `subscriptionMonth`(구독 개월)가 붙습니다. 아래 표에서는 이 공통 필드를 "기본"으로 줄였습니다.

#### 채팅 이벤트

| action | 의미 | message 주요 필드 |
|---|---|---|
| `LOGIN` | 채팅 서버 로그인 완료 | - |
| `JOIN` | 본인 입장 | userId, userNickname, userStatus |
| `QUIT` | 본인 **강제** 퇴장 (자발적 퇴장은 패킷 없음) | message, totalBanCount |
| `IN` | 참여자 입장 | userList[]: 기본 |
| `OUT` | 참여자 퇴장 | userList[]: 기본 + isKick |
| `USERSTATUS_CHANGED` | 참여자 상태 변경 | 기본 |
| `MESSAGE` | 채팅 | 기본 + message, color, subscriptionMonths(연속), accSubscriptionMonths(누적), imageUrl(OGQ 이모티콘일 때), accSubscriptionMonthss(⚠️ OGQ 메시지의 누적 구독, 실제 필드명에 s가 2개) |
| `WHISPER` | 귓속말 | 기본 + message, receivesFromAdmin, language, whisperType('SEND'/'RECEIVE') |
| `MANAGER_MESSAGE` | 매니저 채팅 | 기본 + message, isAdmin, subscriptionMonths |
| `CHAT_MUTED` | 채팅 금지 | 기본 + count, muteSeconds, message |
| `BANNED` | 강제 퇴장 | userId, userNickname |
| `BAN_REVOKED` | 강제 퇴장 취소 | userId, userNickname |
| `BANNED_USER_LIST` | 강제 퇴장 목록 | userList[]: userId, userNickname, bannedAt, bannedBy{userId, userNickname, userStatus, subscriptionMonth} |
| `MANAGER_APPOINTMENT` | 매니저 임명/취소 | 기본 + isAssigned |
| `CHAT_FREEZE` | 얼리기 | shouldFreeze, targets[](BJ, FAN, SUPPORTER, TOPFAN, FOLLOWER, MANAGER), limitByBalloons, limitBySubscriptionMonths |
| `NICKNAME_CHANGED` | 닉네임 변경 | 기본 + oldUserNickname, isSubscriptionNickname |
| `BANNED_WORDS` | 금칙어 | bannedWords(String) |
| `ADMIN_NOTICE` | 서버 공지 | (message 자체가 문자열) |
| `GOODS_PURCHASED` | 상품 구매 | userId, userNickname, bjId, bjNickname, type('FINISHED'/'ONSALE'), name, purchasedNumber, relaysBroad |
| `MOBILE_BROAD_STATUS` | 모바일 방송 상태 | isOnAir |
| `MANAGER_LIST_CHANGED` | 매니저 목록 변경 | cleanAti[], admin[], manager[] |
| `VR` | VR 함께보기 | state('ACTIVE'/'STOPPED'), bjId, videoId, rtmpUrl, hlsUrl, type('VOD'/'LIVE') |
| `BAN_MESSAGE_STATE` | 강제퇴장 메시지 표시 | chatNumber, shouldDisplay |
| `TRANSLATION_STATE` | 번역 기능 상태 | isAvailable |
| `TRANSLATION` | 채팅 번역 | chatId, mode('FROM_TYPING'/'NORMAL'), message, sourceLanguage, targetLanguage |
| `LIVE_CAPTION` | 라이브 자막 | method('send'/'remove'), broadNumber, chatNumber, bjId, message |
| `ADMINSTATUS_CHANGED` | 운영자 권한 변경 | userStatus |
| `POLL` | 투표 상태 | bjId, pollNo, showsPoll, state('STARTED'/'STOPED'/'FINISHED'/'ANNOUNCED') |
| `BJ_NOTICE` | 스트리머 채팅 공지 | message, showsNotice |
| `ITEM_DROPS` | 아이템 드롭스 | bjId, itemName |
| `BREAK_TIME` | 쉬는 시간 | state('STARTED'/'STOPED'), viewCount |
| `SLOW_MODE` | 저속모드 | duration |

> 'STOPED'는 원문 철자 그대로(오타 아님 처리).

#### 후원 이벤트

| action | 의미 | message 주요 필드 |
|---|---|---|
| `BALLOON_GIFTED` | 별풍선 | bjId, userId, userNickname, count, fanNumber(기존 팬 0), imageUrl, becomesTopFan, relaysBroad(중계방), fromVod |
| `STICKER_GIFTED` | 스티커 | bjId, bjNickname, userId, userNickname, count, imageUrl, supporterNumber, relaysBroad |
| `QUICKVIEW_GIFTED` | 퀵뷰 선물 | userId, userNickname, receiverId, receiverNickname, imageUrl, type: GIFT_30/90/365, GIFT_PLUS_7/30/90/365 |
| `SUBSCRIBED` | 구독 | bjId, userId, userNickname, imageUrl, fromVod, type: NORMAL, MEMBERSHIP_1/3/6/12, GIFT_30/90/180, tier(1/2) |
| `SUBSCRIPTION_RENEWED` | 연속 구독 | bjId, userId, userNickname, subscriptionMonths, accSubscriptionMonths, tier |
| `ADBALLOON_GIFTED` | 애드벌룬 | bjId, userId, userNickname, count, imageUrl, fanNumber, becomesTopFan, title(제휴사), relaysBroad, fromVod, fromStation |
| `VIDEOBALLOON_GIFTED` | 영상풍선 | bjId, userId, userNickname, count, imageUrl, fanNumber, becomesTopFan, relaysBroad |
| `SUBSCRIPTION_GIFTED` | 구독권 선물 | userId, userNickname, receiverId, receiverNickname, bjId, bjNickname, type: GIFT_30/90/180 |
| `OGQ_EMOTICON_GIFTED` | OGQ 이모티콘 선물 | userId, userNickname, receiverId, receiverNickname, imageUrl, itemName |
| `GEM_GIFTED` | 라이브 젬 경품 당첨 | userId, userNickname, itemName |
| `BATTLE_MISSION_GIFTED` | 대결미션 후원 | userId, userNickname, count, imageUrl, fanNumber, relaysBroad |
| `BATTLE_MISSION_FINISHED` | 대결미션 종료 | isDraw, winnerName |
| `BATTLE_MISSION_SETTLED` | 대결미션 정산 | count, imageUrl |
| `CHALLENGE_MISSION_GIFTED` | 도전미션 후원 | userId, userNickname, count, imageUrl, relaysBroad |
| `CHALLENGE_MISSION_FINISHED` | 도전미션 종료 | missionStatus('SUCCESS'/'FAIL'), title |
| `CHALLENGE_MISSION_SETTLED` | 도전미션 정산 | count, imageUrl |
| `CHALLENGE_MISSION_SPONSORS` | 도전미션 후원자 목록 | fanNumber, userList[]: userId, userNickname, count, isFan, isTopFan |
| `TICKET_GIFTED` | 티켓 선물 | userId/userNickname(받는 사람), senderId, senderNickname, data(파싱된 객체), originData(원본 JSON 문자열) |

---

## 4. Extensions (확장 프로그램)

### 4.1 개념
- SOOP 안에서 동작하는 독립 웹앱. 개인 개발자 제작 가능, **심사 후 확장 프로그램 마켓에 출시**.
- 두 가지 형태:
  1. **팝업형**: 방송 화면과 분리된 팝업 UI. 스트리머↔유저 **인터랙션 가능**.
     - 스트리머 사용처: 프릭샷, 외부장치 방송설정, 모바일 방송하기
     - 유저 사용처: PC 라이브 플레이어, 모바일 라이브 플레이어
  2. **화면 송출형**: 방송 송출 화면에 **오버레이**로 표시. 인터랙션 **불가**.
- 사용자 유형:

| 유형 | 설명 | 상호작용 |
|---|---|---|
| 스트리머 | 방송하는 스트리머만 실행 | 불가 |
| 유저 | 방송 참여 유저만 실행 | 불가 |
| 스트리머/유저 | 둘 다 실행 | 가능 |

- 사용 흐름(스트리머): 마켓에서 추가 → 내 확장 프로그램 관리에서 활성화 → 프릭샷/외부장치/모바일 방송 시작 → [확장 프로그램] 버튼 또는 소스 추가
  - 팝업형: 스트리머는 [프로그램 실행] → 실행 팝업 / 유저는 PC 플레이어 우측 버튼, 모바일 채팅창 우측 버튼
  - 화면 송출형: 스트리머는 관리 팝업에서 [프로그램 실행] → 설정 팝업에서 링크 복사 → 송출 프로그램 웹 URL(브라우저 소스)에 붙여넣기 / 유저는 플레이어 화면에 바로 노출(버튼 없음)
  - 모바일: 스트리머는 생방송 방송하기 우측 소스 추가에서 추가 / 유저는 채팅창 우측 확장 프로그램 버튼(팝업형) 또는 화면에 바로 노출(송출형)

### 4.2 기본 골격
```html
<!-- user_screen.html / streamer_screen.html / mo_user_screen.html 등 -->
<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <title>SOOP Extensions</title>
  <script defer src="https://static.sooplive.com/build/extension-helper/soop-extension-sdk.js"></script>
  <script defer src="main.js"></script>
</head>
<body></body>
</html>
```
```js
// main.js
const SDK = window.AFREECA.ext;   // 전역 이름은 아직 AFREECA
const extensionSDK = SDK();

function init() { /* ... */ }
extensionSDK.handleInitialization((authInfo, broadInfo, playerInfo) => { init(); });
```

### 4.3 등록 & 파일 설정
- 내 계정 > 내 Extensions > [확장 프로그램 추가] → 이름, 버전 입력.
- **아이콘**: 최소 100×100, 정비율, 10MB 미만, JPG/PNG
- **대표 이미지**: 1~5장, 최소 1024×576, 16:9 권장, 10MB 미만, JPG/PNG

#### 화면 파일 이름 (모두 **최상위 폴더**에 위치, 하위 폴더 X)

| 구분 | PC | Mobile |
|---|---|---|
| 기본 URL (로컬 테스트) | `http://localhost:8080/` | - |
| 스트리머 실행(설정) 화면 | `streamer_screen.html` | `mo_streamer_screen.html` |
| 유저 실행 화면 | `user_screen.html` | `mo_user_screen` (원문 표기, 실제로는 `.html`) |
| 송출 화면 | `broadcast_screen.html` | `mo_broadcast_screen.html` |

- 경로 이름: 숫자/영어만, 확장자 `.html` 포함 최대 60자.
- 스트리머 실행 화면 = 팝업형 스트리머 화면 / 스트리머 설정 화면 = 화면 송출형의 설정 화면.
- 테스트 모드는 `기본 URL + 화면 파일명`으로 로드 (예: `https://localhost:8080/streamer_screen.html`).

#### 화면 기본 크기

| 구분 | PC | Mobile |
|---|---|---|
| 스트리머 실행 화면 | 500 × 640 px | 320 × 세로 자유 |
| 송출 화면 | 500 × 640 px | 248 × 185 px |
| 유저 실행 화면 | 1651 × 734 px (1920×1080 기준) | 디바이스 가로 폭에 맞춤 |

**[이미지 정보] PC 플레이어 내 유저 실행 화면 가이드**: 플레이어 화면에서 **위 12%, 아래 20%, 좌우 각 7%를 제외한 안쪽 영역**이 확장 프로그램 레이어 가능 영역. (아래 20%는 플레이어 컨트롤 바 영역)

**[이미지 정보] 모바일 플레이어 내 유저 실행 화면**: 세로모드에서는 영상 아래 채팅 영역 자리에, 가로모드에서는 우측 채팅 패널 자리에 탭(채팅/확장 아이콘) + 확장 프로그램 영역이 표시됨.

### 4.4 테스트
- **테스트 모드로 전환한 뒤 방송을 시작**할 것 (방송 중 전환하면 확장이 안 보일 수 있음).

#### 로컬 테스트
- PC 송출 영역: 프릭샷 실행 → ‘확장 프로그램’ 버튼 → ‘내 확장 관리 팝업 (로컬 테스트 모드)’ / 외부장치 방송 설정 → OBS·XSplit 연결 → 외부장치 방송 내 플레이어 재생 → 플레이어 내 ‘확장 프로그램’ 버튼
- 모바일 송출: SOOP 앱 → 모바일 방송하기 → 소스 리스트에 ‘확장 프로그램 (로컬 테스트 모드)’
- 참여 영역: 내 LIVE 방송 진입 → 플레이어 내 확장 아이콘 → 유저 실행 팝업 (PC/모바일 앱)
- **모바일은 HTTPS 인증서 문제로 로컬 테스트가 어려움** → 인증서 있는 개인 서버나 호스팅 테스트 권장.

#### 모바일 로컬 테스트 환경 설정
1. Developers에서 확장 프로그램 ‘2 파일 설정’ 단계 → 기본 URL을 임시 도메인으로 입력 → 저장 및 테스트 전환
2. 로컬 웹서버를 HTTPS로 실행
   - mkcert로 인증서 발급
     - Windows: `.\mkcert-v1.4.4-windows-amd64.exe hoho.com` (PowerShell 관리자)
     - macOS: `brew install mkcert` → `mkcert hoho.com` → `hoho.com.pem`, `hoho.com-key.pem`
   - Nginx: `ssl_certificate ...hoho.com.pem; ssl_certificate_key ...hoho.com-key.pem;`
   - webpack-dev-server:
     ```js
     devServer: { port: 3000, allowedHosts: 'all',
       https: { key: fs.readFileSync(".../hoho.com-key.pem"), cert: fs.readFileSync(".../hoho.com.pem") } }
     ```
   - hosts 파일에 `127.0.0.1 hoho.com` 추가 (Windows `C:\Windows\System32\Drivers\etc\hosts`, macOS `/etc/hosts`)
3. Fiddler 설치·설정 → 스마트폰 Wi-Fi 프록시 설정 → 폰 브라우저로 접속 확인
4. 데스크톱에서 송출 중인 본인 방송에 SOOP 앱으로 접속

#### 호스팅 테스트
- 함께 테스트할 계정 추가 가능.
- **확장 프로그램 디렉터리를 ZIP으로 압축해 업로드.**
- **[이미지 정보] 패키징 구조 예시**:
  ```
  extension_ex/
  ├── css/
  ├── js/
  ├── streamer_screen.html
  ├── mo_streamer_screen.html
  ├── mo_user_screen.html
  └── user_screen.html
  ```
  HTML 파일은 반드시 최상위. 테스트 진입 경로는 로컬 테스트와 같고 팝업 이름만 ‘호스팅 테스트 모드’.

### 4.5 검수 → 출시 → 업데이트
1. 검수: 서비스 콘텐츠 검수, 이용약관 확인, 운영정책 위반 여부 확인 → 심사 요청
2. 결과는 입력한 이메일 + 검수/현황 페이지에 표시
3. 출시: 확장 상세 > 검수/현황 탭 > **‘출시하기’**
4. 업데이트: 내정보 > 내 Extensions > ‘새 버전 만들기’ → 버전 입력 → 정보 입력·제작 → 심사 → 출시
   - 새 버전 출시 시 더 낮은 버전은 마켓에서 만료 (이미 받은 유저는 계속 사용 가능, 막으려면 해당 버전 삭제)

### 4.6 Extension SDK API

**한 번에 송수신할 수 있는 데이터 최대 2,048 byte.**

#### 화면별 허용 범위 (● 허용 / ◐ 일부 / ○ 미허용)

| API | 팝업형 | 화면 송출형 | 유저 실행 화면 | 스트리머 실행 화면 |
|---|---|---|---|---|
| handleInitialization | ● | ◐ (playerInfo 없음) | ◐ (playerInfo 없음) | ◐ (playerInfo 없음) |
| handleAuthorized | ● | ● | ○ | ● |
| handleBroadInfoChanged | ● | ● | ● | ● |
| handlePlayerPropertyChanged | ● | ○ | ○ | ○ |
| handleCursorMoved | ● | ○ | ○ | ○ |
| handleVisibilityChanged | ● | ○ | ○ | ○ |
| handleHovered | ● | ○ | ○ | ○ |
| handleError | ● | ● | ● | ● |
| broadcast.listen / send / whisper | ● | ● | ● | ● |
| chat.listen / send | ● | ● | ● | ● |

#### 공통 핸들러
- **`handleInitialization((authInfo, broadInfo, playerInfo) => {})`**
  - authInfo: `accessToken`, `userAgreeToken`, `obscureUserId`(String|Null, 보안처리된 유저 식별자 → null이면 비로그인), `isBJ`
  - broadInfo: `broadNo`, `title`, `thumbnail`, `startTime`(YYYY-MM-DD HH:mm:ss), `allowsAdult`, `resolution{width,height}`, `canResend`(탐방 가능), `hasPromotion`, `hasPassword`, `bjId`, `bjNickname`, `bjThumbnail`, `categoryNo`, `bitrate`
  - playerInfo: `displayResolution{width,height}`, `isFullScreen`, `isMuted`, `isScreenMode`, `isPipMode`, `isRadio`, `language`(ko_KR), `theme`('light'/'dark'), `volume`
  ```js
  extensionSdk.handleInitialization((auth, broad, player) => {
    isLoggedIn = !!auth.obscureUserId; isBJ = auth.isBJ;
  });
  ```
- **`handleAuthorized(({accessToken, userAgreeToken, obscureUserId, isBJ}) => {})`** — 로그인/로그아웃/토큰 갱신 시
- **`handleBroadInfoChanged(broadInfo => {})`** — 방송 정보 변경 시 (broadInfo 구조 동일)
- **`handlePlayerPropertyChanged(player => {})`** — 플레이어 UI 변경 (playerInfo 구조 동일)
- **`handleCursorMoved(({clientX, clientY, targetClass, targetTag}) => {})`**
- **`handleVisibilityChanged(isVisibility => {})`** — 확장 UI 숨김/표시
- **`handleHovered(isHover => {})`** — 확장 UI의 아이템 썸네일에 커서 접근 여부
- **`handleError(error => {})`**

#### 방송 내 커스텀 메시지 (확장 인스턴스끼리 통신)
| 함수 | 설명 | 제한 |
|---|---|---|
| `broadcast.listen((action, message, fromId) => {})` | 커스텀 메시지 수신 | - |
| `broadcast.send(action, message)` | 방송 전체에 발신 | action ≤ 50 Byte, message(String\|Object) ≤ 500 Byte |
| `broadcast.whisper(userId, action, message)` | 특정 유저에게만 발신 | 동일 |

```js
// 사다리 게임 예시 (원문)
const userList = [];
extensionSdk.broadcast.listen((action, message, fromId) => {
  if (action === 'join-ladder-game') userList.push({ userId: fromId });
});
document.querySelector('.button-game-complete').addEventListener('click', () => {
  extensionSdk.broadcast.send('show-ladder-game-spinner', null);
  const winner = generateGameWinner(userList);
  if (winner) extensionSdk.broadcast.whisper(winner.userId, 'win-ladder-game', { count: gameCount, rewardMessage: '당첨 축하드려요.' });
  else extensionSdk.broadcast.send('draw-ladder-game', null);
  extensionSdk.broadcast.send('stop-ladder-game-spinner', null);
});
```

#### 채팅 연동
- `chat.listen((action, message) => {})` — 채팅 채널 이벤트 수신
- `chat.send('MESSAGE', '감사합니다.')` — **'MESSAGE'만 발신 가능**

#### Extension userStatus (Chat SDK와 다름)
`isBJ`, `isManager`, `isGuest`, `isTopFan`, `isFemale`, `isHideSex`, `isFan`, `isFollower`, `isSupporter`, `hasAppliedQuickview`

#### Extension 채팅 이벤트 (⚠️ 이름이 Chat SDK와 일부 다름)

| action | 의미 | 주요 필드 |
|---|---|---|
| `JOIN` / `QUIT` | 본인 입장 / 퇴장 | userId, userNickname, userStatus / message |
| `IN` / `OUT` | 참여자 입장 / 퇴장 | userList[]: userId, userNickname, userStatus (+isKick) |
| `USERSTATUS_CHANGED` | 상태 변경 | userId, userNickname, userStatus |
| `MESSAGE` | 채팅 | userId, userNickname, message, imageUrl, color, followMonths(String), userStatus |
| `BALLOON_GIFTED` | 별풍선 | bjId, userId, userNickname, count, fanNumber, becomesTopFan, imageUrl, relaysBroad, fromVod |
| `ADBALLOON_GIFTED` | 애드벌룬 | + title, fromStation |
| `VIDEOBALLOON_GIFTED` | 영상풍선 | count 등이 String 타입 |
| `FANLETTER_GIFTED` | **스티커** (Chat SDK는 STICKER_GIFTED) | bjId, bjNickname, userId, userNickname, count, color, imageUrl, supporterNumber, relaysBroad |
| `QUICKVIEW_GIFTED` | 퀵뷰 | Chat SDK와 동일 |
| `OGQ_EMOTICON_GIFTED` | OGQ 이모티콘 | 동일 |
| `SUBSCRIPTION_GIFTED` | 구독권 | type GIFT_30(1개월)/GIFT_90(3개월)/GIFT_180(6개월) |
| `SUBSCRIBED` | 구독 | type NORMAL(월 자동결제), MEMBERSHIP_1/3/6/12(정기 구독권), GIFT_30/90/180 |
| `KEEP_SUBSCRIBED` | **연속 구독** (Chat SDK는 SUBSCRIPTION_RENEWED) | bjId, userId, userNickname, periodMonth |
| `BATTLE_MISSION_GIFTED` / `_FINISHED` / `_SETTLED` | 대결미션 | FINISHED: isDraw, **winner** (Chat SDK는 winnerName) |
| `CHALLENGE_MISSION_GIFTED` / `_FINISHED` / `_SETTLED` | 도전미션 | FINISHED: missionStatus, title |
| `CHALLENGE_MISSION_SETTLED_FANLIST` | 도전미션 후원자 목록 (Chat SDK는 CHALLENGE_MISSION_SPONSORS) | fanNumber, userList[] |
| `DROPS_NOTIFICATION` | 아이템 드롭스 추첨 완료 (Chat SDK는 ITEM_DROPS) | bjId, itemName |
| `GEM_ITEM_SENDED` | 라이브 젬 당첨 (Chat SDK는 GEM_GIFTED) | receiverId, receiverNickname, itemName |
| `BJ_NOTICE` | 스트리머 공지 | message, shows(Number) |
| `POLL_NOTIFICATION` | 투표 (Chat SDK는 POLL) | bjId, pollNo, showsPoll, state |
| `BREAK_TIME_NOTIFICATION` | 쉬는 시간 (Chat SDK는 BREAK_TIME) | state, viewCount |

### 4.7 제작 지침 (심사 기준)

지키지 않으면 심사 반려, 위반 시 언제든 삭제될 수 있음. 참고 정책: Developers 이용약관/서비스 이용정책, SOOP 이용약관, SOOP 운영정책.

#### 기본 설정
- 이름: 기능이 한눈에 보이는 짧은 이름. 관련 없는 단어, **SOOP·AfreecaTV 관련 단어**, 금칙어 사용 불가. 특성이 크게 바뀌지 않는 한 이름 변경 지양.
- 아이콘/대표 이미지 규격은 4.3과 동일.
- 요약·상세 설명은 기능을 정확·완전하게. 무관한 설명은 반려 사유.
- 유저 문의 이메일: 유효한 이메일 필수.
- 서비스 약관 URL / 개인정보 보호 정책 URL: 선택(입력 시 정확해야 함).

#### 콘텐츠 금지
- 제품·서비스 구매나 광고용 외부 링크 연결 금지
- 유해 콘텐츠(사행성, 도박성, 음란성, 폭력성 등) 금지
- 광고·후원 콘텐츠(정적/동적) 포함 금지

#### 개발 지침
- Flash 사용 불가
- iframe·외부 자원(iframe/img/script src)은 별도 보안 검토 → 반려될 수 있음 (가급적 번들에 포함)
- HTML5, UTF-8
- **내부 자원은 상대 경로로 참조** (절대 경로 X)
- **단축키 사용 불가**
- `<a>`는 `target="_blank"`만 허용
- 모바일 최소 OS: Android 7 / iOS 14
- 모바일은 세로모드와 가로모드 오른쪽 채팅에서만 지원
- 모바일 확장 영역 = 채팅 영역 − 상단 탭 바(Android 40dp / iOS 40pt)
- Chromium 최소 버전 103

#### 디자인 지침
- SOOP 방송을 보조하는 역할. SOOP 디자인·브랜딩을 방해하면 반려 (예: 기준 텍스트보다 매우 큰 글씨, 메인 컬러보다 강한 색 남용, 화면별 레이아웃 미반영)
- **[이미지 정보] 기본 원칙**: INTERFACE — 잘 보이고 직관적인 버튼(흐릿한 버튼 X) / COLOR — 색 적게, 다크모드 고려(무지개색 남발 X) / FONT — 폰트 하나만(여러 폰트 혼용 X). 폰트·이미지 라이선스 확인.
- **PC 화면송출형**: 플레이어 컨트롤과 겹치지 않게, 다양한 해상도에 유동적. **[이미지] 위 12%, 아래 20%, 좌우 7%를 뺀 안쪽 영역에 제작.**
- **PC 팝업형**: 내부 패딩 10px, 플레이어 크기에 따라 유동 레이아웃, 기본 크기는 확장 기능 영역의 세로 60%·3:4 비율. Developers 미리보기로 유저 실행 화면 크기 확인 가능. **[이미지] 팝업은 플레이어 우측에 붙어 뜨며, 10px 안쪽 패딩 안에 UI 배치.**
- **모바일 화면송출형**: 기본 248×185dp(우측 사이즈 버튼으로 크기 조절 가능), 설정창 웹뷰 320dp × 자유(스크롤). 폰트 최소 12pt, 터치 영역 48dp 이상. (이미지 기준 360×640 mdpi)
- **모바일 팝업형**: 웹뷰 320dp × 자유. ⚠️ 이미지에는 "312dp × scroll"로 표기되어 있어 본문(320dp)과 다름 → 양쪽 다 깨지지 않게 유동 폭으로 제작 권장. 폰트 최소 12pt, 터치 48dp+.
- **모바일 유저 화면**: 내부 패딩 16px, 폰트 최소 12pt, 터치 48dp+, 배경색 라이트 `#ffffff` / 다크 `#282828`, 가로 폭이 좁으니 세로로 길게 배치.
  - 세로모드(360×640dp 기준) 확장 영역 360×365dp, 가로모드(640×360dp) 260×312dp.
  - **[이미지] 권장 글자 크기: 제목 18–20pt, 소제목 16pt, 본문 14pt, 최소 12pt. 네비게이션/탭은 상단에 배치. 터치 영역 48dp 이상.**

---

## 5. 업데이트 이력 (Updates)

| 날짜 | 구분 | 내용 |
|---|---|---|
| 2026-11-03 | Notice | Chat SDK·Extension SDK 스크립트 경로 `/asset/app/...` → `/build/...` 변경 (도메인 동일, 옛 경로도 계속 제공) |
| 2026-10-01 | Update | Chat SDK 생성 시 **Client Secret 선택 사항**으로 변경. 웹에서 Secret 노출 방지를 위해 Client ID만 쓰는 방식 권장. 인증/이용 방식 자체는 변경 없음 |
| 2026-09-22 | Notice | `station_name`(방송국 이름) 파라미터 2026-10-20부로 API 응답에서 제거 |
| 2026-08-24 | Update | Developers 개편: Docs 메뉴 통합, 애플리케이션 시스템 도입(앱별 이름·로고·호출 통계), Scope 권한 체계(Public/Consent), OAuth 동의 페이지 개선 |

---

## 6. 개발 시 체크리스트 (Claude용 요약)

1. **어떤 도구가 필요한지 먼저 판단**
   - 본인 방송 채팅을 외부 웹페이지(예: OBS 브라우저 소스, 별도 툴)에서 다룬다 → **Chat SDK** (+ `broad_access_chatinfo` Consent 승인 필요)
   - SOOP 플레이어 안에서 시청자와 상호작용 → **Extension (팝업형)**
   - 방송 화면 위 오버레이 → **Extension (화면 송출형)** 또는 전자비서 컴포넌트 URL
   - 방송 목록/임베드/VOD 정보 → **Open API (Public 위주)**
2. **비밀값 관리**: client_secret은 서버에만. 웹 Chat SDK는 Client ID만으로 생성하고, 토큰 교환은 서버에서 `/auth/token`.
3. **토큰 수명**: access_token 약 8시간 → refresh_token으로 재발급 로직 필수. code는 1회용.
4. **응답 처리**: `result === 1` 확인. 숫자가 문자열로 오는 필드가 많음. `//`로 시작하는 URL에 프로토콜 붙이기. `broad/review/list`는 대문자 키.
5. **Chat SDK 순서**: `new SOOP.ChatSDK(id)` → `init()` → `setAuth(token)` → `handleMessageReceived` / `handleError` / `handleChatClosed` 등록 → `connect()`.
6. **Extension 이벤트 이름은 Chat SDK와 다름** (예: 스티커 `FANLETTER_GIFTED`, 연속구독 `KEEP_SUBSCRIBED`, 투표 `POLL_NOTIFICATION`). 둘 다 지원하려면 매핑 테이블을 둘 것.
7. **Extension 데이터 제한**: 한 번 송수신 2,048 byte, broadcast action 50 B / message 500 B.
8. **Extension 패키징**: HTML은 최상위, 자원은 상대 경로, 외부 CDN/iframe 지양, 단축키 금지, 링크는 `target="_blank"`.
9. **디자인**: 라이트/다크 모드 둘 다(`theme` 값 활용, 모바일 배경 #ffffff/#282828), PC 송출형은 안전 영역(위12/아래20/좌우7%), 모바일 폰트 12pt+, 터치 48dp+.
10. **테스트 순서**: 테스트 모드 전환 → 방송 시작. 모바일은 HTTPS 필요(mkcert + hosts + Fiddler) 또는 호스팅 테스트(ZIP 업로드).

---

## 부록: 문서 페이지 목록
- API: 시작하기 `/docs/api/getting-started`, 인증 및 토큰 `/docs/api/auth-token`, 방송 송출 `/docs/api/broad-stream`, 방송 시청 `/docs/api/broad-watch`, 전자비서 `/docs/api/aqua`, VOD `/docs/api/vod`, 멤버십 `/docs/api/membership`
- Chat SDK: 개요 `/docs/chatsdk/overview`, 시작하기 `/docs/chatsdk/getting-started`, OAuth `/docs/chatsdk/oauth`, 채팅 연결 `/docs/chatsdk/connection`, 채팅 관리 `/docs/chatsdk/management`, 채팅 메세지 전송 `/docs/chatsdk/send-message`, 채팅 메세지 조회 `/docs/chatsdk/get-message`, 후원 메세지 조회 `/docs/chatsdk/donation-message`
- Extensions: 개요 `/docs/extensions/overview`, 시작하기 `/docs/extensions/getting-started`, 개발 가이드 `/docs/extensions/guide`, 더 알아보기 `/docs/extensions/learn-more`
- Updates: `/updates`

(모두 `https://developers.sooplive.com` 하위)
