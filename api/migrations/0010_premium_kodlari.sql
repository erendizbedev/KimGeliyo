-- Tek kullanımlık Premium kodları (POST /me/premium-code, bkz. API.md 6.3).
-- Kodun kendisi saklanmaz, yalnızca SHA-256 özeti. days NULL = ömür boyu Premium.
-- Dağıtımda uygulanmalı: wrangler d1 migrations apply kimgeliyo-db --remote
CREATE TABLE premium_kodlari (
  code_hash TEXT PRIMARY KEY,
  days INTEGER CHECK (days IS NULL OR days > 0),
  batch TEXT,
  created_at INTEGER NOT NULL,
  used_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  used_at INTEGER
);
