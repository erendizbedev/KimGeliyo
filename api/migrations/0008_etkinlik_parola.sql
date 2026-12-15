-- Etkinlik parolası: sahip kurarken isteğe bağlı parola koyar (yalnızca tuzlu PBKDF2 karması saklanır),
-- davetli etkinlik başlayınca parolayı girer; girdiği an davet satırına yazılır (bkz. API.md 7.3).
-- Dağıtımda uygulanmalı: wrangler d1 migrations apply kimgeliyo-db --remote
ALTER TABLE events ADD COLUMN parola_hash TEXT;
ALTER TABLE event_invitees ADD COLUMN parola_at INTEGER;
