-- Fanfics: todos los miembros leen; solo quienes tienen acceso (has_fanfics_access) crean/editan/borran lo suyo.
drop policy if exists fanfics_read on public.fanfics;
create policy fanfics_read on public.fanfics for select to authenticated using ((select public.is_network_member()));

drop policy if exists fanfics_files_read on storage.objects;
create policy fanfics_files_read on storage.objects for select to authenticated
  using (bucket_id = 'network-media' and split_part(name, '/', 1) = 'wall'
    and split_part(name, '/', 3) = 'fanfics' and (select public.is_network_member()));

drop policy if exists media_read on storage.objects;
create policy media_read on storage.objects for select to authenticated
  using (
    bucket_id = 'network-media'
    and (select public.is_network_member())
    and (
      split_part(name, '/', 1) in ('wall', 'avatars')
      or split_part(name, '/', 1) in (select public.my_conversations()::text)
    )
  );
