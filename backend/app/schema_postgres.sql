-- Supabase(Postgres)용. 서버가 시작할 때 실행하며, SQL Editor에서 직접 실행해도 된다.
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
  lat        DOUBLE PRECISION,
  lng        DOUBLE PRECISION,
  fetched_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS ix_tours_area_type ON tours (area_id, type_id);

CREATE TABLE IF NOT EXISTS posts (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nickname      TEXT NOT NULL DEFAULT '익명' CHECK (length(nickname) BETWEEN 1 AND 20),
  password_hash TEXT NOT NULL,
  title         TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 100),
  content       TEXT NOT NULL CHECK (length(content) BETWEEN 1 AND 5000),
  like_count    INTEGER NOT NULL DEFAULT 0 CHECK (like_count >= 0),
  view_count    INTEGER NOT NULL DEFAULT 0 CHECK (view_count >= 0),
  created_at    TEXT NOT NULL DEFAULT (to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
  updated_at    TEXT,
  deleted_at    TEXT
);

CREATE INDEX IF NOT EXISTS ix_posts_latest ON posts (id DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_posts_likes ON posts (like_count DESC, id DESC) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS post_likes (
  post_id    BIGINT NOT NULL REFERENCES posts (id) ON DELETE CASCADE,
  ip_hash    TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
  PRIMARY KEY (post_id, ip_hash)
);

-- Supabase는 public 테이블을 REST API로도 연다. 정책 없이 RLS를 켜서 anon 키로는 읽고 쓰지 못하게 한다.
ALTER TABLE programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE meta ENABLE ROW LEVEL SECURITY;
ALTER TABLE tours ENABLE ROW LEVEL SECURITY;
ALTER TABLE posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE post_likes ENABLE ROW LEVEL SECURITY;
