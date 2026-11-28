-- Run this once in the Supabase SQL Editor for this store.
create table if not exists public.orders (
  id uuid primary key,
  stripe_checkout_session_id text unique,
  stripe_payment_intent_id text,
  status text not null default 'pending' check (status in ('pending', 'paid')),
  currency text not null default 'usd',
  amount_total integer not null check (amount_total >= 0),
  items jsonb not null,
  customer_email text,
  recipient_name text,
  shipping_address jsonb,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists orders_status_created_at_idx
  on public.orders (status, created_at desc);

alter table public.orders enable row level security;

-- Supabase requires explicit API grants for newly created public tables.
-- Only the server's service_role can access these records; browser roles cannot.
revoke all on table public.orders from anon, authenticated;
grant select, insert, update on table public.orders to service_role;
