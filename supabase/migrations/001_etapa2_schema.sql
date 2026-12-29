-- ============================================================================
-- CARDVERSE — ETAPA 2: SCHEMA DEFINITIVO, PERFIS, INVENTÁRIOS E RLS
-- Execute este script no SQL Editor do seu projeto Supabase.
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Perfis dos Jogadores (vinculados ao Supabase Auth / Discord OAuth)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  discord_id text unique,
  username text not null,
  avatar_url text,
  role text not null default 'player' check (role in ('player', 'admin')),
  level integer not null default 1 check (level >= 1 and level <= 1500),
  xp bigint not null default 0 check (xp >= 0),
  is_suspended boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Configuração das Raridades
create table if not exists public.rarity_configs (
  id text primary key check (id in ('common', 'rare', 'epic', 'legendary', 'mythic')),
  label text not null,
  target_count integer not null check (target_count > 0),
  drop_chance numeric(5,2) not null check (drop_chance >= 0 and drop_chance <= 100),
  sort_order integer not null
);

insert into public.rarity_configs (id, label, target_count, drop_chance, sort_order)
values
  ('common', 'Comum', 140, 60, 1),
  ('rare', 'Rara', 80, 25, 2),
  ('epic', 'Épica', 45, 10, 3),
  ('legendary', 'Lendária', 25, 4, 4),
  ('mythic', 'Mítica', 10, 1, 5)
on conflict (id) do nothing;

-- 3. Catálogo Modular de Cartas
create table if not exists public.cards (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null check (char_length(name) between 2 and 60),
  description text not null check (char_length(description) between 5 and 320),
  image_url text not null,
  rarity text not null references public.rarity_configs(id),
  edition text not null default 'standard' check (edition in ('standard', 'limited', 'event', 'special', 'commemorative')),
  strength integer not null check (strength between 1 and 999),
  speed integer not null check (speed between 1 and 999),
  defense integer not null check (defense between 1 and 999),
  availability text not null default 'active' check (availability in ('active', 'inactive', 'archived')),
  pack_eligible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Inventário Individual (cada cópia possui instance_id próprio)
create table if not exists public.card_instances (
  instance_id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards(id) on delete restrict,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  obtained_at timestamptz not null default now(),
  source text not null check (source in ('starter_pack', 'level_pack', 'event', 'trade', 'admin_grant')),
  origin_label text not null,
  locked_in_trade_id uuid
);

create index if not exists idx_card_instances_owner on public.card_instances(owner_id);
create index if not exists idx_card_instances_card on public.card_instances(card_id);

-- 5. Procedência e Histórico Imutável das Cartas
create table if not exists public.card_provenance (
  id uuid primary key default gen_random_uuid(),
  instance_id uuid not null references public.card_instances(instance_id) on delete cascade,
  timestamp timestamptz not null default now(),
  action text not null check (action in ('minted', 'transferred', 'granted')),
  from_user_id uuid references public.profiles(id) on delete set null,
  to_user_id uuid not null references public.profiles(id) on delete cascade,
  source text not null,
  note text
);

create index if not exists idx_card_provenance_instance on public.card_provenance(instance_id);

-- ============================================================================
-- TRIGGER: Criar perfil automaticamente ao autenticar via Discord OAuth
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  raw_name text;
  raw_avatar text;
  raw_discord_id text;
begin
  raw_name := coalesce(
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'name',
    new.raw_user_meta_data->>'user_name',
    split_part(coalesce(new.email, 'jogador'), '@', 1)
  );
  raw_avatar := new.raw_user_meta_data->>'avatar_url';
  raw_discord_id := coalesce(
    new.raw_user_meta_data->>'provider_id',
    new.raw_user_meta_data->>'sub'
  );

  insert into public.profiles (id, discord_id, username, avatar_url)
  values (new.id, raw_discord_id, raw_name, raw_avatar)
  on conflict (id) do update
    set username = excluded.username,
        avatar_url = excluded.avatar_url,
        discord_id = coalesce(excluded.discord_id, public.profiles.discord_id),
        updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) — SEGURANÇA NO BANCO DE DADOS
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.rarity_configs enable row level security;
alter table public.cards enable row level security;
alter table public.card_instances enable row level security;
alter table public.card_provenance enable row level security;

-- Perfis: leitura pública básica; ninguém altera role/xp/level pelo navegador
create policy "Profiles readable by authenticated or public"
  on public.profiles for select
  using (true);

-- Raridades e Cartas: leitura pública para cartas ativas; admins leem tudo
create policy "Rarity configs readable by all"
  on public.rarity_configs for select
  using (true);

create policy "Active cards readable by all"
  on public.cards for select
  using (
    availability = 'active'
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

-- Inventário: jogador vê apenas suas próprias cartas (vitrines públicas virão na Etapa 6)
create policy "Players can view own card instances"
  on public.card_instances for select
  using (owner_id = auth.uid());

create policy "Players can view provenance of own instances"
  on public.card_provenance for select
  using (
    exists (
      select 1 from public.card_instances ci
      where ci.instance_id = card_provenance.instance_id
        and ci.owner_id = auth.uid()
    )
  );

-- Permissões de acesso no schema public (necessário para PostgREST / Supabase API)
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant select on public.profiles, public.rarity_configs, public.cards to anon, authenticated;
grant select on public.card_instances, public.card_provenance to authenticated;

-- Storage bucket para imagens de cartas (crie o bucket público 'card-images' no Supabase Storage)
-- Políticas sugeridas para storage.objects:
-- Leitura pública no bucket 'card-images'; upload restrito ao backend (Service Role).
