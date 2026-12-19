-- Silvera: выполните целиком в Supabase → SQL Editor

create table if not exists public.products (
  id          uuid primary key default gen_random_uuid(),
  category    text not null,
  name_ru     text not null,
  name_en     text,
  desc_ru     text,
  desc_en     text,
  price       numeric,
  images      text[] not null default '{}',
  published   boolean not null default true,
  created_at  timestamptz not null default now()
);

alter table public.products enable row level security;

-- Посетители видят только опубликованные товары
create policy "public read published" on public.products
  for select using (published = true);

-- Админ (только этот email) может всё
create policy "admin all" on public.products
  for all to authenticated
  using ((auth.jwt() ->> 'email') = '3535@silvera.admin')
  with check ((auth.jwt() ->> 'email') = '3535@silvera.admin');

-- Хранилище для фотографий
insert into storage.buckets (id, name, public)
values ('products', 'products', true)
on conflict (id) do nothing;

create policy "public read images" on storage.objects
  for select using (bucket_id = 'products');

create policy "admin upload images" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'products' and (auth.jwt() ->> 'email') = '3535@silvera.admin');

create policy "admin delete images" on storage.objects
  for delete to authenticated
  using (bucket_id = 'products' and (auth.jwt() ->> 'email') = '3535@silvera.admin');
