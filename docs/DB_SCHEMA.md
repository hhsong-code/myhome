# DB 테이블 설계: kor_T

| 항목 | 내용 |
|---|---|
| 문서 버전 | v0.1 |
| 작성일 | 2026-12-22 |
| DB | Supabase(Postgres). `DATABASE_URL`이 없으면 SQLite |
| 기준 문서 | [BACKEND_PLAN.md](BACKEND_PLAN.md) |

## 1. 전체 구성

```mermaid
erDiagram
    posts ||--o{ post_likes : "추천"

    programs {
        TEXT id PK
        TEXT name
        TEXT status
        TEXT deadline
    }
    meta {
        TEXT key PK
        TEXT value
    }
    tours {
        TEXT id PK
        TEXT type_id
        TEXT area_id
        TEXT fetched_at
    }
    posts {
        INTEGER id PK
        TEXT nickname
        TEXT password_hash
        TEXT title
        INTEGER like_count
        TEXT deleted_at
    }
    post_likes {
        INTEGER post_id PK, FK
        TEXT ip_hash PK
    }
```

| 테이블 | 용도 | 원본 |
|---|---|---|
| `programs` | 지원 사업 | `backend/data/programs.json` |
| `meta` | 기준일 같은 단일 값 | `programs.json`의 `asOf` |
| `tours` | 관광지 캐시 (지워도 다시 채울 수 있음) | TourAPI |
| `posts` | 익명 게시글 | 사용자 입력 |
| `post_likes` | 추천 중복 방지 | 서버가 만든 IP 해시 |

## 2. 공통 규칙

- 테이블과 칼럼 이름은 `snake_case`, API 응답은 `camelCase`로 바꿔 보낸다.
- 시각은 UTC ISO 8601 문자열(`2026-12-22T09:10:00Z`), 날짜는 `YYYY-MM-DD`로 저장한다.
- 연결할 때마다 `PRAGMA foreign_keys = ON`을 실행한다. SQLite는 기본이 꺼짐이다.
- 글자 수 제한은 API에서 먼저 검사하고, DB의 `CHECK`는 마지막 방어선으로 둔다.

## 3. 테이블

### 3.1 programs

| 칼럼 | 타입 | NULL | 제약·기본값 | 설명 |
|---|---|---|---|---|
| `id` | TEXT | X | PK | 예: `munhwanuri` |
| `name` | TEXT | X | | 사업 이름 |
| `status` | TEXT | X | 3개 값 중 하나 | `이용 가능` / `확인 필요` / `종료` |
| `benefit` | TEXT | X | | 혜택 |
| `target` | TEXT | X | | 대상 |
| `period` | TEXT | X | | 기간 문구 |
| `deadline` | TEXT | O | | 마감일 |
| `source` | TEXT | O | | 공식 안내 URL |
| `sort_order` | INTEGER | X | 0 | 표시 순서 |

### 3.2 meta

| 칼럼 | 타입 | NULL | 제약 | 설명 |
|---|---|---|---|---|
| `key` | TEXT | X | PK | `asOf` |
| `value` | TEXT | X | | 값 |

### 3.3 tours

| 칼럼 | 타입 | NULL | 제약·기본값 | 설명 |
|---|---|---|---|---|
| `id` | TEXT | X | PK | TourAPI `contentid` |
| `type_id` | TEXT | X | | `12` / `14` / `15` / `39` |
| `area_id` | TEXT | X | | 프론트 코드 `1` / `6` / `32` / `39` |
| `title` | TEXT | X | | 이름 |
| `address` | TEXT | X | `''` | 주소 |
| `tel` | TEXT | X | `''` | 전화번호 |
| `image` | TEXT | X | `''` | 대표 이미지 URL |
| `overview` | TEXT | X | `''` | HTML 태그를 지운 소개글 |
| `lat` | REAL | O | | 위도 |
| `lng` | REAL | O | | 경도 |
| `fetched_at` | TEXT | X | | 가져온 시각 |

`type`, `area`, `mapUrl`은 저장하지 않고 응답할 때 만든다. 코드표가 바뀌어도 DB를 고치지 않아도 된다.

### 3.4 posts

| 칼럼 | 타입 | NULL | 제약·기본값 | 설명 |
|---|---|---|---|---|
| `id` | INTEGER | X | PK AUTOINCREMENT | 삭제한 번호를 다시 쓰지 않음 |
| `nickname` | TEXT | X | `'익명'`, 1~20자 | |
| `password_hash` | TEXT | X | | Argon2 해시. 응답에 넣지 않음 |
| `title` | TEXT | X | 1~100자 | |
| `content` | TEXT | X | 1~5,000자 | 일반 텍스트 |
| `like_count` | INTEGER | X | 0 | `post_likes` 행 수를 저장해 둔 값 |
| `view_count` | INTEGER | X | 0 | |
| `created_at` | TEXT | X | 현재 시각 | |
| `updated_at` | TEXT | O | | 수정한 적이 없으면 NULL |
| `deleted_at` | TEXT | O | | 값이 있으면 삭제·숨김 |

### 3.5 post_likes

