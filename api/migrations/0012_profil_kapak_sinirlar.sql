-- Profil: şehir ve favori etkinlik sebepleri (JSON dizi, en çok 3 anahtar). Boş = NULL.
-- Etkinlik kapak görseli (avatars gibi base64 metin) ve etkinlik sınırları (9.18) için sayaçlar.
-- Yalnızca ekleme; mevcut veriye dokunmaz. Dağıtımda: wrangler d1 migrations apply kimgeliyo-db --remote
ALTER TABLE users ADD COLUMN city TEXT;
ALTER TABLE users ADD COLUMN favorite_reasons TEXT;

CREATE TABLE event_covers (
  event_id TEXT PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE,
  mime TEXT NOT NULL,
  data TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Açıkken silinen etkinlikler: aynı sebep + aynı ay sayacında kalır (sil-yeniden kur ile aşılmasın).
-- events'e bağlı değil (silinen etkinlikle birlikte gitmesin); hesap silinince gider.
CREATE TABLE event_deletions (
  event_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  month TEXT NOT NULL,
  deleted_at INTEGER NOT NULL
);
CREATE INDEX idx_event_deletions_user ON event_deletions(user_id, reason, month);

-- Günlük davet sayacı (Türkiye saatine göre gün, "YYYY-AA-GG").
CREATE TABLE invite_daily (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  used INTEGER NOT NULL,
  PRIMARY KEY (user_id, day)
);
