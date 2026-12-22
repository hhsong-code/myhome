# 백엔드 기획서: kor_T FastAPI 서버

| 항목 | 내용 |
|---|---|
| 문서 버전 | v0.2 (Supabase 연결, `frontend/` 분리) |
| 작성일 | 2026-12-22 |
| 기준 문서 | [PRD.md](../.claude/PRD.md) v0.2 (이 기획이 "서버 없음" 전제를 바꾼다) |
| 기술 | Python, FastAPI, Supabase(Postgres). 접속 주소가 없으면 SQLite |

## 1. 결정 사항

| 항목 | 결정 |
|---|---|
| 백엔드 범위 | 지원 사업 API, 관광지 API(TourAPI 중계), 익명 게시판 |
| 게시판 신원 | 로그인 없음. 글마다 닉네임(선택)과 비밀번호, 비밀번호로 수정·삭제 |
| 게시판 첫 버전 | 글 목록·상세·작성·수정·삭제, 추천 |
| 첫 버전 제외 | 댓글, 신고, 관리자 화면, 말머리, 검색, 이미지 첨부 |
| DB·운영 | Supabase. 서버 두 개는 로컬에서 실행, 배포 위치는 나중에 결정 |

## 2. 구조

```
React (Vite :5173) ──/api──▶ FastAPI (:8000) ──▶ Supabase Postgres (DATABASE_URL)
                                   └──────────▶ 한국관광공사 KorService2
```

- 개발 중에는 Vite 프록시로 `/api`를 8000번 포트에 넘긴다. 그래서 CORS 설정이 필요 없다.
- TourAPI 서비스키와 DB 접속 주소는 백엔드의 `.env`에만 둔다. 브라우저는 Supabase에 직접 접속하지 않는다.
- `DATABASE_URL`이 비어 있으면 `backend/app.db`(SQLite)를 쓴다. 테스트는 항상 SQLite다.

```
frontend/              React + Vite
backend/
  data/                programs.json, mockTours.json
  app/
    main.py            앱 생성, 라우터 등록
    config.py          환경 변수
    db.py              SQLite 연결, 세션
    schema*.sql        테이블 (SQLite, Postgres)
    schemas.py         요청·응답 모양
    routers/           programs.py, tours.py, posts.py
    services/          tourapi.py(호출·변환·캐시), security.py(해시·속도 제한)
  scripts/             seed.py(programs.json 적재), hide_post.py(글 숨김)
  tests/
  requirements.txt
  .env.example
```

패키지: `fastapi`, `uvicorn`, `psycopg`, `httpx`, `pydantic-settings`, `argon2-cffi`, `pytest`.
이 PC에는 Python 3.15.3이 있다. 가상환경을 만든 뒤 위 패키지가 모두 설치되는지 먼저 확인한다.

## 3. 프론트에 맞춘 데이터

응답 필드 이름은 지금 화면이 읽는 이름을 그대로 쓴다. 화면 컴포넌트는 고치지 않는다.

### 3.1 지원 사업 (`programs`)

현재 원본은 `backend/data/programs.json`(7건)이다.

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `id` | TEXT (PK) | O | 예: `munhwanuri` |
| `name` | TEXT | O | 사업 이름 |
| `status` | TEXT | O | `이용 가능` / `확인 필요` / `종료` |
| `benefit` | TEXT | O | 혜택 |
| `target` | TEXT | O | 대상 |
| `period` | TEXT | O | 화면에 보이는 기간 문구 |
| `deadline` | DATE | X | 값이 있으면 D-day 표시 |
| `source` | TEXT | X | 공식 안내 URL |
| `sort_order` | INTEGER | O | 표시 순서 (응답에는 넣지 않음) |

`asOf`(기준일)는 `meta` 테이블의 `key='asOf'`에 둔다.

### 3.2 관광지

`TourCard`가 읽는 모양은 `src/lib/tour.js`의 `normalizeTour()` 결과와 같다. 이 변환을 백엔드로 옮긴다.

| 응답 필드 | TourAPI 원본 | 비고 |
|---|---|---|
| `id` | `contentid` | |
| `title` | `title` | 없으면 `이름 없음` |
| `typeId`, `type` | `contenttypeid` | 12 관광지, 14 문화시설, 15 축제공연행사, 39 음식점 |
| `areaId`, `area` | `lDongRegnCd` | 아래 변환표 |
| `address` | `addr1` | |
| `tel` | `tel` | 앞뒤 공백 제거 |
| `image` | `firstimage` | `http:`는 `https:`로 바꿈 |
| `overview` | `detailCommon2.overview` | HTML 태그 제거. **목록 API에는 없다** |
| `lat`, `lng` | `mapy`, `mapx` | 숫자로 변환, 없으면 `null` |
| `mapUrl` | 좌표와 제목으로 생성 | 좌표가 없으면 `null` |

