-- Telefon bildirimi (push): push_tokens tablosu 0001'de kuruldu; son güncelleme zamanı eklenir (bkz. API.md 6.5).
-- Dağıtımda uygulanmalı: wrangler d1 migrations apply kimgeliyo-db --remote
ALTER TABLE push_tokens ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0;
