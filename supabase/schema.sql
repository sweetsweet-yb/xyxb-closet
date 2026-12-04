-- Snowbao Closet: apply once in Supabase SQL Editor.
-- This creates app-owned tables and policies; it does not touch existing tables.
create table if not exists public.closet_places (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  parent_id uuid references public.closet_places(id) on delete restrict,
  kind text not null check (kind in ('wardrobe', 'drawer', 'shelf', 'box')),
  created_at timestamptz not null default now()
);

create table if not exists public.closet_items (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  item_type text not null default '衣物' check (item_type in ('衣物', '日用品')),
  category text not null check (category in ('上衣', '下装', '连衣裙', '外套', '鞋履', '包包', '配饰', '其他衣物', '洗护用品', '护肤彩妆', '家居用品', '厨房用品', '食品饮品', '文具书籍', '数码配件', '清洁用品', '健康护理', '其他日用品')),
  color text not null default '',
  seasons text[] not null default '{}',
  note text not null default '',
  favorite boolean not null default false,
  location_id uuid references public.closet_places(id) on delete set null,
  photos text[] not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists closet_places_owner_parent_idx on public.closet_places(owner_id, parent_id);
create index if not exists closet_items_owner_created_idx on public.closet_items(owner_id, created_at desc);
create index if not exists closet_items_owner_category_idx on public.closet_items(owner_id, category);

alter table public.closet_places enable row level security;
alter table public.closet_items enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'closet_places' and policyname = 'closet_places_select_own') then
    create policy closet_places_select_own on public.closet_places for select to authenticated using (owner_id = (select auth.uid()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'closet_places' and policyname = 'closet_places_insert_own') then
    create policy closet_places_insert_own on public.closet_places for insert to authenticated with check (owner_id = (select auth.uid()) and (parent_id is null or exists (select 1 from public.closet_places parent where parent.id = public.closet_places.parent_id and parent.owner_id = (select auth.uid()))));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'closet_places' and policyname = 'closet_places_update_own') then
    create policy closet_places_update_own on public.closet_places for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()) and (parent_id is null or exists (select 1 from public.closet_places parent where parent.id = public.closet_places.parent_id and parent.owner_id = (select auth.uid()))));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'closet_places' and policyname = 'closet_places_delete_own') then
    create policy closet_places_delete_own on public.closet_places for delete to authenticated using (owner_id = (select auth.uid()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'closet_items' and policyname = 'closet_items_select_own') then
    create policy closet_items_select_own on public.closet_items for select to authenticated using (owner_id = (select auth.uid()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'closet_items' and policyname = 'closet_items_insert_own') then
    create policy closet_items_insert_own on public.closet_items for insert to authenticated with check (owner_id = (select auth.uid()) and (location_id is null or exists (select 1 from public.closet_places place where place.id = public.closet_items.location_id and place.owner_id = (select auth.uid()))));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'closet_items' and policyname = 'closet_items_update_own') then
    create policy closet_items_update_own on public.closet_items for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()) and (location_id is null or exists (select 1 from public.closet_places place where place.id = public.closet_items.location_id and place.owner_id = (select auth.uid()))));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'closet_items' and policyname = 'closet_items_delete_own') then
    create policy closet_items_delete_own on public.closet_items for delete to authenticated using (owner_id = (select auth.uid()));
  end if;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('closet-photos', 'closet-photos', false, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/heic'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'closet_photos_select_own') then
    create policy closet_photos_select_own on storage.objects for select to authenticated using (bucket_id = 'closet-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'closet_photos_insert_own') then
    create policy closet_photos_insert_own on storage.objects for insert to authenticated with check (bucket_id = 'closet-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'closet_photos_update_own') then
    create policy closet_photos_update_own on storage.objects for update to authenticated using (bucket_id = 'closet-photos' and (storage.foldername(name))[1] = (select auth.uid())::text) with check (bucket_id = 'closet-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'closet_photos_delete_own') then
    create policy closet_photos_delete_own on storage.objects for delete to authenticated using (bucket_id = 'closet-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;
end $$;
