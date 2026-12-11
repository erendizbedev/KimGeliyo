-- Kim Geliyo! — Aşama 2: tablolar ve güvenlik kuralları (RLS)
-- Supabase > SQL Editor > New query: tamamını yapıştır > Run.
-- Tekrar çalıştırılması güvenlidir. Gizli anahtar gerektirmez.

-- ============ 1) PROFİLLER ============
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text check (char_length(full_name) <= 60),
  username    text unique check (username ~ '^[a-z0-9_.]{3,20}$'),
  avatar_url  text,
  bio         text check (char_length(bio) <= 160),
  burc        text check (char_length(burc) <= 20),
  privacy     text not null default 'public' check (privacy in ('public','followers','private')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- Doğum tarihi ayrı tabloda: yalnızca sahibi görür (başkaları sadece burcu görür).
create table if not exists public.profile_private (
  id          uuid primary key references auth.users (id) on delete cascade,
  birth_date  date check (birth_date between '1900-01-01' and current_date)
);
alter table public.profile_private enable row level security;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end; $$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Yeni kayıtta profil satırı otomatik açılır.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, left(new.raw_user_meta_data ->> 'full_name', 60))
  on conflict (id) do nothing;
  insert into public.profile_private (id) values (new.id) on conflict (id) do nothing;
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============ 2) TAKİP ============
create table if not exists public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
alter table public.follows enable row level security;

-- ============ 3) ETKİNLİKLER ============
create table if not exists public.events (
  id                   uuid primary key default gen_random_uuid(),
  owner_id             uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reason               text not null check (char_length(reason) between 1 and 40),
  title                text not null default '' check (char_length(title) <= 80),
  starts_at            timestamptz not null,
  location             jsonb,
  details              text not null default '' check (char_length(details) <= 1000),
  notes                text not null default '' check (char_length(notes) <= 1000),
  invite_card_id       text,
  helper_organizer_id  uuid references public.profiles (id) on delete set null,
  invite_code          text,
  closed_at            timestamptz,
  created_at           timestamptz not null default now()
);
alter table public.events enable row level security;
create index if not exists events_owner_idx on public.events (owner_id);
create index if not exists events_starts_idx on public.events (starts_at);

-- Davetliler ve yanıtları (RSVP). Yanıt ve yoklama yalnızca aşağıdaki fonksiyonlarla değişir.
create table if not exists public.event_invites (
  event_id      uuid not null references public.events (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  rsvp          text not null default 'pending' check (rsvp in ('pending','going','notGoing')),
  excuse        text check (char_length(excuse) <= 200),
  responded_at  timestamptz,
  attended      boolean,
  created_at    timestamptz not null default now(),
  primary key (event_id, user_id)
);
alter table public.event_invites enable row level security;
create index if not exists event_invites_user_idx on public.event_invites (user_id);

create table if not exists public.event_comments (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references public.events (id) on delete cascade,
  author_id   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 500),
  created_at  timestamptz not null default now()
);
alter table public.event_comments enable row level security;
create index if not exists event_comments_event_idx on public.event_comments (event_id);

-- Tepkiler: etkinliğe ya da bir yoruma (ikisinden biri).
create table if not exists public.reactions (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references public.events (id) on delete cascade,
  comment_id  uuid references public.event_comments (id) on delete cascade,
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind        text not null check (kind in ('like','heart','minnet')),
  created_at  timestamptz not null default now()
);
alter table public.reactions enable row level security;
create unique index if not exists reactions_tekil
  on public.reactions (event_id, coalesce(comment_id, '00000000-0000-0000-0000-000000000000'::uuid), user_id, kind);

-- ============ 4) BİLDİRİM ANAHTARLARI (push token) ============
create table if not exists public.push_tokens (
  token       text primary key check (char_length(token) <= 300),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  platform    text not null check (platform in ('android','ios','web')),
  updated_at  timestamptz not null default now()
);
alter table public.push_tokens enable row level security;

-- ============ 5) BİZE ULAŞIN (geri bildirim) ============
create table if not exists public.feedback (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid default auth.uid() references public.profiles (id) on delete set null,
  konu        text not null check (konu in ('hata','eksik','fikir','diger')),
  mesaj       text not null check (char_length(mesaj) between 1 and 2000),
  cihaz       jsonb,
  created_at  timestamptz not null default now()
);
alter table public.feedback enable row level security;

