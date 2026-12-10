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
