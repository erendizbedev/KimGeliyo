-- Davet bağlantısı (uygulamasız yanıt), yoklama itirazı, engelleme, şikâyet ve hesap silme.
-- Yalnızca ekleme: mevcut satırlar değişmez. Kod yayınından ÖNCE uygulanmalı:
-- wrangler d1 migrations apply kimgeliyo-db --remote

-- Bağlantıdan yanıt veren uygulamasız misafirler. token_hash: çerezin etkinliğe özel SHA-256 özeti.
CREATE TABLE event_guests (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  rsvp TEXT NOT NULL CHECK (rsvp IN ('going','notGoing')),
  responded_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (event_id, token_hash)
);

-- Yoklama itirazı: "gelmedi" işaretlenen davetli bir kez itiraz eder, sahip karar verir.
ALTER TABLE event_invitees ADD COLUMN dispute TEXT CHECK (dispute IN ('open','accepted','rejected'));
ALTER TABLE event_invitees ADD COLUMN dispute_at INTEGER;

CREATE TABLE blocks (
  blocker_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (blocker_id, blocked_id)
);
CREATE INDEX idx_blocks_blocked ON blocks(blocked_id);

-- target_user_id: şikâyet edilen kişi (yorumda yazan, etkinlikte sahip).
CREATE TABLE reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('user','comment','event')),
  target_id TEXT NOT NULL,
  target_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL CHECK (reason IN ('spam','taciz','uygunsuz','sahte','diger')),
  note TEXT,
  created_at INTEGER NOT NULL,
  UNIQUE (reporter_id, target_type, target_id)
);
CREATE INDEX idx_reports_target_user ON reports(target_user_id);
CREATE INDEX idx_reports_created ON reports(created_at);

-- Hesap silinirken yabancı anahtar denetimi bu sütunlarda arar; dizin yoksa tabloların tamamı okunur.
CREATE INDEX idx_comments_author ON comments(author_id);
CREATE INDEX idx_reactions_user ON reactions(user_id);
CREATE INDEX idx_events_helper ON events(helper_organizer_id) WHERE helper_organizer_id IS NOT NULL;
CREATE INDEX idx_hata_user ON hata_kayitlari(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX idx_geri_bildirim_user ON geri_bildirimler(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX idx_premium_kod_user ON premium_kodlari(used_by) WHERE used_by IS NOT NULL;
