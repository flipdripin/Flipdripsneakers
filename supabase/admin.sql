-- ════════════════════════════════════════════════════════════════════
-- FlipDrip admin portal. Run once in Supabase → SQL Editor, after catalog.sql. Safe to re-run.
--
-- Who is an admin: the rows of public.admins. Nobody is an admin until you add yourself:
--   1. Sign up / sign in on the website with the owner's email (and confirm it).
--   2. Run:  npm run admin:add -- owner@example.com      (or the insert at the very bottom)
-- After that, that account opens /admin and can add more admins from Settings.
--
-- Everything is enforced here in the database (row level security), not just hidden in the UI:
-- a normal customer who opens /admin gets nothing back and cannot change anything.
-- ════════════════════════════════════════════════════════════════════

-- ── Admins ──
create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  email      text,
  added_at   timestamptz not null default now()
);
alter table public.admins enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ── Store settings (announcement bar, shipping) ──
create table if not exists public.settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.settings enable row level security;
insert into public.settings (key, value) values
  ('announcements', '["100% authentic, 9-step legit check", "Free shipping over ₹5,000", "Use code KICK10 for 10% off", "Delivery across India in 15–25 days", "Partial COD: 50% advance, rest on delivery"]'),
  ('free_shipping_over', '5000'),
  ('shipping_fee', '199')
on conflict (key) do nothing;

-- ── Promo codes (were hard-coded) ──
create table if not exists public.promo_codes (
  code         text primary key check (code = upper(code) and code ~ '^[A-Z0-9_-]{3,30}$'),
  label        text not null default '',
  kind         text not null check (kind in ('percent', 'flat')),
  value        int  not null check (value > 0),
  max_discount int  check (max_discount > 0),          -- cap for percent codes (rupees), optional
  min_subtotal int  not null default 0 check (min_subtotal >= 0),
  usage_limit  int  check (usage_limit > 0),           -- paid orders allowed with this code, optional
  starts_at    timestamptz,
  ends_at      timestamptz,
  active       boolean not null default true,
  created_at   timestamptz not null default now()
);
alter table public.promo_codes enable row level security;
alter table public.promo_codes drop constraint if exists promo_percent_max;
alter table public.promo_codes add constraint promo_percent_max check (kind <> 'percent' or value <= 90);
insert into public.promo_codes (code, label, kind, value, min_subtotal) values
  ('KICK10', '10% off your order', 'percent', 10, 0),
  ('VAULT500', '₹500 off orders over ₹10,000', 'flat', 500, 10000)
on conflict (code) do nothing;

-- ── Orders: shipping details the admin fills in ──
alter table public.orders
  add column if not exists courier         text,
  add column if not exists tracking_number text,
  add column if not exists admin_note      text;

-- ── Products: ids for new products, and protection from the CrepDog re-import ──
create sequence if not exists public.products_admin_id_seq start with 900000000000001;
alter table public.products alter column id set default nextval('public.products_admin_id_seq');
-- locked = edited in the admin portal; `npm run catalog:push` will not overwrite or hide it.
alter table public.products add column if not exists locked boolean not null default false;
alter table public.products add column if not exists created_at timestamptz not null default now();

-- Deleting a product also removes it from carts and wishlists. Products that were ever
-- ordered cannot be deleted (order history keeps them); hide them instead.
alter table public.cart_items     drop constraint if exists cart_items_product_id_fkey;
alter table public.wishlist_items drop constraint if exists wishlist_items_product_id_fkey;
alter table public.cart_items     add constraint cart_items_product_id_fkey     foreign key (product_id) references public.products (id) on delete cascade;
alter table public.wishlist_items add constraint wishlist_items_product_id_fkey foreign key (product_id) references public.products (id) on delete cascade;

-- ════════════════════ Policies ════════════════════
do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public' and policyname like 'admin %'
  loop execute format('drop policy %I on public.%I', r.policyname, r.tablename); end loop;
  for r in select policyname, tablename from pg_policies where schemaname = 'public' and tablename = 'settings'
  loop execute format('drop policy %I on public.%I', r.policyname, r.tablename); end loop;
end $$;

create policy "settings readable" on public.settings for select using (true);

create policy "admin products"   on public.products    for all    to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin orders"     on public.orders      for select to authenticated using (public.is_admin());
create policy "admin orders upd" on public.orders      for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin items"      on public.order_items for select to authenticated using (public.is_admin());
create policy "admin profiles"   on public.profiles    for select to authenticated using (public.is_admin());
create policy "admin addresses"  on public.addresses   for select to authenticated using (public.is_admin());
create policy "admin newsletter" on public.newsletter_subscribers for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin messages"   on public.support_messages for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin activity"   on public.activity_log for select to authenticated using (public.is_admin());
create policy "admin settings"   on public.settings    for all    to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin promos"     on public.promo_codes for all    to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin admins"     on public.admins      for select to authenticated using (public.is_admin());

