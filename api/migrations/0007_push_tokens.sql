-- Telefon bildirimi (push): her telefonun FCM anahtarı hangi hesaba ait (bkz. API.md 6.5).
-- Dağıtımda uygulanmalı: wrangler d1 migrations apply kimgeliyo-db --remote
CREATE TABLE push_tokens (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_push_tokens_user ON push_tokens(user_id);
