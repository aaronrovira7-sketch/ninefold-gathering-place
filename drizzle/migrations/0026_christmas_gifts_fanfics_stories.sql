-- Navidad + Fanfics + Historias (reemplazo de Instantáneas)
-- Ejecutar una sola vez en Supabase SQL Editor.

create or replace function public.normalized_profile_name(value text)
returns text language sql immutable as $$
  select translate(lower(trim(coalesce(value, ''))), 'áéíóúüñ', 'aeiouun');
$$;

create or replace function public.has_fanfics_access()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and (
        public.normalized_profile_name(p.username) in ('ricely','samanta','sami','angeles')
        or public.normalized_profile_name(p.display_name) in ('ricely','samanta','angeles')
      )
  );
$$;

create or replace function public.has_stories_access()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and (
        public.normalized_profile_name(p.username) in ('aaron','isa','sara','andrea','nirvana','angie')
        or public.normalized_profile_name(p.display_name) in ('aaron','isa','sara','andrea','nirvana','angie')
      )
  );
$$;

revoke all on function public.has_fanfics_access() from public, anon;
revoke all on function public.has_stories_access() from public, anon;
grant execute on function public.has_fanfics_access() to authenticated;
grant execute on function public.has_stories_access() to authenticated;

create table if not exists public.fanfics (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 180),
  synopsis text not null default '' check (char_length(synopsis) <= 1200),
  content text not null default '',
  pdf_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fanfics_content_or_pdf check (char_length(content) > 0 or pdf_path is not null)
);
alter table public.fanfics enable row level security;
drop policy if exists fanfics_read on public.fanfics;
drop policy if exists fanfics_add on public.fanfics;
drop policy if exists fanfics_edit on public.fanfics;
drop policy if exists fanfics_remove on public.fanfics;
create policy fanfics_read on public.fanfics for select to authenticated using (public.has_fanfics_access());
create policy fanfics_add on public.fanfics for insert to authenticated with check (public.has_fanfics_access() and author_id = (select auth.uid()));
create policy fanfics_edit on public.fanfics for update to authenticated using (public.has_fanfics_access() and author_id = (select auth.uid())) with check (public.has_fanfics_access() and author_id = (select auth.uid()));
create policy fanfics_remove on public.fanfics for delete to authenticated using (public.has_fanfics_access() and author_id = (select auth.uid()));
grant select, insert, update, delete on public.fanfics to authenticated;
create index if not exists fanfics_created_idx on public.fanfics(created_at desc);
create index if not exists fanfics_author_idx on public.fanfics(author_id);

-- Historias fotográficas de 24 h. Audio opcional por historia.
create or replace function public.force_story_fields()
returns trigger language plpgsql security definer set search_path = ''
as $force_story_fields$
begin
  new.user_id := (select auth.uid());
  new.created_at := now();
  new.expires_at := now() + interval '24 hours';
  if new.image_path not like 'wall/' || (select auth.uid())::text || '/stories/%' then
    raise exception 'Ruta de historia no válida';
  end if;
  if new.audio_path is not null and new.audio_path not like 'wall/' || (select auth.uid())::text || '/stories/%' then
    raise exception 'Ruta de audio no válida';
  end if;
  return new;
end;
$force_story_fields$;
revoke execute on function public.force_story_fields() from public, anon, authenticated;

create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  image_path text not null,
  audio_path text,
  caption text not null default '' check (char_length(caption) <= 500),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);
drop trigger if exists stories_force on public.stories;
create trigger stories_force before insert on public.stories
  for each row execute function public.force_story_fields();
alter table public.stories enable row level security;
drop policy if exists stories_read on public.stories;
drop policy if exists stories_add on public.stories;
drop policy if exists stories_remove on public.stories;
create policy stories_read on public.stories for select to authenticated
  using ((select public.is_network_member()) and expires_at > now());
create policy stories_add on public.stories for insert to authenticated
  with check (public.has_stories_access() and user_id = (select auth.uid())
    and image_path like 'wall/' || (select auth.uid())::text || '/stories/%'
    and (audio_path is null or audio_path like 'wall/' || (select auth.uid())::text || '/stories/%'));
create policy stories_remove on public.stories for delete to authenticated
  using (user_id = (select auth.uid()));
grant select, insert, delete on public.stories to authenticated;
create index if not exists stories_user_expiry_idx on public.stories(user_id, expires_at desc);
create index if not exists stories_expiry_idx on public.stories(expires_at);

-- Ficheros privados del bucket existente network-media.
drop policy if exists fanfics_files_read on storage.objects;
drop policy if exists fanfics_files_add on storage.objects;
drop policy if exists fanfics_files_remove on storage.objects;
create policy fanfics_files_read on storage.objects for select to authenticated
  using (bucket_id = 'network-media' and split_part(name, '/', 1) = 'wall'
    and split_part(name, '/', 3) = 'fanfics' and public.has_fanfics_access());
create policy fanfics_files_add on storage.objects for insert to authenticated
  with check (bucket_id = 'network-media' and split_part(name, '/', 1) = 'wall'
    and split_part(name, '/', 2) = (select auth.uid())::text
    and split_part(name, '/', 3) = 'fanfics' and public.has_fanfics_access());
create policy fanfics_files_remove on storage.objects for delete to authenticated
  using (bucket_id = 'network-media' and split_part(name, '/', 1) = 'wall'
    and split_part(name, '/', 2) = (select auth.uid())::text
    and split_part(name, '/', 3) = 'fanfics' and public.has_fanfics_access());

drop policy if exists stories_files_read on storage.objects;
drop policy if exists stories_files_add on storage.objects;
drop policy if exists stories_files_remove on storage.objects;
create policy stories_files_read on storage.objects for select to authenticated
  using (bucket_id = 'network-media' and split_part(name, '/', 1) = 'wall'
    and split_part(name, '/', 3) = 'stories' and (select public.is_network_member()));
create policy stories_files_add on storage.objects for insert to authenticated
  with check (bucket_id = 'network-media' and split_part(name, '/', 1) = 'wall'
    and split_part(name, '/', 2) = (select auth.uid())::text
    and split_part(name, '/', 3) = 'stories' and public.has_stories_access());
create policy stories_files_remove on storage.objects for delete to authenticated
  using (bucket_id = 'network-media' and split_part(name, '/', 1) = 'wall'
    and split_part(name, '/', 2) = (select auth.uid())::text
    and split_part(name, '/', 3) = 'stories' and public.has_stories_access());

-- Ajustar las políticas generales heredadas del bucket: las políticas permisivas se combinan con OR.
-- Sin este ajuste, la política antigua media_read/media_add dejaría saltarse la lista de acceso.
drop policy if exists media_read on storage.objects;
create policy media_read on storage.objects for select to authenticated
  using (
    bucket_id = 'network-media'
    and (select public.is_network_member())
    and (
      split_part(name, '/', 1) in ('wall', 'avatars')
      or split_part(name, '/', 1) in (select public.my_conversations()::text)
    )
    and (split_part(name, '/', 3) <> 'fanfics' or public.has_fanfics_access())
  );

drop policy if exists media_add on storage.objects;
create policy media_add on storage.objects for insert to authenticated
  with check (
    bucket_id = 'network-media'
    and (select public.is_network_member())
    and split_part(name, '/', 2) = (select auth.uid())::text
    and (
      split_part(name, '/', 1) in ('wall', 'avatars')
      or split_part(name, '/', 1) in (select public.my_conversations()::text)
    )
    and (split_part(name, '/', 3) <> 'fanfics' or public.has_fanfics_access())
    and (split_part(name, '/', 3) <> 'stories' or public.has_stories_access())
  );
