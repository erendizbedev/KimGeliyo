-- Uygulama çökme ve hata kayıtları (POST /hata, bkz. API.md 10). Oturum varsa user_id dolar.
-- Dağıtımda uygulanmalı: wrangler d1 migrations apply kimgeliyo-db --remote
CREATE TABLE hata_kayitlari (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  app_version TEXT,
  platform TEXT,
  os_version TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('fatal', 'error')),
  message TEXT NOT NULL,
  stack TEXT,
  screen TEXT,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX hata_kayitlari_created ON hata_kayitlari (created_at);
