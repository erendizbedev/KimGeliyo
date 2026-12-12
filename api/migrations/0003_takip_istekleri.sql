-- Profil gizliliği ve takip istekleri: birini eklemek bir istektir, karşı taraf kabul edince
-- follows tablosuna geçer. Bildirimler mevcut notifications tablosuna yazılır.
ALTER TABLE users ADD COLUMN privacy TEXT NOT NULL DEFAULT 'public' CHECK (privacy IN ('public','followers','private'));

CREATE TABLE follow_requests (
  requester_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (requester_id, target_id)
);
CREATE INDEX idx_follow_requests_target ON follow_requests(target_id, created_at);
