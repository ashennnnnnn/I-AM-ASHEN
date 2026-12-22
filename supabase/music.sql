-- ASHEN OS Music Manager. Apply once after ashen_os.sql on a new project.
create table public.os_tracks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 100),
  artist text not null default 'ASHEN OS' check (length(trim(artist)) between 1 and 80),
  audio_path text not null unique check (
    audio_path in ('/music/violet-hour.mp3','/music/last-metro.mp3','/music/moonlit.mp3')
    or audio_path ~ '^audio/[a-f0-9-]{36}\.mp3$'
  ),
  cover_path text unique check (cover_path ~ '^covers/[a-f0-9-]{36}\.(jpg|png|webp)$'),
  seconds double precision not null check(seconds > 0 and seconds < 'Infinity'::float8),
  sort_order int not null default 0,
  published boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.os_tracks enable row level security;
revoke all on public.os_tracks from public, anon, authenticated;
grant select on public.os_tracks to anon, authenticated;
grant insert, update, delete on public.os_tracks to authenticated;

create policy "Public playlist" on public.os_tracks for select to anon using (published);
create policy "Signed in playlist" on public.os_tracks for select to authenticated
  using (published or (select public.is_os_admin()));
create policy "Owner adds tracks" on public.os_tracks for insert to authenticated
  with check ((select public.is_os_admin()));
create policy "Owner edits tracks" on public.os_tracks for update to authenticated
  using ((select public.is_os_admin())) with check ((select public.is_os_admin()));
create policy "Owner removes tracks" on public.os_tracks for delete to authenticated
  using ((select public.is_os_admin()));

insert into public.os_tracks(title,audio_path,seconds,sort_order,published) values
  ('Violet Hour','/music/violet-hour.mp3',104.88,0,true),
  ('Last Metro','/music/last-metro.mp3',115.46,1,true),
  ('Moonlit','/music/moonlit.mp3',116.76,2,true);

-- Apply a complete ordering atomically. Refuse a stale or incomplete playlist.
create function public.reorder_os_tracks(ids uuid[]) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if not public.is_os_admin() then raise exception 'Owner access required' using errcode='42501'; end if;
  if ids is null or cardinality(ids) <> (select count(*) from public.os_tracks)
    or cardinality(ids) <> (select count(*) from public.os_tracks where id = any(ids))
  then raise exception 'Playlist changed. Refresh and try again.'; end if;
  update public.os_tracks as t set sort_order = (p.n-1)::int
    from unnest(ids) with ordinality as p(id,n)
    where t.id=p.id and t.sort_order is distinct from p.n-1;
end;
$$;
revoke all on function public.reorder_os_tracks(uuid[]) from public, anon;
grant execute on function public.reorder_os_tracks(uuid[]) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values ('os-music','os-music',false,26214400,array['audio/mpeg','image/jpeg','image/png','image/webp']);

-- Visitors can sign an object only while it belongs to a published track.
create policy "Published track media" on storage.objects for select to anon
  using (bucket_id='os-music' and exists (
    select 1 from public.os_tracks t where t.published
      and storage.objects.name in (t.audio_path,t.cover_path)
  ));
create policy "Signed in track media" on storage.objects for select to authenticated
  using (bucket_id='os-music' and ((select public.is_os_admin()) or exists (
    select 1 from public.os_tracks t where t.published
      and storage.objects.name in (t.audio_path,t.cover_path)
  )));
create policy "Owner uploads music" on storage.objects for insert to authenticated
  with check (bucket_id='os-music' and (select public.is_os_admin()) and
    (name ~ '^audio/[a-f0-9-]{36}\.mp3$' or name ~ '^covers/[a-f0-9-]{36}\.(jpg|png|webp)$'));
create policy "Owner removes music" on storage.objects for delete to authenticated
  using (bucket_id='os-music' and (select public.is_os_admin()));