지역 코드는 TourAPI에서 바뀌었다(`areaCode`는 삭제 예정). 프론트의 값은 유지하고 백엔드가 변환한다.

| 지역 | 프론트 `areaId` | TourAPI `lDongRegnCd` |
|---|---|---|
| 서울 | 1 | 11 |
| 부산 | 6 | 26 |
| 강원 | 32 | 51 |
| 제주 | 39 | 50 |

변환표의 법정동 코드는 구현 첫날 `ldongCode2` 호출로 확인한다.

**캐시와 호출 한도.** 개발계정은 1,000건이다. 화면을 열 때마다 호출하지 않는다.

- 지역 4 × 유형 4 = 16개 조합에서 각각 3곳을 가져온다. 목록 16건과 상세 최대 48건으로, 갱신 한 번에 64건 이하다.
- 결과는 `tours` 테이블에 저장하고 24시간 동안 그대로 쓴다.
- 갱신에 실패하면 이전 캐시를 돌려준다.
- 서비스키가 없고 캐시도 없으면 `mockTours.json`을 돌려주고 `dataSource: "mock"`으로 표시한다.

테이블의 칼럼과 생성 SQL은 [DB_SCHEMA.md](DB_SCHEMA.md)에 정리한다.

### 3.3 익명 게시판

**`posts`**

| 필드 | 타입 | 제약 |
|---|---|---|
| `id` | INTEGER (PK) | 자동 증가 |
| `nickname` | TEXT | 1~20자, 비우면 `익명` |
| `password_hash` | TEXT | 원문 4~64자를 Argon2로 해시. 응답에 넣지 않음 |
| `title` | TEXT | 1~100자 |
| `content` | TEXT | 1~5,000자, 일반 텍스트 |
| `like_count` | INTEGER | 기본 0 |
| `view_count` | INTEGER | 기본 0 |
| `created_at`, `updated_at` | DATETIME | UTC 저장, 화면에서 한국 시간 표시 |
| `deleted_at` | DATETIME | 값이 있으면 삭제된 글 (조회 안 됨) |

**`post_likes`**: `post_id`, `ip_hash`, `created_at`. (`post_id`, `ip_hash`)를 유일 키로 둔다.

## 4. API

모든 경로는 `/api`로 시작한다. 시각은 ISO 8601 형식이다.

| 메서드 | 경로 | 설명 | 주요 응답 코드 |
|---|---|---|---|
| GET | `/api/health` | 서버 확인 | 200 |
| GET | `/api/programs` | 지원 사업 전체와 기준일 | 200 |
| GET | `/api/tours?area=&type=` | 관광지 목록. 값은 프론트 코드 | 200, 422, 502 |
| GET | `/api/posts?page=1&size=20&sort=latest` | 글 목록. `sort`는 `latest` / `likes` | 200, 422 |
| POST | `/api/posts` | 글 작성 | 201, 422, 429 |
| GET | `/api/posts/{id}` | 글 상세, 조회수 1 증가 | 200, 404 |
| PATCH | `/api/posts/{id}` | 비밀번호 확인 후 제목·본문 수정 | 200, 403, 404, 429 |
| POST | `/api/posts/{id}/delete` | 비밀번호 확인 후 삭제 | 204, 403, 404, 429 |
| POST | `/api/posts/{id}/like` | 추천 | 200, 404, 409, 429 |

삭제는 비밀번호를 본문에 담아야 해서 `DELETE` 대신 `POST`를 쓴다.

### 예시

`GET /api/programs`

```json
{
  "asOf": "2026-12-21",
  "programs": [
    { "id": "worker-leave", "name": "근로자 휴가지원사업", "status": "확인 필요",
      "benefit": "40만 원 구조", "target": "근로자", "period": "2026년 적립분 12월 31일까지",
      "deadline": "2026-12-31", "source": null }
  ]
}
```

`GET /api/tours?area=1&type=12`

