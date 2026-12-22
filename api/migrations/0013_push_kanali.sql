-- Telefon bildirimi (push): her anahtarın uygulama sürümündeki Android kanalı (ses kanala bağlı, bkz. API.md 6.5).
-- Eski uygulama kanal göndermez: 'sosyal-v1' ile sürer. Kod yayınından ÖNCE uygulanmalı.
ALTER TABLE push_tokens ADD COLUMN channel TEXT NOT NULL DEFAULT 'sosyal-v1';
