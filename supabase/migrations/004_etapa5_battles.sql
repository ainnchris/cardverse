-- ============================================================================
-- CARDVERSE — ETAPA 5: SISTEMA DE BATALHAS (BOTS E PVP POR TURNOS)
-- Execute este script no SQL Editor do seu projeto Supabase.
-- ============================================================================

create table if not exists public.battles (
  id uuid primary key default gen_random_uuid(),
  mode text not null check (mode in ('bot', 'pvp')),
  bot_difficulty text check (bot_difficulty in ('easy', 'medium', 'hard')),
  challenger_id uuid not null references public.profiles(id) on delete cascade,
  opponent_id uuid references public.profiles(id) on delete cascade,
  challenger_cards jsonb not null,
  opponent_cards jsonb not null,
  rounds jsonb not null default '[]'::jsonb,
  current_round integer not null default 1 check (current_round between 1 and 3),
  challenger_score integer not null default 0,
  opponent_score integer not null default 0,
  pending_challenger_pick jsonb,
  pending_opponent_pick jsonb,
  status text not null default 'active' check (status in ('pending_accept', 'active', 'finished', 'cancelled')),
  winner_side text check (winner_side in ('challenger', 'opponent')),
  xp_awarded_challenger integer not null default 0,
  xp_awarded_opponent integer not null default 0,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

create index if not exists idx_battles_challenger on public.battles(challenger_id, created_at desc);
create index if not exists idx_battles_opponent on public.battles(opponent_id, created_at desc);

alter table public.battles enable row level security;

create policy "Players can view own battles"
  on public.battles for select
  using (challenger_id = auth.uid() or opponent_id = auth.uid());

grant all on public.battles to service_role;
grant select on public.battles to authenticated;
