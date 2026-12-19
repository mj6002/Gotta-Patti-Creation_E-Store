create table if not exists public.gpc_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id text primary key,
  name text not null,
  description text not null default '',
  category text not null,
  price numeric(12, 2) check (price is null or price >= 0),
  stock integer check (stock is null or stock >= 0),
  image_url text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.store_settings (
  id text primary key check (id = 'catalog'),
  catalog_initialized boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into public.store_settings (id, catalog_initialized)
values ('catalog', false)
on conflict (id) do nothing;

create or replace function public.gpc_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.gpc_admins
    where user_id = (select auth.uid())
  );
$$;

create or replace function public.gpc_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists gpc_products_updated_at on public.products;
create trigger gpc_products_updated_at
before update on public.products
for each row execute function public.gpc_touch_updated_at();

drop trigger if exists gpc_store_settings_updated_at on public.store_settings;
create trigger gpc_store_settings_updated_at
before update on public.store_settings
for each row execute function public.gpc_touch_updated_at();

alter table public.gpc_admins enable row level security;
alter table public.products enable row level security;
alter table public.store_settings enable row level security;

drop policy if exists "Public can read published products" on public.products;
create policy "Public can read published products"
on public.products for select
using (active = true);

drop policy if exists "Admins can manage products" on public.products;
create policy "Admins can manage products"
on public.products for all
using (public.gpc_is_admin())
with check (public.gpc_is_admin());

drop policy if exists "Public can read catalog setting" on public.store_settings;
create policy "Public can read catalog setting"
on public.store_settings for select
using (true);

drop policy if exists "Admins can manage catalog setting" on public.store_settings;
create policy "Admins can manage catalog setting"
on public.store_settings for all
using (public.gpc_is_admin())
with check (public.gpc_is_admin());

grant usage on schema public to anon, authenticated;
grant select on public.products, public.store_settings to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant insert, update on public.store_settings to authenticated;
grant execute on function public.gpc_is_admin() to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'gpc-product-images',
  'gpc-product-images',
  true,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view product images" on storage.objects;
create policy "Public can view product images"
on storage.objects for select
using (bucket_id = 'gpc-product-images');

drop policy if exists "Admins can upload product images" on storage.objects;
create policy "Admins can upload product images"
on storage.objects for insert
with check (bucket_id = 'gpc-product-images' and public.gpc_is_admin());

drop policy if exists "Admins can update product images" on storage.objects;
create policy "Admins can update product images"
on storage.objects for update
using (bucket_id = 'gpc-product-images' and public.gpc_is_admin())
with check (bucket_id = 'gpc-product-images' and public.gpc_is_admin());

drop policy if exists "Admins can delete product images" on storage.objects;
create policy "Admins can delete product images"
on storage.objects for delete
using (bucket_id = 'gpc-product-images' and public.gpc_is_admin());