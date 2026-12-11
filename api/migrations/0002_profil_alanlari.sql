-- Profil alanları: tanıtım yazısı ve doğum tarihi (uygulamadaki profil ile aynı)
ALTER TABLE users ADD COLUMN bio TEXT;
ALTER TABLE users ADD COLUMN birth_date TEXT;
