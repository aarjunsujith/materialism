create extension if not exists pg_trgm;

create table if not exists public.profiles (
  user_id text primary key,
  monthly_wants_budget_minor bigint not null check (monthly_wants_budget_minor >= 10000),
  currency text not null default 'INR' check (char_length(currency) = 3),
  onboarding_complete boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.canvases (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null unique references public.profiles(user_id) on delete cascade,
  title text not null default 'My materialism',
  share_enabled boolean not null default false,
  share_token text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (share_token is null or char_length(share_token) >= 30)
);

create table if not exists public.catalog_objects (
  id text primary key,
  canonical_name text not null,
  brand text not null,
  image_url text not null,
  thumbnail_url text,
  alt_text text not null,
  source_url text,
  creator_id text,
  approval_status text not null default 'pending' check (approval_status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists catalog_objects_search_idx on public.catalog_objects using gin ((canonical_name || ' ' || brand) gin_trgm_ops);

create table if not exists public.canvas_items (
  id text primary key,
  canvas_id uuid not null references public.canvases(id) on delete cascade,
  catalog_object_id text not null references public.catalog_objects(id),
  price_minor bigint not null check (price_minor > 0),
  currency text not null default 'INR' check (char_length(currency) = 3),
  x double precision not null default 0,
  y double precision not null default 0,
  size integer not null default 200 check (size between 60 and 600),
  rotation double precision not null default 0,
  z_index integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists canvas_items_canvas_idx on public.canvas_items(canvas_id, z_index);

create table if not exists public.object_submissions (
  id uuid primary key default gen_random_uuid(),
  creator_id text not null,
  catalog_object_id text references public.catalog_objects(id) on delete set null,
  source_type text not null check (source_type in ('upload', 'url')),
  source_url text,
  processing_status text not null default 'ready' check (processing_status in ('queued', 'processing', 'ready', 'failed')),
  moderation_status text not null default 'pending' check (moderation_status in ('pending', 'approved', 'rejected')),
  failure_reason text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.canvases enable row level security;
alter table public.catalog_objects enable row level security;
alter table public.canvas_items enable row level security;
alter table public.object_submissions enable row level security;

create policy "profiles_owner_all" on public.profiles for all to authenticated
  using ((select auth.jwt()->>'sub') = user_id)
  with check ((select auth.jwt()->>'sub') = user_id);

create policy "canvases_owner_all" on public.canvases for all to authenticated
  using ((select auth.jwt()->>'sub') = owner_id)
  with check ((select auth.jwt()->>'sub') = owner_id);

create policy "catalog_read_approved_or_own" on public.catalog_objects for select to authenticated
  using (approval_status = 'approved' or (select auth.jwt()->>'sub') = creator_id);
create policy "catalog_insert_own" on public.catalog_objects for insert to authenticated
  with check (creator_id is null or (select auth.jwt()->>'sub') = creator_id);
create policy "catalog_update_own_pending" on public.catalog_objects for update to authenticated
  using ((select auth.jwt()->>'sub') = creator_id and approval_status = 'pending');

create policy "items_owner_all" on public.canvas_items for all to authenticated
  using (exists (select 1 from public.canvases c where c.id = canvas_id and c.owner_id = (select auth.jwt()->>'sub')))
  with check (exists (select 1 from public.canvases c where c.id = canvas_id and c.owner_id = (select auth.jwt()->>'sub')));

create policy "submissions_owner_all" on public.object_submissions for all to authenticated
  using ((select auth.jwt()->>'sub') = creator_id)
  with check ((select auth.jwt()->>'sub') = creator_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('object-images', 'object-images', true, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "object_uploads_owner_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'object-images' and (storage.foldername(name))[1] = (select auth.jwt()->>'sub'));
create policy "object_uploads_owner_update" on storage.objects for update to authenticated
  using (bucket_id = 'object-images' and (storage.foldername(name))[1] = (select auth.jwt()->>'sub'));
create policy "object_images_public_read" on storage.objects for select to public
  using (bucket_id = 'object-images');

insert into public.catalog_objects (id, canonical_name, brand, image_url, alt_text, approval_status) values
('nike-acg-zegama', 'Nike ACG Zegama', 'Nike', '/objects/trail-shoe.png', 'Black technical trail running shoe', 'approved'),
('sony-fx5', 'Sony FX5', 'Sony', '/objects/sony-alpha.png', 'Black Sony Alpha mirrorless camera', 'approved'),
('sony-ps5', 'PS5', 'Sony', '/objects/playstation-5.png', 'White PlayStation 5 and controller', 'approved'),
('omega-moonswatch', 'MoonSwatch Omega', 'Omega', '/objects/moonswatch.png', 'White Omega and Swatch wristwatch', 'approved'),
('teenage-engineering-tp7', 'TP-7 Black', 'Teenage Engineering', '/objects/tp-7.png', 'Black TP-7 field recorder', 'approved'),
('tanchjim-bunny', 'TANCHJIM Bunny', 'Bunny', '/objects/bunny-iem.png', 'Transparent Bunny in-ear monitor', 'approved'),
('rayban-wayfarer-gen2', 'Wayfarer (Gen 2)', 'Ray-Ban Meta', '/objects/ray-ban-meta.png', 'Transparent Ray-Ban Meta smart glasses', 'approved'),
('dji-osmo-action6', 'DJI Osmo Action 6', 'DJI', '/objects/action-camera.png', 'Black compact action camera', 'approved'),
('nothing-headphone1', 'Headphone (1)', 'Nothing', '/objects/headphones.png', 'Silver over-ear headphones', 'approved'),
('bambu-h2d', 'Bambu Lab H2D AMS Combo', 'Bambu Lab', '/objects/3d-printer.png', 'Bambu Lab 3D printer', 'approved'),
('google-fitbit-band', 'Google Fitbit', 'Fitbit', '/objects/woven-band.png', 'Grey and orange woven band', 'approved'),
('bigscreen-beyond2', 'Bigscreen Beyond 2', 'Bigscreen', '/objects/vr-headset.png', 'Transparent mixed-reality headset', 'approved'),
('ultrahuman-ring', 'Diesel Ultrahuman Ring', 'Ultrahuman', '/objects/ultrahuman-ring.png', 'Black Ultrahuman smart ring', 'approved'),
('apple-vision-pro', 'Apple Vision Pro', 'Apple', '/objects/vision-pro.png', 'Apple Vision Pro spatial computer', 'approved'),
('marshall-acton3', 'Acton III', 'Marshall', '/objects/marshall-speaker.png', 'Black Marshall wireless speaker', 'approved')
on conflict (id) do update set canonical_name = excluded.canonical_name, brand = excluded.brand, image_url = excluded.image_url, alt_text = excluded.alt_text;
