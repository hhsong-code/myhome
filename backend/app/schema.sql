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
