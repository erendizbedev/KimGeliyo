-- Profil: şehir (konum rozeti) ve sevdiği etkinlikler (en çok 3 sebep anahtarı, JSON dizi).
-- Etkinlik görseli: küçük JPEG, base64 metin (avatars tablosuyla aynı düzen).
-- Yalnızca ekleme: mevcut satırlar değişmez. Dağıtımda: wrangler d1 migrations apply kimgeliyo-db --remote
ALTER TABLE users ADD COLUMN city TEXT;
ALTER TABLE users ADD COLUMN favorite_reasons TEXT;

CREATE TABLE event_images (
  event_id TEXT PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE,
  data TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
