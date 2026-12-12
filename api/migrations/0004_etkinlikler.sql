-- Etkinlikler sunucuya taşınıyor: uygulamadaki etkinlik modeliyle aynı alanlar.
-- events / event_invitees / comments / reactions üretimde boştu (12 Aralık 2026); 0001'deki
-- ilk taslak tablolar kaldırılıp yeniden kurulur. Önce bağımlı tablolar silinir.
DROP TABLE IF EXISTS reactions;
DROP TABLE IF EXISTS comments;
DROP TABLE IF EXISTS event_invitees;
DROP TABLE IF EXISTS events;

CREATE TABLE events (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  title TEXT NOT NULL,
  starts_at INTEGER NOT NULL,
  location_name TEXT,
  location_address TEXT,
  details TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  closed_at INTEGER,
  invite_card_id TEXT,
  -- Yer tutucular (madde 5.3 ve 5.5, karar bekliyor): şimdilik hep NULL.
  helper_organizer_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  invite_code TEXT UNIQUE
);
CREATE INDEX idx_events_owner ON events(owner_id, starts_at);

CREATE TABLE event_invitees (
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rsvp TEXT NOT NULL DEFAULT 'pending' CHECK (rsvp IN ('pending','going','notGoing')),
  excuse TEXT,
  -- NULL = işaretlenmedi, 1 = geldi, 0 = gelmedi
  attended INTEGER CHECK (attended IN (0,1)),
  responded_at INTEGER,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (event_id, user_id)
);
CREATE INDEX idx_invitees_user ON event_invitees(user_id);

CREATE TABLE comments (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_comments_event ON comments(event_id, created_at);

-- Tepki: comment_id NULL ise etkinliğe, değilse o yoruma.
CREATE TABLE reactions (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  comment_id TEXT REFERENCES comments(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('like','heart')),
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX idx_reactions_event ON reactions(event_id, user_id, kind) WHERE comment_id IS NULL;
CREATE UNIQUE INDEX idx_reactions_comment ON reactions(comment_id, user_id, kind) WHERE comment_id IS NOT NULL;
CREATE INDEX idx_reactions_event_all ON reactions(event_id);

-- Profil fotoğrafı: küçük JPEG, base64 metin olarak (uygulama en çok 256 px'e küçültür).
CREATE TABLE avatars (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Kullanıcı ayarları (ör. uygulama sesleri).
CREATE TABLE user_settings (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, key)
);

-- Bildirimler tek tek okundu işaretlenir.
CREATE INDEX idx_notifications_unread ON notifications(user_id, read_at);
