-- Gecikenin zilini çaldırma ve fotoğraf kapsülü.
-- Yalnızca ekleme: mevcut satırlar değişmez. Kod yayınından ÖNCE uygulanmalı:
-- wrangler d1 migrations apply kimgeliyo-db --remote

-- Zil: bu davetliye bu etkinlikte kaç kez çalındı ve en son ne zaman.
ALTER TABLE event_invitees ADD COLUMN ring_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE event_invitees ADD COLUMN ring_at INTEGER;

-- Kapsül: ilk fotoğrafla oluşur, etkinlikten bir yıl sonra açılır. notified_at: "açıldı" bildirimi yazıldı.
CREATE TABLE event_capsules (
  event_id TEXT PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE,
  opens_at INTEGER NOT NULL,
  notified_at INTEGER
);
CREATE INDEX idx_capsules_due ON event_capsules(opens_at) WHERE notified_at IS NULL;

-- Kişi başına bir fotoğraf: küçük JPEG, base64 metin (event_images ile aynı düzen).
CREATE TABLE capsule_photos (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  data TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (event_id, user_id)
);
CREATE INDEX idx_capsule_photos_user ON capsule_photos(user_id);
