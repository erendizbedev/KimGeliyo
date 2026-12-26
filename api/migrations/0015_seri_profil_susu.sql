-- Tekrarlayan etkinlikler (Premium) ve profil süsleri.
-- Yalnızca ekleme: mevcut satırlar değişmez. Kod yayınından ÖNCE uygulanmalı:
-- wrangler d1 migrations apply kimgeliyo-db --remote

-- Seri: son tekrarın sırası (last_no) ve saati (last_at). Sonraki tekrar bunlardan hesaplanır.
CREATE TABLE event_series (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  repeat TEXT NOT NULL CHECK (repeat IN ('weekly','biweekly','monthly')),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  -- Aylık tekrarda istenen gün (1-31, Türkiye saati); kısa ayda ayın son günü kullanılır, bu değer değişmez.
  day INTEGER NOT NULL,
  last_no INTEGER NOT NULL,
  last_at INTEGER NOT NULL,
  -- Saatlik işin bu seriye bakacağı an (genelde last_at; Premium bitmişse ya da hata olduysa ertelenir).
  due_at INTEGER NOT NULL,
  -- Son tekrar silindiyse sonrakine kopyalanacak alanlar (JSON); davetliler event_series_invitees'ta.
  template TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_series_owner ON event_series(owner_id);
CREATE INDEX idx_series_due ON event_series(due_at) WHERE active = 1;

CREATE TABLE event_series_invitees (
  series_id TEXT NOT NULL REFERENCES event_series(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (series_id, user_id)
);
CREATE INDEX idx_series_invitees_user ON event_series_invitees(user_id);

ALTER TABLE events ADD COLUMN series_id TEXT REFERENCES event_series(id) ON DELETE SET NULL;
ALTER TABLE events ADD COLUMN series_no INTEGER;
-- Aynı tekrar iki kez kurulamaz.
CREATE UNIQUE INDEX idx_events_series ON events(series_id, series_no) WHERE series_id IS NOT NULL;

-- Profil süsleri: JSON {theme, zodiac_style, emblem}.
ALTER TABLE users ADD COLUMN profile_style TEXT;
