-- ════════════════════════════════════════════════════════════════════
-- FlipDrip database schema for Supabase.
-- Run once: Supabase dashboard → SQL Editor → New query → paste → Run.
-- Safe to re-run (it drops and recreates functions/policies, keeps data).
-- Then run catalog.sql and load the catalogue with: npm run catalog:push
-- Then run admin.sql (admin portal) and make the owner an admin: npm run admin:add -- owner@email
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

-- FlipDrip: real catalogue (imported from crepdogcrew.com by scripts/import_crepdog.py).
-- Run once in the Supabase SQL Editor, after setup.sql / razorpay.sql. Safe to re-run.
--
-- What it changes:
--   • product ids become bigint (the Shopify product ids, so re-imports keep the same ids)
--   • sizes become text labels ("UK 7", "UK 7 (EU 41)", "EU 41.5", "UK 1 (Kids)")
--   • each product keeps a per-size price list: sizes = [{"s": "UK 7", "p": 21999, "m": 32000, "ok": true}, ...]
--   • place_order() charges the price of the size picked and refuses sold-out sizes

-- ── Column types ──
alter table public.cart_items     drop constraint if exists cart_items_product_id_fkey;
alter table public.wishlist_items drop constraint if exists wishlist_items_product_id_fkey;
alter table public.order_items    drop constraint if exists order_items_product_id_fkey;

alter table public.products       alter column id type bigint;
alter table public.cart_items     alter column product_id type bigint, alter column size type text using size::text;
alter table public.wishlist_items alter column product_id type bigint;
alter table public.order_items    alter column product_id type bigint, alter column size type text using size::text;

alter table public.cart_items     add constraint cart_items_product_id_fkey     foreign key (product_id) references public.products (id);
alter table public.wishlist_items add constraint wishlist_items_product_id_fkey foreign key (product_id) references public.products (id);
alter table public.order_items    add constraint order_items_product_id_fkey    foreign key (product_id) references public.products (id);

-- ── Product details ──
alter table public.products
  add column if not exists line         text,
  add column if not exists description  text,
  add column if not exists gallery      text[] not null default '{}',
  add column if not exists sizes        jsonb  not null default '[]',
  add column if not exists source_url   text,
  add column if not exists published_at timestamptz;
create index if not exists products_active_idx on public.products (active);

-- The import script writes the catalogue with the service_role key.
grant select, insert, update on public.products to service_role;

-- ── Place order: price per size, from the database ──
create or replace function public.place_order(
  p_items jsonb,          -- [{ "product_id": 10517734031606, "size": "UK 9", "qty": 1 }, ...]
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
  it jsonb; pr public.products%rowtype; sz jsonb;
  v_qty int; v_size text; v_price int; v_lines jsonb := '[]'::jsonb;
begin
  if p_items is null or jsonb_array_length(p_items) = 0 then raise exception 'Cart is empty'; end if;
  if jsonb_array_length(p_items) > 30 then raise exception 'Too many items'; end if;
  if coalesce(p_ship_to ->> 'email', '') !~ '^\S+@\S+\.\S+$' then raise exception 'Valid email required'; end if;
  if coalesce(p_ship_to ->> 'pin', '') !~ '^\d{6}$' then raise exception 'Valid pincode required'; end if;

  for it in select * from jsonb_array_elements(p_items) loop
    select * into pr from public.products where id = (it ->> 'product_id')::bigint and active;
    if not found then raise exception 'Product % is not available', it ->> 'product_id'; end if;
    v_qty := (it ->> 'qty')::int;
    v_size := nullif(trim(coalesce(it ->> 'size', '')), '');
    if v_qty is null or v_qty not between 1 and 5 then raise exception 'Invalid quantity'; end if;
    if v_size is null then raise exception 'Pick a size for %', pr.name; end if;

    if jsonb_array_length(pr.sizes) > 0 then
      sz := null;
      select e.value into sz from jsonb_array_elements(pr.sizes) as e where e.value ->> 's' = v_size limit 1;
      if sz is null then raise exception '% is not available in %', pr.name, v_size; end if;
      if not coalesce((sz ->> 'ok')::boolean, false) then raise exception '% is sold out in %', pr.name, v_size; end if;
      v_price := (sz ->> 'p')::int;
    else
      if v_size ~ '^\d+(\.\d+)?$' and v_size::numeric = any (pr.sold_out) then raise exception '% is sold out in UK %', pr.name, v_size; end if;
      v_price := pr.price;
    end if;

    v_sub := v_sub + v_price * v_qty;
    v_lines := v_lines || jsonb_build_object('product_id', pr.id, 'name', pr.name, 'size', v_size, 'qty', v_qty, 'price', v_price);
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
  select v_id, (l ->> 'product_id')::bigint, l ->> 'name', l ->> 'size', (l ->> 'qty')::int, (l ->> 'price')::int
  from jsonb_array_elements(v_lines) l;

  if v_uid is not null then delete from public.cart_items where user_id = v_uid; end if;

  insert into public.activity_log (user_id, event, data)
  values (v_uid, 'order_placed', jsonb_build_object('order_id', v_id, 'total', v_total, 'items', jsonb_array_length(p_items)));

  return jsonb_build_object('id', v_id, 'subtotal', v_sub, 'discount', v_disc, 'shipping', v_ship, 'total', v_total, 'created_at', now());
end $$;

revoke all on function public.place_order(jsonb, jsonb, text, text) from public;
grant execute on function public.place_order(jsonb, jsonb, text, text) to anon, authenticated;
