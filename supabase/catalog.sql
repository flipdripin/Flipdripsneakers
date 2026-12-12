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