```json
{
  "dataSource": "tourapi",
  "fetchedAt": "2026-12-22T09:00:00Z",
  "items": [
    { "id": "126508", "title": "경복궁", "typeId": "12", "type": "관광지",
      "areaId": "1", "area": "서울", "address": "서울특별시 종로구 사직로 161",
      "tel": "02-3700-3900", "image": "", "overview": "조선 왕조 제일의 법궁...",
      "lat": 37.578841, "lng": 126.976993,
      "mapUrl": "https://map.kakao.com/link/map/..." }
  ]
}
```

`POST /api/posts`

```json
{ "nickname": "", "password": "1234", "title": "반값여행 신청해 보신 분?", "content": "후기가 궁금합니다." }
```

`GET /api/posts`

```json
{
  "page": 1, "size": 20, "total": 1,
  "items": [
    { "id": 1, "nickname": "익명", "title": "반값여행 신청해 보신 분?",
      "likeCount": 0, "viewCount": 3, "createdAt": "2026-12-22T09:10:00Z" }
  ]
}
```

상세 응답은 목록 항목에 `content`, `updatedAt`을 더한다.

오류는 FastAPI 기본 모양을 쓴다: `{ "detail": "비밀번호가 맞지 않습니다." }`

## 5. 보안과 개인정보

| 위험 | 대응 |
|---|---|
| 비밀번호 유출 | Argon2 해시만 저장, 로그에 남기지 않음 |
| 비밀번호 대입 | IP·글 단위로 10분에 5회 실패하면 429 |
| 도배 | IP당 글 작성 1분에 3건 |
| 추천 중복 | IP 해시(HMAC-SHA256, 비밀값은 `.env`) 유일 키 |
| 스크립트 삽입 | 본문은 일반 텍스트로만 저장·표시. `dangerouslySetInnerHTML` 금지 |
| 서비스키 유출 | `.env`를 `.gitignore`에 추가 (현재는 `*.local`만 제외됨) |
| 부적절한 글 | `scripts/hide_post.py`로 운영자가 숨김 |

- 속도 제한은 서버 메모리에 둔다. 서버를 다시 켜면 초기화되며, 로컬 단계에서는 충분하다.
- 같은 공유기를 쓰는 사람은 같은 IP로 보여 추천이 한 번만 될 수 있다.
- PRD의 "사용자 정보를 수집하지 않는다"는 문구를 고쳐야 한다. 게시글과 추천 중복 방지용 IP 해시를 저장하기 때문이다.
- **외부에 공개하기 전에** 신고 기능, 관리자 삭제, 개인정보 안내를 먼저 넣는다.

## 6. 프론트 변경

| 파일 | 변경 |
|---|---|
| `vite.config.js` | `/api` 프록시 추가 |
| `src/App.jsx` | `programs.json` import 대신 `/api/programs` 호출, 로딩·오류 처리 |
| `src/lib/tour.js` | `fetchTours()`가 `/api/tours`를 호출. 변환 코드는 백엔드로 이동 |
| `src/App.jsx` | `dataSource`가 `mock`일 때만 가상 데이터 안내 표시 |
| `src/components/board/` | 새로 작성: 목록, 상세, 작성·수정 폼, 비밀번호 입력 |

게시판 화면은 라우터 라이브러리 없이 주소의 해시(`#/board`, `#/board/1`)로 전환한다.

## 7. 구현 순서

| 단계 | 내용 | 완료 기준 |
|---|---|---|
| 1 | 뼈대, DB, `/api/health` | 서버가 켜지고 `/docs`가 열림 |
| 2 | 지원 사업 적재와 API, 프론트 연결 | 화면이 지금과 같게 보임 |
| 3 | 게시판 API와 테스트 | 작성·수정·삭제·추천, 틀린 비밀번호 403, 중복 추천 409 |
| 4 | 게시판 화면 | 모바일에서 글 작성부터 삭제까지 가능 |
| 5 | TourAPI 중계와 캐시 | 실제 데이터 표시, 키를 빼면 가상 데이터로 동작 |

TourAPI 키가 없어도 1~4단계는 진행할 수 있다. 테스트에서는 TourAPI를 가짜 응답으로 대체한다.

## 8. 남은 결정

- 배포 위치 (SQLite는 디스크가 유지되는 곳이어야 한다. PRD의 GitHub Pages만으로는 서버를 돌릴 수 없다)
- 댓글, 신고, 말머리, 검색을 넣을 시점
- 지원 사업 수정 방법 (첫 버전은 JSON 수정 후 `seed.py` 재실행)
