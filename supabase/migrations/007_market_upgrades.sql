-- ============================================================================
-- CARDVERSE — ETAPA 8: MERCADO GLOBAL E MELHORIA DE CARTAS
-- Execute este script no SQL Editor do seu projeto Supabase.
-- ============================================================================

-- 1. Pontos de Melhoria no perfil e bônus de atributos por cópia
alter table public.profiles
  add column if not exists upgrade_points integer not null default 0 check (upgrade_points >= 0);

alter table public.card_instances
  add column if not exists upgrade_level integer not null default 0 check (upgrade_level >= 0 and upgrade_level <= 20),
  add column if not exists bonus_strength integer not null default 0 check (bonus_strength >= 0),
  add column if not exists bonus_speed integer not null default 0 check (bonus_speed >= 0),
  add column if not exists bonus_defense integer not null default 0 check (bonus_defense >= 0);

-- 2. Listagens do Mercado Global
create table if not exists public.market_listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  instance_id uuid not null references public.card_instances(instance_id) on delete cascade,
  card_id uuid not null references public.cards(id) on delete cascade,
  currency_type text not null check (currency_type in ('upgrade_points', 'xp')),
  price integer not null check (price > 0 and price <= 100000),
  status text not null default 'active' check (status in ('active', 'sold', 'cancelled')),
  buyer_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  sold_at timestamptz
);

create index if not exists idx_market_active on public.market_listings(status, created_at desc);

alter table public.market_listings enable row level security;

create policy "Market listings readable by all"
  on public.market_listings for select
  using (true);

grant all on public.market_listings to service_role;
grant select on public.market_listings to anon, authenticated;

-- 3. Compra atômica no Mercado Global
create or replace function public.buy_market_listing_atomic(
  p_listing_id uuid,
  p_buyer_id uuid
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_listing public.market_listings%rowtype;
  v_buyer public.profiles%rowtype;
  v_inst public.card_instances%rowtype;
begin
  select * into v_listing
  from public.market_listings
  where id = p_listing_id
  for update;

  if not found or v_listing.status <> 'active' then
    raise exception 'Anúncio não está mais disponível.';
  end if;

  if v_listing.seller_id = p_buyer_id then
    raise exception 'Você não pode comprar sua própria carta.';
  end if;

  select * into v_buyer
  from public.profiles
  where id = p_buyer_id
  for update;

  if not found then
    raise exception 'Perfil do comprador não encontrado.';
  end if;

  select * into v_inst
  from public.card_instances
  where instance_id = v_listing.instance_id
  for update;

  if not found or v_inst.owner_id <> v_listing.seller_id then
    raise exception 'Carta não pertence mais ao vendedor.';
  end if;

  if v_listing.currency_type = 'upgrade_points' then
    if v_buyer.upgrade_points < v_listing.price then
      raise exception 'Pontos de Melhoria insuficientes.';
    end if;
    update public.profiles
      set upgrade_points = upgrade_points - v_listing.price
      where id = p_buyer_id;
    update public.profiles
      set upgrade_points = upgrade_points + v_listing.price
      where id = v_listing.seller_id;
  else
    if v_buyer.xp < v_listing.price then
      raise exception 'XP insuficiente para comprar esta carta.';
    end if;
    update public.profiles
      set xp = xp - v_listing.price
      where id = p_buyer_id;
    update public.profiles
      set xp = xp + v_listing.price
      where id = v_listing.seller_id;
  end if;

  update public.card_instances
    set owner_id = p_buyer_id,
        locked_in_trade_id = null,
        source = 'trade',
        origin_label = 'Mercado Global'
    where instance_id = v_listing.instance_id;

  insert into public.card_provenance (instance_id, action, from_user_id, to_user_id, source, note)
  values (
    v_listing.instance_id,
    'transferred',
    v_listing.seller_id,
    p_buyer_id,
    'trade',
    'Compra no Mercado Global (' || v_listing.price || ' ' || v_listing.currency_type || ')'
  );

  update public.market_listings
    set status = 'sold',
        buyer_id = p_buyer_id,
        sold_at = now()
    where id = p_listing_id;

  return jsonb_build_object('ok', true, 'listing_id', p_listing_id);
end;
$$;
