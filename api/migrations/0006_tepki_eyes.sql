-- Tepki türlerine 👀 (eyes) eklenir. SQLite CHECK değiştirilemediği için tablo yeniden kurulur.
-- Dağıtımda uygulanmalı: wrangler d1 migrations apply kimgeliyo-db --remote
CREATE TABLE reactions_new (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  comment_id TEXT REFERENCES comments(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('heart','like','eyes')),
  created_at INTEGER NOT NULL
);
INSERT INTO reactions_new (id, event_id, comment_id, user_id, kind, created_at)
  SELECT id, event_id, comment_id, user_id, kind, created_at FROM reactions;
DROP TABLE reactions;
ALTER TABLE reactions_new RENAME TO reactions;
CREATE UNIQUE INDEX idx_reactions_event ON reactions(event_id, user_id, kind) WHERE comment_id IS NULL;
CREATE UNIQUE INDEX idx_reactions_comment ON reactions(comment_id, user_id, kind) WHERE comment_id IS NOT NULL;
CREATE INDEX idx_reactions_event_all ON reactions(event_id);
