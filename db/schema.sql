-- formed.bible review storage (Cloudflare D1, database: formed-bible-reviews, binding: DB)
-- kind: suggestion | stuck ("I got stuck here" tap) | general (site-wide note)
CREATE TABLE IF NOT EXISTS reviews (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  kind          TEXT NOT NULL DEFAULT 'suggestion',
  book          TEXT,
  chapter       INTEGER,
  verse         INTEGER,
  verse_ref     TEXT NOT NULL,            -- e.g. Gal 2:16, or General
  text_version  TEXT NOT NULL,            -- e.g. galatians-v0.5.0 (the exact wording the reviewer read)
  quote         TEXT,                     -- words the reviewer highlighted, if any
  suggestion    TEXT,
  category      TEXT,                     -- Meaning | How it sounds | A word choice (optional)
  greek         TEXT,                     -- none | little | comfortable (optional)
  teaches       TEXT,                     -- yes | no (optional)
  familiarity   TEXT,                     -- new | somewhat | well (optional)
  reading_greek INTEGER DEFAULT 0,        -- 1 if the Greek was shown under each verse
  email         TEXT,                     -- optional; never published
  country       TEXT,
  ip_hash       TEXT,                     -- salted hash, for rate limiting only
  user_agent    TEXT,
  status        TEXT NOT NULL DEFAULT 'new'  -- new | triaged | accepted | declined
);
CREATE INDEX IF NOT EXISTS idx_reviews_verse   ON reviews (text_version, verse_ref);
CREATE INDEX IF NOT EXISTS idx_reviews_kind    ON reviews (kind, created_at);
CREATE INDEX IF NOT EXISTS idx_reviews_ip      ON reviews (ip_hash, kind, created_at);
