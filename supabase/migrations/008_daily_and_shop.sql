-- ============================================================================
-- CARDVERSE — ETAPA 9: DAILY, GIROS DIÁRIOS, NÍVEL POR PACOTE E LOJA DIÁRIA
-- Execute este script no SQL Editor do seu projeto Supabase.
-- ============================================================================

alter table public.profiles
  add column if not exists crystals integer not null default 120 check (crystals >= 0),
  add column if not exists daily_spins integer not null default 1 check (daily_spins >= 0),
  add column if not exists last_daily_claim_at timestamptz,
  add column if not exists daily_streak integer not null default 0 check (daily_streak >= 0);

create table if not exists public.daily_shop_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  shop_date text not null,
  slot_index integer not null check (slot_index between 0 and 3),
  item_type text not null check (item_type in ('card', 'surprise_pack')),
  price integer not null check (price > 0),
  purchased_at timestamptz not null default now(),
  unique(user_id, shop_date, slot_index)
);

alter table public.daily_shop_purchases enable row level security;

create policy "Players view own shop purchases"
  on public.daily_shop_purchases for select
  using (user_id = auth.uid());

grant all on public.daily_shop_purchases to service_role;
grant select on public.daily_shop_purchases to authenticated;
