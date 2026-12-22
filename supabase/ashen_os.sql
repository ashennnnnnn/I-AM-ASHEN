-- Applied successfully to the existing ashen-analytics project; do not re-run there.
begin;
create table public.os_admins(user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.os_admins enable row level security;
revoke all on public.os_admins from anon, authenticated;
grant select on public.os_admins to authenticated;
create policy "os admin own membership" on public.os_admins for select to authenticated using (user_id=(select auth.uid()));
create function public.is_os_admin() returns boolean language sql security invoker stable set search_path = '' as $$ select exists(select 1 from public.os_admins where user_id=(select auth.uid())) $$;
revoke all on function public.is_os_admin() from public,anon;
grant execute on function public.is_os_admin() to authenticated;
create table public.os_projects(id text primary key default gen_random_uuid()::text,name text not null,category text not null default 'Project',description text not null default '',url text not null default '',image text not null default '',code text not null default '',sort_order integer not null default 0,published boolean not null default false,featured boolean not null default false);
create table public.os_settings(id integer primary key check(id=1),data jsonb not null default '{}'::jsonb);
alter table public.os_projects enable row level security;
alter table public.os_settings enable row level security;
revoke all on public.os_projects,public.os_settings from anon,authenticated;
grant select on public.os_projects,public.os_settings to anon;
grant select,insert,update,delete on public.os_projects,public.os_settings to authenticated;
create policy "os project public read" on public.os_projects for select to anon,authenticated using (published);
create policy "os project admin" on public.os_projects for all to authenticated using ((select public.is_os_admin())) with check ((select public.is_os_admin()));
create policy "os settings public read" on public.os_settings for select to anon,authenticated using (true);
create policy "os settings admin" on public.os_settings for all to authenticated using ((select public.is_os_admin())) with check ((select public.is_os_admin()));
insert into public.os_projects(id,name,category,description,url,sort_order,published,featured) values
('athena','Athena Gaming','Store','Gaming gear and community.','',0,true,true),
('armory','The Armory Store','Collaboration','VCT jersey collaboration.','',1,true,true),
('analytics','ASHEN Analytics','Project','Creator growth and performance dashboard.','https://ashensocial.vercel.app/?analytics=full',2,true,true),
('valofps','ValoFPS','Project','Valorant performance and hardware utility.','',3,true,false);
insert into public.os_settings(id,data) values(1,'{}');
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('os-assets','os-assets',true,5242880,array['image/png','image/jpeg','image/webp','image/gif']);
create policy "os asset admin read" on storage.objects for select to authenticated using(bucket_id='os-assets' and (select public.is_os_admin()));
create policy "os asset upload" on storage.objects for insert to authenticated with check(bucket_id='os-assets' and (select public.is_os_admin()));
create policy "os asset update" on storage.objects for update to authenticated using(bucket_id='os-assets' and (select public.is_os_admin())) with check(bucket_id='os-assets' and (select public.is_os_admin()));
create policy "os asset delete" on storage.objects for delete to authenticated using(bucket_id='os-assets' and (select public.is_os_admin()));
commit;