| 칼럼 | 타입 | NULL | 제약 | 설명 |
|---|---|---|---|---|
| `post_id` | INTEGER | X | PK, FK → `posts.id` | |
| `ip_hash` | TEXT | X | PK | HMAC-SHA256. IP 원문은 저장하지 않음 |
| `created_at` | TEXT | X | 현재 시각 | |

## 4. 생성 SQL

실제 파일은 `backend/app/schema_postgres.sql`(Supabase)과 `backend/app/schema.sql`(SQLite)이며, 서버가 시작할 때 실행한다. 아래는 SQLite 기준이고 Postgres는 다음만 다르다.

| 항목 | SQLite | Postgres |
|---|---|---|
| `posts.id` | `INTEGER ... AUTOINCREMENT` | `BIGINT GENERATED ALWAYS AS IDENTITY` |
| 현재 시각 기본값 | `strftime(...)` | `to_char(now() AT TIME ZONE 'UTC', ...)` |
| `lat`, `lng` | `REAL` | `DOUBLE PRECISION` |
| 접근 제한 | 없음 (로컬 파일) | 모든 테이블에 RLS를 켜고 정책을 두지 않음 |

RLS를 켜는 이유: Supabase는 `public` 테이블을 REST API로도 열기 때문에, 켜지 않으면 anon 키만으로 `password_hash`까지 읽힐 수 있다. 백엔드는 DB에 직접 접속하므로 영향을 받지 않는다.

```sql
CREATE TABLE IF NOT EXISTS programs (
  id         TEXT PRIMARY KEY NOT NULL,
  name       TEXT NOT NULL,
  status     TEXT NOT NULL CHECK (status IN ('이용 가능', '확인 필요', '종료')),
  benefit    TEXT NOT NULL,
  target     TEXT NOT NULL,
  period     TEXT NOT NULL,
  deadline   TEXT,
  source     TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS meta (
  key   TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tours (
  id         TEXT PRIMARY KEY NOT NULL,
  type_id    TEXT NOT NULL,
  area_id    TEXT NOT NULL,
  title      TEXT NOT NULL,
  address    TEXT NOT NULL DEFAULT '',
  tel        TEXT NOT NULL DEFAULT '',
  image      TEXT NOT NULL DEFAULT '',
  overview   TEXT NOT NULL DEFAULT '',
  lat        REAL,
  lng        REAL,
  fetched_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS ix_tours_area_type ON tours (area_id, type_id);

CREATE TABLE IF NOT EXISTS posts (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  nickname      TEXT NOT NULL DEFAULT '익명' CHECK (length(nickname) BETWEEN 1 AND 20),
  password_hash TEXT NOT NULL,
  title         TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 100),
  content       TEXT NOT NULL CHECK (length(content) BETWEEN 1 AND 5000),
  like_count    INTEGER NOT NULL DEFAULT 0 CHECK (like_count >= 0),
  view_count    INTEGER NOT NULL DEFAULT 0 CHECK (view_count >= 0),
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at    TEXT,
  deleted_at    TEXT
);

CREATE INDEX IF NOT EXISTS ix_posts_latest ON posts (id DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_posts_likes ON posts (like_count DESC, id DESC) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS post_likes (
  post_id    INTEGER NOT NULL REFERENCES posts (id) ON DELETE CASCADE,
  ip_hash    TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  PRIMARY KEY (post_id, ip_hash)
);
```

## 5. 주요 처리

**글 목록** (최신순. 추천순은 `ORDER BY like_count DESC, id DESC`)

```text
SELECT id, nickname, title, like_count, view_count, created_at
FROM posts
WHERE deleted_at IS NULL
ORDER BY id DESC
LIMIT :size OFFSET (:page - 1) * :size;
```

**추천** — 한 트랜잭션으로 처리한다.

1. 글이 있고 삭제되지 않았는지 확인한다. 없으면 404.
2. `post_likes`에 넣는다. 유일 키 오류가 나면 되돌리고 409.
3. `UPDATE posts SET like_count = like_count + 1 WHERE id = :id`

**삭제** — 비밀번호를 확인한 뒤 `deleted_at`만 채운다. 운영자의 `hide_post.py`도 같은 방식이다.

**관광지 캐시 갱신** — 지역·유형 조합 하나를 모두 받아온 뒤, 한 트랜잭션에서 그 조합의 행을 지우고 새로 넣는다. 호출이 실패하면 기존 행을 그대로 둔다.

**지원 사업 적재** (`seed.py`) — `programs`를 비우고 JSON 순서대로 다시 넣으며 `sort_order`를 매긴다. `meta.asOf`도 갱신한다. 게시판 테이블은 건드리지 않는다.

## 6. 알아둘 점

- 삭제한 글의 내용과 비밀번호 해시는 DB에 남는다. 완전 삭제 주기는 정하지 않았다.
- `IF NOT EXISTS`는 이미 있는 테이블의 구조를 바꾸지 않는다. 운영 데이터가 생긴 뒤 칼럼을 바꾸려면 마이그레이션 도구(Alembic)가 필요하다.
- 댓글을 추가할 때는 `comments (post_id FK, nickname, password_hash, content, ...)`를 새로 만든다. 지금 테이블은 바꾸지 않는다.
- `backend/app.db`는 `.gitignore`에 넣는다.
