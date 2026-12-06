-- Kim Geliyo! — kullanıcı profilleri ve profil fotoğrafları
-- Supabase panelinde SQL Editor'e yapıştırıp "Run" ile bir kez çalıştırılır.
-- Tekrar çalıştırılması güvenlidir.

-- 1) Profil tablosu (her auth kullanıcısı için bir satır)
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text,
  username    text unique,
  avatar_url  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint username_format check (username is null or username ~ '^[a-z0-9_.]{3,20}$')
);

alter table public.profiles enable row level security;

grant select, insert, update on public.profiles to authenticated;

drop policy if exists "Profiller giris yapanlarca gorulur" on public.profiles;
create policy "Profiller giris yapanlarca gorulur"
  on public.profiles for select to authenticated using (true);

drop policy if exists "Kullanici kendi profilini olusturur" on public.profiles;
create policy "Kullanici kendi profilini olusturur"
  on public.profiles for insert to authenticated with check ((select auth.uid()) = id);

drop policy if exists "Kullanici kendi profilini gunceller" on public.profiles;
create policy "Kullanici kendi profilini gunceller"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- 2) updated_at otomatik güncellensin
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 3) Yeni kayıt olan her kullanıcı için profil satırı otomatik açılsın
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4) Profil fotoğrafları için "avatars" deposu (herkese açık okuma)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do nothing;

drop policy if exists "Avatar yukle (kendi klasorune)" on storage.objects;
create policy "Avatar yukle (kendi klasorune)"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Avatar guncelle (kendi klasoru)" on storage.objects;
create policy "Avatar guncelle (kendi klasoru)"
  on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Avatar sil (kendi klasoru)" on storage.objects;
create policy "Avatar sil (kendi klasoru)"
  on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Avatar oku" on storage.objects;
create policy "Avatar oku"
  on storage.objects for select to authenticated
  using (bucket_id = 'avatars');

-- 5) Kullanıcı adıyla giriş: uygulama kullanıcı adından giriş e-postasını bulur.
create or replace function public.login_email(p_username text)
returns text language sql stable security definer set search_path = '' as $$
  select u.email
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.username = lower(trim(p_username))
  limit 1;
$$;

revoke all on function public.login_email(text) from public;
grant execute on function public.login_email(text) to anon, authenticated;
