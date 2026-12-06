-- Kim Geliyo! — profil tablosunda sütun bazlı yetki (güvenlik sıkılaştırması)
-- 20261207000000_profiles.sql'den SONRA, SQL Editor'de bir kez çalıştırılır. Tekrar çalıştırmak güvenlidir.
--
-- Neden: önceki dosya giriş yapan kullanıcıya tablonun TÜM sütunlarında insert/update yetkisi veriyordu.
-- RLS satırı korur (herkes yalnız kendi satırını değiştirir) ama created_at / updated_at gibi
-- sistem sütunları da elle değiştirilebiliyordu. Artık yalnız uygulamanın yazdığı sütunlar yazılabilir.

revoke insert, update on public.profiles from authenticated;
revoke insert, update, delete on public.profiles from anon;

grant insert (id, full_name, username, avatar_url) on public.profiles to authenticated;
-- id, uygulamadaki upsert için gerekli; RLS 'with check' id'nin kullanıcının kendisi kalmasını zorunlu tutar.
grant update (id, full_name, username, avatar_url) on public.profiles to authenticated;

-- Ad uzunluğuna üst sınır (çok uzun metinle tabloyu şişirmeyi önler).
alter table public.profiles drop constraint if exists full_name_length;
alter table public.profiles
  add constraint full_name_length check (full_name is null or char_length(full_name) <= 80) not valid;

-- Kayıtta gelen ad 80 karakteri aşarsa kayıt başarısız olmasın: kırpılarak yazılır.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, left(new.raw_user_meta_data ->> 'full_name', 80))
  on conflict (id) do nothing;
  return new;
end;
$$;
