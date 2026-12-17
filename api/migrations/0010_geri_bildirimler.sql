-- "Bize ulaşın" geri bildirimleri (POST /geri-bildirim, bkz. API.md 11). Yalnızca giriş yapmış kullanıcılar.
-- Dağıtımda uygulanmalı: wrangler d1 migrations apply kimgeliyo-db --remote
CREATE TABLE geri_bildirimler (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  konu TEXT NOT NULL CHECK (konu IN ('hata', 'eksik', 'fikir', 'diger')),
  mesaj TEXT NOT NULL,
  app_version TEXT,
  platform TEXT,
  os_version TEXT
);
CREATE INDEX geri_bildirimler_created ON geri_bildirimler (created_at);
