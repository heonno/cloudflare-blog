-- D1 schema for blog posts
CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  summary TEXT,
  content_md TEXT NOT NULL,
  content_html TEXT NOT NULL,
  tags TEXT,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  published_at TEXT
);

CREATE INDEX IF NOT EXISTS posts_status_published_at ON posts (status, published_at);
CREATE INDEX IF NOT EXISTS posts_slug ON posts (slug);
