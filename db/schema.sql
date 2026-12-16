-- formed.bible review storage (Cloudflare D1, database: formed-bible-reviews, binding: DB)
CREATE TABLE IF NOT EXISTS reviews (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  book          TEXT NOT NULL,            -- e.g. philemon
  chapter       INTEGER,
  verse         INTEGER,
  verse_ref     TEXT NOT NULL,            -- e.g. Phlm 1:6
  text_version  TEXT NOT NULL,            -- e.g. philemon-v0.5.1
  edition_level TEXT,                     -- e.g. v0.5 — Curated Draft
  reading_mode  TEXT,                     -- clean | scholar
  role          TEXT NOT NULL,            -- Scholar | Pastor/Teacher | Everyday Reader
  category      TEXT NOT NULL,            -- Exegetical | English Flow | Vocabulary
  suggestion    TEXT NOT NULL,
  email         TEXT,                     -- optional; never published
  country       TEXT,
  ip_hash       TEXT,                     -- salted hash, for rate limiting only
  user_agent    TEXT,
  status        TEXT NOT NULL DEFAULT 'new'  -- new | triaged | accepted | declined
);
CREATE INDEX IF NOT EXISTS idx_reviews_verse   ON reviews (text_version, verse_ref);
CREATE INDEX IF NOT EXISTS idx_reviews_created ON reviews (created_at);
CREATE INDEX IF NOT EXISTS idx_reviews_ip      ON reviews (ip_hash, created_at);