-- Table privileges (the policies above still decide which rows).
grant select, insert, update, delete on public.products to authenticated;
grant select on public.settings to anon, authenticated;
grant insert, update, delete on public.settings to authenticated;
grant select, insert, update, delete on public.promo_codes to authenticated;
grant usage on sequence public.products_admin_id_seq to authenticated;
grant update (status, payment_status, amount_paid, courier, tracking_number, admin_note) on public.orders to authenticated;
grant select, delete on public.newsletter_subscribers, public.support_messages to authenticated;
grant select on public.activity_log, public.addresses, public.admins to authenticated;
-- The import script and `npm run admin:add` use the service_role key.
grant select, insert, update, delete on public.admins to service_role;
grant select on public.profiles, public.settings, public.promo_codes to service_role;
grant usage on sequence public.products_admin_id_seq to service_role;

-- ── Add / remove admins (admins only) ──
create or replace function public.add_admin(p_email text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid;
begin
  if not public.is_admin() then raise exception 'Only admins can add admins'; end if;
  select id into v_uid from auth.users where lower(email) = lower(trim(p_email));
  if v_uid is null then raise exception 'No account with that email. Ask them to sign up on the website first.'; end if;
  insert into public.admins (user_id, email) values (v_uid, lower(trim(p_email))) on conflict (user_id) do nothing;
  return lower(trim(p_email));
end $$;

create or replace function public.remove_admin(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Only admins can remove admins'; end if;
  if p_user = auth.uid() then raise exception 'You cannot remove yourself'; end if;
  delete from public.admins where user_id = p_user;
end $$;
revoke all on function public.add_admin(text), public.remove_admin(uuid) from public;
grant execute on function public.add_admin(text), public.remove_admin(uuid) to authenticated;

-- ── Promo check for the cart (never lists codes, only answers for the one typed) ──
create or replace function public.promo_discount(p_code text, p_subtotal int) returns int
language plpgsql stable security definer set search_path = '' as $$
declare pc public.promo_codes%rowtype; v int;
begin
  select * into pc from public.promo_codes where code = upper(trim(coalesce(p_code, ''))) and active
    and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now());
  if not found then return null; end if;
  if pc.usage_limit is not null and (select count(*) from public.orders o
      where o.promo_code = pc.code and o.payment_status in ('paid', 'advance_paid')) >= pc.usage_limit then return null; end if;
  if p_subtotal < pc.min_subtotal then return 0; end if;
  v := case when pc.kind = 'percent' then round(p_subtotal * pc.value / 100.0) else pc.value end;
  if pc.max_discount is not null then v := least(v, pc.max_discount); end if;
  return least(v, p_subtotal);
end $$;

create or replace function public.check_promo(p_code text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare pc public.promo_codes%rowtype;
begin
  select * into pc from public.promo_codes where code = upper(trim(coalesce(p_code, ''))) and active
    and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now());
  if not found or public.promo_discount(pc.code, greatest(pc.min_subtotal, 1)) is null then return null; end if;
  return jsonb_build_object('code', pc.code, 'label', pc.label, 'kind', pc.kind, 'value', pc.value,
                            'max', pc.max_discount, 'min', pc.min_subtotal);
end $$;
revoke all on function public.promo_discount(text, int), public.check_promo(text) from public;
grant execute on function public.check_promo(text) to anon, authenticated;

-- ── place_order: promo codes and shipping now come from the tables above ──
create or replace function public.place_order(
  p_items jsonb, p_ship_to jsonb, p_payment text, p_promo text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_id text := 'FD' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
  v_uid uuid := auth.uid();
  v_sub int := 0; v_disc int := 0; v_ship int := 0; v_total int;
  v_promo text := nullif(upper(trim(coalesce(p_promo, ''))), '');
  v_free int := coalesce((select (value #>> '{}')::int from public.settings where key = 'free_shipping_over'), 5000);
  v_fee  int := coalesce((select (value #>> '{}')::int from public.settings where key = 'shipping_fee'), 199);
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

  if v_promo is not null then
    v_disc := public.promo_discount(v_promo, v_sub);
    if v_disc is null then v_promo := null; v_disc := 0; end if;
  end if;
  v_ship := case when v_sub >= v_free then 0 else v_fee end;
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

-- ── Product photos uploaded from the admin portal ──
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admin upload product images" on storage.objects;
drop policy if exists "admin update product images" on storage.objects;
drop policy if exists "admin delete product images" on storage.objects;
create policy "admin upload product images" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_admin());
create policy "admin update product images" on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and public.is_admin());
create policy "admin delete product images" on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and public.is_admin());

-- ── Make the first admin (or use: npm run admin:add -- you@example.com) ──
-- insert into public.admins (user_id, email)
--   select id, email from auth.users where email = 'owner@example.com'
-- on conflict do nothing;
