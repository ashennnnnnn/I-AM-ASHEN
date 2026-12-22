create table if not exists snapshots(id bigint generated always as identity primary key, platform text not null, followers bigint, views bigint, posts bigint, taken_at timestamptz not null default now());
create index if not exists snapshots_pt on snapshots(platform, taken_at);
create table if not exists content(id bigint generated always as identity primary key, platform text not null, ext_id text not null, title text, thumb text, url text, views bigint, likes bigint, published_at timestamptz, unique(platform, ext_id));
alter table snapshots enable row level security; alter table content enable row level security;
