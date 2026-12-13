-- Store-wide sale: one % off every product, set from Admin → Settings.
-- Run this once in the Supabase SQL Editor, after admin.sql. Safe to run again.
-- The shop shows the discounted price (api/catalog.js) and place_order charges it, both
-- rounding to the nearest rupee, so what customers see is exactly what they pay.

insert into public.settings (key, value) values ('sale_percent', '0')
on conflict (key) do nothing;

-- ── place_order: same as admin.sql, plus the store-wide sale ──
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
  -- Store-wide sale: a % off every product, set in Admin → Settings. Same rounding as /api/catalog.
  v_sale int := least(greatest(coalesce((select (value #>> '{}')::int from public.settings where key = 'sale_percent'), 0), 0), 90);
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

    if v_sale > 0 then v_price := round(v_price * (100 - v_sale) / 100.0)::int; end if;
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
