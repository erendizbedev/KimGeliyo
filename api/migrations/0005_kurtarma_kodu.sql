-- Şifremi unuttum: kurtarma kodu. Kodun kendisi değil yalnızca özeti tutulur.
ALTER TABLE users ADD COLUMN recovery_hash TEXT;
ALTER TABLE users ADD COLUMN recovery_created_at INTEGER;