-- ============ 6) YARDIMCI FONKSİYONLAR ============
create or replace function public.is_event_member(p_event uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.events e where e.id = p_event and e.owner_id = auth.uid())
      or exists (select 1 from public.event_invites i where i.event_id = p_event and i.user_id = auth.uid());
$$;

create or replace function public.is_event_owner(p_event uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.events e where e.id = p_event and e.owner_id = auth.uid());
$$;

-- Davetlinin yanıtı (Geliyorum / Gelmiyorum). Kapanmış etkinlikte değişmez.
create or replace function public.respond_invite(p_event uuid, p_rsvp text, p_excuse text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_rsvp not in ('going','notGoing') then raise exception 'gecersiz_yanit'; end if;
  update public.event_invites i
     set rsvp = p_rsvp,
         excuse = case when p_rsvp = 'notGoing' then left(nullif(trim(p_excuse), ''), 200) end,
         responded_at = now()
   where i.event_id = p_event and i.user_id = auth.uid()
     and exists (select 1 from public.events e where e.id = p_event and e.closed_at is null);
  if not found then raise exception 'davet_yok_ya_da_kapali'; end if;
end; $$;

-- Organizatör yoklamayı yazıp etkinliği kapatır: p_geldi = gelenlerin id listesi.
create or replace function public.close_event(p_event uuid, p_geldi uuid[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.events e
                  where e.id = p_event and e.owner_id = auth.uid()
                    and e.closed_at is null and e.starts_at <= now()) then
    raise exception 'kapatilamaz';
  end if;
  update public.event_invites set attended = (user_id = any (coalesce(p_geldi, '{}')))
   where event_id = p_event;
  update public.events set closed_at = now() where id = p_event;
end; $$;

-- Hesap silme (Google Play şartı): kullanıcının tüm verisi zincirleme silinir.
-- Profil fotoğrafını uygulama önce Storage API ile siler.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'oturum_yok'; end if;
  delete from auth.users where id = auth.uid();
end; $$;

revoke all on function public.is_event_member(uuid), public.is_event_owner(uuid),
  public.respond_invite(uuid, text, text), public.close_event(uuid, uuid[]),
  public.delete_my_account() from public, anon;
grant execute on function public.is_event_member(uuid), public.is_event_owner(uuid),
  public.respond_invite(uuid, text, text), public.close_event(uuid, uuid[]),
  public.delete_my_account() to authenticated;

-- ============ 7) YETKİLER (yalnızca giriş yapmış kullanıcı) ============
revoke all on public.profiles, public.profile_private, public.follows, public.events,
  public.event_invites, public.event_comments, public.reactions, public.push_tokens,
  public.feedback from anon, authenticated;

grant select on public.profiles to authenticated;
grant insert (id, full_name, username, avatar_url, bio, burc, privacy) on public.profiles to authenticated;
grant update (full_name, username, avatar_url, bio, burc, privacy) on public.profiles to authenticated;
grant select, insert, update (birth_date) on public.profile_private to authenticated;
grant select, insert, delete on public.follows to authenticated;
grant select, insert, delete on public.events to authenticated;
grant update (reason, title, starts_at, location, details, notes, invite_card_id) on public.events to authenticated;
grant select, delete on public.event_invites to authenticated;
grant insert (event_id, user_id) on public.event_invites to authenticated;
grant select, insert, delete on public.event_comments to authenticated;
grant select, insert, delete on public.reactions to authenticated;
grant select, insert, update, delete on public.push_tokens to authenticated;
grant insert (konu, mesaj, cihaz) on public.feedback to authenticated;

-- ============ 8) GÜVENLİK KURALLARI (RLS) ============
-- Profiller: giriş yapan herkes görür; yalnızca sahibi değiştirir.
drop policy if exists p_profiles_select on public.profiles;
create policy p_profiles_select on public.profiles for select to authenticated using (true);
drop policy if exists p_profiles_insert on public.profiles;
create policy p_profiles_insert on public.profiles for insert to authenticated with check (id = (select auth.uid()));
drop policy if exists p_profiles_update on public.profiles;
create policy p_profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists p_private_all on public.profile_private;
create policy p_private_all on public.profile_private for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Takip: herkes görür; kişi yalnızca kendi takibini ekler/siler.
drop policy if exists p_follows_select on public.follows;
create policy p_follows_select on public.follows for select to authenticated using (true);
drop policy if exists p_follows_insert on public.follows;
create policy p_follows_insert on public.follows for insert to authenticated with check (follower_id = (select auth.uid()));
drop policy if exists p_follows_delete on public.follows;
create policy p_follows_delete on public.follows for delete to authenticated using (follower_id = (select auth.uid()));

