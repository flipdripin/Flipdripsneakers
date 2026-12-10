-- ════════════════════════════════════════════════════════════════════
-- FlipDrip database schema for Supabase.
-- Run once: Supabase dashboard → SQL Editor → New query → paste → Run.
-- Safe to re-run (it drops and recreates functions/policies, keeps data).
-- After it, run supabase/seed_products.sql to load the catalogue.
-- ════════════════════════════════════════════════════════════════════

-- ── Products: the price list the database trusts when an order is placed ──
create table if not exists public.products (
  id          int primary key,
  slug        text unique not null,
  name        text not null,
  brand       text not null,
  category    text not null,
  colorway    text,
  price       int  not null check (price >= 0),   -- rupees
  mrp         int  not null check (mrp >= 0),
  image       text,
  tags        text[] not null default '{}',
  sold_out    numeric[] not null default '{}',     -- UK sizes out of stock
  active      boolean not null default true,
  updated_at  timestamptz not null default now()
);

-- ── Profiles: one row for every account (created by the trigger below) ──
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  full_name   text,
  phone       text,
  shoe_size   numeric default 9,
  prefs       jsonb not null default '{"drops": true, "restock": true, "sms": false}',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  last_seen_at timestamptz
);

create table if not exists public.addresses (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  label       text not null default 'Home',
  line1       text not null,
  line2       text,
  city        text not null,
  state       text,
  pin         text not null check (pin ~ '^\d{6}$'),
  is_default  boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists addresses_user_idx on public.addresses (user_id);

create table if not exists public.cart_items (
  user_id     uuid not null references auth.users (id) on delete cascade,
  product_id  int  not null references public.products (id),
  size        numeric not null,
  qty         int  not null check (qty between 1 and 5),
  updated_at  timestamptz not null default now(),
  primary key (user_id, product_id, size)
);

create table if not exists public.wishlist_items (
  user_id     uuid not null references auth.users (id) on delete cascade,
  product_id  int  not null references public.products (id),
  created_at  timestamptz not null default now(),
  primary key (user_id, product_id)
);

create table if not exists public.orders (
  id            text primary key,
  user_id       uuid references auth.users (id) on delete set null,  -- null = guest checkout
  email         text not null,
  phone         text,
  ship_to       jsonb not null,
  payment_method text not null,
  subtotal      int not null,
  discount      int not null default 0,
  shipping      int not null default 0,
  total         int not null,
  promo_code    text,
  status        text not null default 'Placed'
                check (status in ('Placed', 'Legit check', 'Shipped', 'Delivered', 'Cancelled')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists orders_user_idx on public.orders (user_id, created_at desc);

create table if not exists public.order_items (
  id          bigint generated always as identity primary key,
  order_id    text not null references public.orders (id) on delete cascade,
  product_id  int  not null references public.products (id),
  name        text not null,          -- snapshot at time of order
  size        numeric not null,
  qty         int not null check (qty between 1 and 5),
  unit_price  int not null
);
create index if not exists order_items_order_idx on public.order_items (order_id);

create table if not exists public.newsletter_subscribers (
  email       text primary key,
  user_id     uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now()
);

create table if not exists public.support_messages (
  id          bigint generated always as identity primary key,
  user_id     uuid references auth.users (id) on delete set null,
  name        text,
  email       text not null,
  message     text not null check (length(message) <= 4000),
  created_at  timestamptz not null default now()
);

-- ── Activity log: everything people do on the site ──
create table if not exists public.activity_log (
  id          bigint generated always as identity primary key,
  user_id     uuid references auth.users (id) on delete set null,
  session_id  text,                   -- anonymous browser id, links guest activity
  event       text not null check (length(event) <= 60),
  path        text,
  data        jsonb not null default '{}',
  created_at  timestamptz not null default now()
);
create index if not exists activity_user_idx  on public.activity_log (user_id, created_at desc);
create index if not exists activity_event_idx on public.activity_log (event, created_at desc);

-- ════════════════════ Triggers ════════════════════

-- Every new account (email sign-up, Google, etc.) gets a profile row.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  insert into public.activity_log (user_id, event, data)
  values (new.id, 'account_created', jsonb_build_object('email', new.email));
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill profiles for any accounts created before this script ran.
insert into public.profiles (id, email, full_name)
select u.id, u.email, coalesce(u.raw_user_meta_data ->> 'full_name', split_part(u.email, '@', 1))
from auth.users u
on conflict (id) do nothing;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
drop trigger if exists orders_touch on public.orders;
create trigger orders_touch before update on public.orders for each row execute function public.touch_updated_at();

-- Only one default address per user.
create or replace function public.single_default_address()
returns trigger language plpgsql as $$
begin
  if new.is_default then
    update public.addresses set is_default = false
    where user_id = new.user_id and id <> new.id and is_default;
  end if;
  return new;
end $$;
drop trigger if exists addresses_single_default on public.addresses;
create trigger addresses_single_default after insert or update of is_default on public.addresses
  for each row when (new.is_default) execute function public.single_default_address();

-- ════════════════════ Place order (prices come from the DB, not the browser) ════════════════════
create or replace function public.place_order(
  p_items jsonb,          -- [{ "product_id": 12, "size": 9, "qty": 1 }, ...]
  p_ship_to jsonb,        -- { name, phone, email, line1, line2, city, state, pin }
  p_payment text,
  p_promo text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_id text := 'FD' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
  v_uid uuid := auth.uid();
  v_sub int := 0; v_disc int := 0; v_ship int := 0; v_total int;
  v_promo text := nullif(upper(trim(coalesce(p_promo, ''))), '');
  it jsonb; pr public.products%rowtype; v_qty int; v_size numeric;
begin
  if p_items is null or jsonb_array_length(p_items) = 0 then raise exception 'Cart is empty'; end if;
  if jsonb_array_length(p_items) > 30 then raise exception 'Too many items'; end if;
  if coalesce(p_ship_to ->> 'email', '') !~ '^\S+@\S+\.\S+$' then raise exception 'Valid email required'; end if;
  if coalesce(p_ship_to ->> 'pin', '') !~ '^\d{6}$' then raise exception 'Valid pincode required'; end if;

  -- price check
  for it in select * from jsonb_array_elements(p_items) loop
    select * into pr from public.products where id = (it ->> 'product_id')::int and active;
    if not found then raise exception 'Product % is not available', it ->> 'product_id'; end if;
    v_qty := (it ->> 'qty')::int; v_size := (it ->> 'size')::numeric;
    if v_qty not between 1 and 5 then raise exception 'Invalid quantity'; end if;
    if v_size = any (pr.sold_out) then raise exception '% is sold out in UK %', pr.name, v_size; end if;
    v_sub := v_sub + pr.price * v_qty;
  end loop;

  if v_promo = 'KICK10' then v_disc := round(v_sub * 0.10);
  elsif v_promo = 'VAULT500' and v_sub >= 10000 then v_disc := 500;
  elsif v_promo is not null and v_promo not in ('KICK10', 'VAULT500') then v_promo := null;
  end if;
  v_ship := case when v_sub >= 5000 then 0 else 199 end;
  v_total := greatest(v_sub - v_disc + v_ship, 0);

  insert into public.orders (id, user_id, email, phone, ship_to, payment_method, subtotal, discount, shipping, total, promo_code)
  values (v_id, v_uid, p_ship_to ->> 'email', p_ship_to ->> 'phone', p_ship_to, left(p_payment, 60), v_sub, v_disc, v_ship, v_total, v_promo);

  insert into public.order_items (order_id, product_id, name, size, qty, unit_price)
  select v_id, p.id, p.name, (i ->> 'size')::numeric, (i ->> 'qty')::int, p.price
  from jsonb_array_elements(p_items) i join public.products p on p.id = (i ->> 'product_id')::int;

  if v_uid is not null then delete from public.cart_items where user_id = v_uid; end if;

  insert into public.activity_log (user_id, event, data)
  values (v_uid, 'order_placed', jsonb_build_object('order_id', v_id, 'total', v_total, 'items', jsonb_array_length(p_items)));

  return jsonb_build_object('id', v_id, 'subtotal', v_sub, 'discount', v_disc, 'shipping', v_ship, 'total', v_total, 'created_at', now());
end $$;

revoke all on function public.place_order(jsonb, jsonb, text, text) from public;
grant execute on function public.place_order(jsonb, jsonb, text, text) to anon, authenticated;

-- ════════════════════ Row-level security ════════════════════
alter table public.products               enable row level security;
alter table public.profiles               enable row level security;
alter table public.addresses              enable row level security;
alter table public.cart_items             enable row level security;
alter table public.wishlist_items         enable row level security;
alter table public.orders                 enable row level security;
alter table public.order_items            enable row level security;
alter table public.newsletter_subscribers enable row level security;
alter table public.support_messages       enable row level security;
alter table public.activity_log           enable row level security;

do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public'
    and tablename in ('products','profiles','addresses','cart_items','wishlist_items','orders','order_items','newsletter_subscribers','support_messages','activity_log')
  loop execute format('drop policy %I on public.%I', r.policyname, r.tablename); end loop;
end $$;

-- Catalogue: anyone can read. Only you (dashboard / service role) can change it.
create policy "products readable" on public.products for select using (true);

-- Own rows only.
create policy "own profile read"   on public.profiles for select to authenticated using (id = auth.uid());
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "own addresses" on public.addresses for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own cart"      on public.cart_items for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own wishlist"  on public.wishlist_items for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Orders are only created through place_order(); customers can read their own.
create policy "own orders read" on public.orders for select to authenticated using (user_id = auth.uid());
create policy "own order items read" on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));

-- Write-only for visitors (nobody can read these back from the site; you see them in the dashboard).
create policy "subscribe" on public.newsletter_subscribers for insert to anon, authenticated
  with check (user_id is null or user_id = auth.uid());
create policy "send message" on public.support_messages for insert to anon, authenticated
  with check (user_id is null or user_id = auth.uid());
create policy "log activity" on public.activity_log for insert to anon, authenticated
  with check ((user_id is null or user_id = auth.uid()) and pg_column_size(data) < 4000);

-- Table privileges (RLS above still applies).
grant select on public.products to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.addresses, public.cart_items, public.wishlist_items to authenticated;
grant select on public.orders, public.order_items to authenticated;
grant insert on public.newsletter_subscribers, public.support_messages, public.activity_log to anon, authenticated;

-- Generated by scripts/seed-sql.mjs from src/data/products.js. Safe to re-run.
insert into public.products (id, slug, name, brand, category, colorway, price, mrp, image, tags, sold_out) values
(1, 'air-force-1-07-triple-white', 'Air Force 1 ’07 Triple White', 'Nike', 'Lifestyle', 'White / White', 8495, 9695, '1600269452121-4f2416e55c28', array['bestseller','instant']::text[], array[]::numeric[]),
(2, 'air-force-1-low-wheat', 'Air Force 1 Low Wheat', 'Nike', 'Lifestyle', 'Wheat / Flax / Gum', 11495, 12995, '1549298916-b41d501d3772', array['new']::text[], array[]::numeric[]),
(3, 'air-force-1-low-black-utility', 'Air Force 1 Low Black Utility', 'Nike', 'Lifestyle', 'Black / White', 9695, 10795, '1543508282-6319a3e2621f', array[]::text[], array[]::numeric[]),
(4, 'air-force-1-shadow-pastel', 'Air Force 1 Shadow Pastel', 'Nike', 'Lifestyle', 'Pale Ivory / Pastel Multi', 10295, 11895, '1595950653106-6c9ebd614d3a', array['new']::text[], array[10,11,12]::numeric[]),
(5, 'air-force-1-mid-07-white', 'Air Force 1 Mid ’07 White', 'Nike', 'Hi-Tops', 'White / White', 10795, 10795, '1512374382149-233c42b6a83b', array[]::text[], array[]::numeric[]),
(6, 'air-max-1-bright-crimson', 'Air Max 1 Bright Crimson', 'Nike', 'Lifestyle', 'Summit White / Bright Crimson', 12995, 14995, '1600185365926-3a2ce3cdb9eb', array['bestseller']::text[], array[]::numeric[]),
(7, 'air-max-sc-crimson-tint', 'Air Max SC Crimson Tint', 'Nike', 'Running', 'White / Crimson Tint', 6995, 7495, '1600185365483-26d7a4cc7519', array['instant']::text[], array[]::numeric[]),
(8, 'free-rn-flyknit-university-red', 'Free RN Flyknit University Red', 'Nike', 'Running', 'University Red / White', 9995, 11995, '1542291026-7eec264c27ff', array['bestseller']::text[], array[]::numeric[]),
(9, 'superrep-go-volt', 'SuperRep Go Volt', 'Nike', 'Training', 'Volt / Black', 7495, 9695, '1606107557195-0e29a4b5b4aa', array['new']::text[], array[]::numeric[]),
(10, 'zoom-fly-smoke-grey', 'Zoom Fly Smoke Grey', 'Nike', 'Running', 'Smoke Grey / Black', 13995, 15995, '1491553895911-0055eca6402d', array[]::text[], array[]::numeric[]),
(11, 'kyrie-7-black-white', 'Kyrie 7 Black White', 'Nike', 'Basketball', 'Black / White', 11995, 13995, '1605348532760-6753d2c43329', array[]::text[], array[]::numeric[]),
(12, 'air-jordan-1-high-panda', 'Air Jordan 1 High Panda', 'Jordan', 'Hi-Tops', 'Black / White', 18995, 22995, '1787461361732-b147a1a2d886', array['hype','bestseller']::text[], array[6,6.5,11]::numeric[]),
(13, 'air-jordan-1-low-gym-red', 'Air Jordan 1 Low Gym Red', 'Jordan', 'Basketball', 'White / Gym Red / Black', 10995, 11495, '1656944227421-416b1d2186c9', array['bestseller','instant']::text[], array[]::numeric[]),
(14, 'air-jordan-1-low-bred-toe', 'Air Jordan 1 Low Bred Toe', 'Jordan', 'Basketball', 'Black / Gym Red / White', 12495, 14995, '1552346154-21d32810aba3', array['hype']::text[], array[7.5,12]::numeric[]),
(15, 'air-jordan-1-low-shattered-backboard', 'Air Jordan 1 Low Shattered Backboard', 'Jordan', 'Lifestyle', 'Black / Starfish / White', 13995, 16995, '1556906781-9a412961c28c', array['new','hype']::text[], array[6,12]::numeric[]),
(16, 'adidas-samba-og-cloud-white-gum', 'Samba OG Cloud White Gum', 'Adidas', 'Lifestyle', 'Cloud White / Core Black / Gum', 10999, 10999, '1718220095476-7916e897fc55', array['bestseller','instant']::text[], array[]::numeric[]),
(17, 'adidas-handball-spezial-earth-brown', 'Handball Spezial Earth Brown', 'Adidas', 'Lifestyle', 'Earth Brown / Cream / Gum', 9999, 10999, '1774200449073-14837773dcf2', array['new']::text[], array[]::numeric[]),
(18, 'adidas-superstar-cloud-white-core-black', 'Superstar Cloud White Core Black', 'Adidas', 'Lifestyle', 'Cloud White / Core Black', 8999, 9999, '1593287073863-c992914cb3e3', array['bestseller']::text[], array[]::numeric[]),
(19, 'adidas-top-ten-hi-white-black', 'Top Ten Hi White Black', 'Adidas', 'Hi-Tops', 'Cloud White / Core Black', 9499, 11999, '1651013691313-81b822df0044', array[]::text[], array[]::numeric[]),
(20, 'adidas-gazelle-indoor-mint-pink', 'Gazelle Indoor Mint Pink', 'Adidas', 'Lifestyle', 'Mint / Semi Pink / Gum', 10999, 11999, '1725900351486-f342d4743c1b', array['new']::text[], array[]::numeric[]),
(21, 'adidas-adizero-blue-rush', 'Adizero Blue Rush', 'Adidas', 'Running', 'Blue Rush / Solar Red', 11999, 14999, '1691067951700-138ca8f4841f', array['instant']::text[], array[]::numeric[]),
(22, 'adidas-superstar-collegiate-navy', 'Superstar Collegiate Navy', 'Adidas', 'Lifestyle', 'Cloud White / Collegiate Navy', 8999, 8999, '1711719745936-ff93f602246e', array[]::text[], array[]::numeric[]),
(23, 'new-balance-574-grey-day', '574 Grey Day', 'New Balance', 'Retro Runner', 'Grey / White', 8999, 9999, '1621315271772-28b1f3a5df87', array['bestseller','instant']::text[], array[]::numeric[]),
(24, 'new-balance-247-olive-surplus', '247 Olive Surplus', 'New Balance', 'Retro Runner', 'Olive / Navy', 7999, 9999, '1539185441755-769473a23570', array[]::text[], array[]::numeric[]),
(25, 'new-balance-2002r-grey-purple', '2002R Grey Purple', 'New Balance', 'Retro Runner', 'Rain Cloud / Purple', 14999, 16999, '1667453799963-5509cd48986a', array['new']::text[], array[]::numeric[]),
(26, 'new-balance-327-pink-moonbeam', '327 Pink Moonbeam', 'New Balance', 'Retro Runner', 'Moonbeam / Pink Haze', 9999, 10999, '1551107696-a4b0c5a0d9a2', array[]::text[], array[]::numeric[]),
(27, 'new-balance-9060-rain-cloud-red', '9060 Rain Cloud Red', 'New Balance', 'Retro Runner', 'Rain Cloud / Team Red', 16999, 17999, '1610630879511-3f6a23c19a02', array['hype']::text[], array[]::numeric[]),
(28, 'new-balance-2002r-teal-sea-salt', '2002R Teal Sea Salt', 'New Balance', 'Retro Runner', 'Vintage Teal / Sea Salt', 14999, 14999, '1628429437853-40ec8ebe3386', array['new']::text[], array[]::numeric[]),
(29, 'puma-smash-v2-leather-white', 'Smash v2 Leather White', 'Puma', 'Lifestyle', 'Puma White / Puma White', 4499, 5999, '1608231387042-66d1773070a5', array['instant']::text[], array[]::numeric[]),
(30, 'puma-rs-x-peach-cream', 'RS-X Peach Cream', 'Puma', 'Retro Runner', 'Peach / Cream / White', 8999, 10999, '1608667508764-33cf0726b13a', array[]::text[], array[]::numeric[]),
(31, 'vans-old-skool-burgundy', 'Old Skool Burgundy', 'Vans', 'Lifestyle', 'Port Royale / True White', 5999, 6499, '1525966222134-fcfa99b8ae77', array['bestseller']::text[], array[]::numeric[]),
(32, 'air-jordan-1-retro-high-off-white-chicago', 'Air Jordan 1 Retro High Off-White Chicago', 'Jordan', 'Hi-Tops', 'White / Varsity Red / Black', 249995, 249995, '1695748966450-3abe5c25b481', array['hype','bestseller']::text[], array[6,6.5,12]::numeric[]),
(33, 'air-jordan-1-mid-smoke-grey', 'Air Jordan 1 Mid Smoke Grey', 'Jordan', 'Hi-Tops', 'Light Smoke Grey / Black / White', 11995, 12995, '1771445653477-8af04719436e', array['instant']::text[], array[]::numeric[]),
(34, 'air-jordan-1-high-black-toe', 'Air Jordan 1 High Black Toe', 'Jordan', 'Hi-Tops', 'Black / White / Varsity Red', 27995, 31995, '1597045566677-8cf032ed6634', array['hype','new']::text[], array[7,11]::numeric[]),
(35, 'air-jordan-1-high-fire-red-cement', 'Air Jordan 1 High Fire Red Cement', 'Jordan', 'Hi-Tops', 'Fire Red / Cement Grey / Black', 21995, 24995, '1663856548834-3b5814f6dc11', array['new']::text[], array[]::numeric[]),
(36, 'air-jordan-1-high-lost-found', 'Air Jordan 1 High Lost & Found', 'Jordan', 'Hi-Tops', 'Varsity Red / Sail / Black', 29995, 34995, '1695697104675-429f5fcdede6', array['hype','bestseller']::text[], array[6,12]::numeric[]),
(37, 'air-jordan-1-high-taxi', 'Air Jordan 1 High Taxi', 'Jordan', 'Hi-Tops', 'Taxi / Black / Sail', 17995, 19995, '1661324257527-ce9379163e1b', array['instant']::text[], array[]::numeric[]),
(38, 'air-jordan-1-mid-sail-gym-red', 'Air Jordan 1 Mid Sail Gym Red', 'Jordan', 'Basketball', 'Sail / Gym Red / Black', 12495, 12995, '1686931463322-916e93213d86', array['instant']::text[], array[]::numeric[]),
(39, 'air-jordan-1-high-fearless', 'Air Jordan 1 High Fearless', 'Jordan', 'Hi-Tops', 'University Red / Blue / White', 24995, 29995, '1657801566558-23dcdee5a7b5', array['new','hype']::text[], array[6.5,10.5]::numeric[]),
(40, 'dunk-low-black-white', 'Dunk Low Black White', 'Nike', 'Lifestyle', 'Black / White', 9695, 10795, '1696954895451-701b481056d8', array['bestseller','instant']::text[], array[]::numeric[]),
(41, 'dunk-low-orange-pearl', 'Dunk Low Orange Pearl', 'Nike', 'Lifestyle', 'Orange / Worn Blue / Sail', 10295, 11895, '1692620334820-355161f652a8', array['new']::text[], array[]::numeric[]),
(42, 'sb-dunk-low-multicolour', 'SB Dunk Low Multicolour', 'Nike', 'Lifestyle', 'Teal / Gold / Black', 15995, 18995, '1605771943938-9bce3f19dbc7', array['hype','new']::text[], array[6,12]::numeric[]),
(43, 'dunk-low-grey-fog', 'Dunk Low Grey Fog', 'Nike', 'Lifestyle', 'Grey Fog / White', 9695, 9695, '1623684225794-a8f1f5037f5c', array['bestseller','instant']::text[], array[]::numeric[]),
(44, 'dunk-high-sunset-pulse', 'Dunk High Sunset Pulse', 'Nike', 'Hi-Tops', 'Sail / Sunset Pulse / Black', 11495, 12995, '1584735175315-9d5df23860e6', array[]::text[], array[]::numeric[]),
(45, 'sb-dunk-low-orange-suede', 'SB Dunk Low Orange Suede', 'Nike', 'Lifestyle', 'Safety Orange / Gum', 13995, 15995, '1679111513962-762e14317937', array['new']::text[], array[]::numeric[]),
(46, 'blazer-low-77-sail', 'Blazer Low ’77 Sail', 'Nike', 'Lifestyle', 'Sail / Light Bone', 7495, 8295, '1750929471162-c8b9a7e3613b', array['instant']::text[], array[]::numeric[]),
(47, 'dunk-high-game-royal', 'Dunk High Game Royal', 'Nike', 'Hi-Tops', 'Game Royal / White', 11995, 12995, '1615451210353-cbcf249f392a', array[]::text[], array[]::numeric[]),
(48, 'sb-dunk-low-orange-teal', 'SB Dunk Low Orange Teal', 'Nike', 'Lifestyle', 'Pale Teal / Safety Orange', 16995, 19995, '1692620334814-9ebda2153f49', array['hype']::text[], array[7,7.5]::numeric[]),
(49, 'dunk-low-mint-jade', 'Dunk Low Mint Jade', 'Nike', 'Lifestyle', 'Mint Foam / Jade', 9995, 10795, '1692482386532-7a3c6a051144', array['new']::text[], array[]::numeric[]),
(50, 'dunk-low-chile-red', 'Dunk Low Chile Red', 'Nike', 'Lifestyle', 'Chile Red / Black', 10295, 10795, '1592962879424-fab5e296b7d9', array['bestseller']::text[], array[]::numeric[]),
(51, 'dunk-low-cacao-wow', 'Dunk Low Cacao Wow', 'Nike', 'Lifestyle', 'Cacao Wow / Sail', 10795, 11895, '1693115297088-bf53ff941cd9', array['bestseller','instant']::text[], array[]::numeric[]),
(52, 'new-balance-480-white-black', '480 White Black', 'New Balance', 'Lifestyle', 'White / Black', 8999, 9999, '1582076197780-20fab84bc271', array['new','instant']::text[], array[]::numeric[]),
(53, 'new-balance-fresh-foam-880-white-gold', 'Fresh Foam 880 White Gold', 'New Balance', 'Running', 'White / Gold / Grey', 13999, 15999, '1714158508782-dc8393449f7c', array[]::text[], array[]::numeric[]),
(54, 'new-balance-327-vintage-orange', '327 Vintage Orange', 'New Balance', 'Retro Runner', 'Vintage Orange / Sea Salt', 9999, 10999, '1593169158019-e33d5a325c4c', array['bestseller']::text[], array[]::numeric[]),
(55, 'new-balance-237-grey-sky', '237 Grey Sky', 'New Balance', 'Retro Runner', 'Rain Cloud / Sky Blue', 7999, 8999, '1542272604-78d13c1f741a', array['instant']::text[], array[]::numeric[]),
(56, 'new-balance-574-lilac-glow', '574 Lilac Glow', 'New Balance', 'Retro Runner', 'Lilac / Sea Salt', 8499, 9999, '1662569147974-e1d38128cc02', array['new']::text[], array[]::numeric[]),
(57, 'new-balance-fresh-foam-hierro-black', 'Fresh Foam Hierro Black', 'New Balance', 'Running', 'Black / Gum', 12999, 14999, '1738951878885-407c329b80eb', array[]::text[], array[]::numeric[]),
(58, 'puma-cali-dream-pastel', 'Cali Dream Pastel', 'Puma', 'Lifestyle', 'White / Pastel Multi', 7999, 8999, '1680204101400-aeac783c9d87', array['new']::text[], array[]::numeric[]),
(59, 'puma-court-classic-white-gold', 'Court Classic White Gold', 'Puma', 'Lifestyle', 'White / Gold', 5999, 6999, '1715003132895-b10a23d3c90f', array['instant']::text[], array[]::numeric[]),
(60, 'puma-rider-fv-pink-black', 'Rider FV Pink Black', 'Puma', 'Retro Runner', 'White / Pink / Black', 7499, 8999, '1604868189265-219ba7bf7ea3', array['new']::text[], array[]::numeric[]),
(61, 'puma-rs-z-grey-navy', 'RS-Z Grey Navy', 'Puma', 'Retro Runner', 'Grey Violet / Peacoat', 8999, 10999, '1715773150368-55945728385a', array[]::text[], array[]::numeric[]),
(62, 'puma-suede-classic-burgundy', 'Suede Classic Burgundy', 'Puma', 'Lifestyle', 'Burgundy / White', 6499, 7499, '1626298038175-e9f383124e1f', array['bestseller','instant']::text[], array[]::numeric[]),
(63, 'puma-suede-classic-navy', 'Suede Classic Navy', 'Puma', 'Lifestyle', 'Peacoat / White', 6499, 7499, '1545289414-1c3cb1c06238', array['instant']::text[], array[]::numeric[]),
(64, 'puma-r78-navy-lime', 'R78 Navy Lime', 'Puma', 'Running', 'Peacoat / Lime / Grey', 5999, 7999, '1715692965448-770874c71e7c', array[]::text[], array[]::numeric[]),
(65, 'puma-future-rider-white-red', 'Future Rider White Red', 'Puma', 'Retro Runner', 'White / High Risk Red', 7999, 8999, '1676379748664-86dc37244f6b', array['bestseller']::text[], array[]::numeric[]),
(66, 'puma-suede-classic-grey', 'Suede Classic Grey', 'Puma', 'Lifestyle', 'Steeple Grey / White', 6499, 6999, '1680254418556-3980c19d4304', array[]::text[], array[]::numeric[])
on conflict (id) do update set
  slug = excluded.slug, name = excluded.name, brand = excluded.brand, category = excluded.category,
  colorway = excluded.colorway, price = excluded.price, mrp = excluded.mrp, image = excluded.image,
  tags = excluded.tags, sold_out = excluded.sold_out, active = true, updated_at = now();
-- FlipDrip × Razorpay. Run once in Supabase → SQL Editor. Safe to re-run.
-- Adds payment tracking to orders. Orders start as "Awaiting payment" and only the
-- server (Vercel functions with the service_role key) can mark them paid.

alter table public.orders add column if not exists payment_status text not null default 'unpaid';
alter table public.orders add column if not exists amount_due_now int;          -- rupees charged online (total, or 50% for partial COD)
alter table public.orders add column if not exists amount_paid int not null default 0;
alter table public.orders add column if not exists razorpay_order_id text;
alter table public.orders add column if not exists razorpay_payment_id text;
alter table public.orders add column if not exists paid_at timestamptz;

alter table public.orders drop constraint if exists orders_payment_status_check;
alter table public.orders add constraint orders_payment_status_check
  check (payment_status in ('unpaid', 'paid', 'advance_paid', 'failed', 'refunded'));

alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('Awaiting payment', 'Placed', 'Legit check', 'Shipped', 'Delivered', 'Cancelled'));
alter table public.orders alter column status set default 'Awaiting payment';

create unique index if not exists orders_razorpay_order_idx on public.orders (razorpay_order_id) where razorpay_order_id is not null;
create unique index if not exists orders_razorpay_payment_idx on public.orders (razorpay_payment_id) where razorpay_payment_id is not null;

-- Customers can read their orders but never write payment columns: there is no
-- insert/update policy for them on orders, and place_order() leaves these at defaults.

-- The payment server (Vercel functions, service_role key) reads order totals and marks orders paid.
-- Newer Supabase projects don't grant table access to service_role automatically, so grant it here.
grant usage on schema public to service_role;
grant select, update on public.orders to service_role;
grant select on public.order_items, public.products to service_role;
grant insert on public.activity_log to service_role;