-- Etkinlik: yalnızca organizatör ve davetliler görür; organizatör yönetir.
drop policy if exists p_events_select on public.events;
create policy p_events_select on public.events for select to authenticated using (public.is_event_member(id));
drop policy if exists p_events_insert on public.events;
create policy p_events_insert on public.events for insert to authenticated
  with check (owner_id = (select auth.uid()) and closed_at is null and starts_at > now());
drop policy if exists p_events_update on public.events;
create policy p_events_update on public.events for update to authenticated
  using (owner_id = (select auth.uid()) and closed_at is null) with check (owner_id = (select auth.uid()));
drop policy if exists p_events_delete on public.events;
create policy p_events_delete on public.events for delete to authenticated using (owner_id = (select auth.uid()));

-- Davetler: etkinliktekiler görür; organizatör ekler/çıkarır (kendini değil).
drop policy if exists p_invites_select on public.event_invites;
create policy p_invites_select on public.event_invites for select to authenticated using (public.is_event_member(event_id));
drop policy if exists p_invites_insert on public.event_invites;
create policy p_invites_insert on public.event_invites for insert to authenticated
  with check (public.is_event_owner(event_id) and user_id <> (select auth.uid()));
drop policy if exists p_invites_delete on public.event_invites;
create policy p_invites_delete on public.event_invites for delete to authenticated using (public.is_event_owner(event_id));

-- Yorumlar: etkinlik kapandıktan sonra, etkinliktekiler yazar; yazan siler.
drop policy if exists p_comments_select on public.event_comments;
create policy p_comments_select on public.event_comments for select to authenticated using (public.is_event_member(event_id));
drop policy if exists p_comments_insert on public.event_comments;
create policy p_comments_insert on public.event_comments for insert to authenticated
  with check (author_id = (select auth.uid()) and public.is_event_member(event_id)
    and exists (select 1 from public.events e where e.id = event_id and e.closed_at is not null));
drop policy if exists p_comments_delete on public.event_comments;
create policy p_comments_delete on public.event_comments for delete to authenticated using (author_id = (select auth.uid()));

-- Tepkiler: etkinliktekiler verir/geri alır.
drop policy if exists p_reactions_select on public.reactions;
create policy p_reactions_select on public.reactions for select to authenticated using (public.is_event_member(event_id));
drop policy if exists p_reactions_insert on public.reactions;
create policy p_reactions_insert on public.reactions for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_event_member(event_id)
    and (comment_id is null or exists (select 1 from public.event_comments c where c.id = comment_id and c.event_id = reactions.event_id)));
drop policy if exists p_reactions_delete on public.reactions;
create policy p_reactions_delete on public.reactions for delete to authenticated using (user_id = (select auth.uid()));

-- Bildirim anahtarları: yalnızca sahibi.
drop policy if exists p_push_all on public.push_tokens;
create policy p_push_all on public.push_tokens for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Geri bildirim: yalnızca gönderilir, uygulamadan okunmaz (panelden okunur).
drop policy if exists p_feedback_insert on public.feedback;
create policy p_feedback_insert on public.feedback for insert to authenticated with check (user_id = (select auth.uid()));

-- ============ 9) PROFİL FOTOĞRAFLARI (Storage) ============
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists p_avatar_insert on storage.objects;
create policy p_avatar_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists p_avatar_update on storage.objects;
create policy p_avatar_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists p_avatar_delete on storage.objects;
create policy p_avatar_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Bitti. "Success. No rows returned" görünmeli.
