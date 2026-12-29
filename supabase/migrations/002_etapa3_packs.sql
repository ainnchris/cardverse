-- ============================================================================
-- CARDVERSE — ETAPA 3: PROGRESSÃO (XP/NÍVEIS 1-1500) E SISTEMA DE PACOTES
-- Execute este script no SQL Editor do seu projeto Supabase.
-- ============================================================================

alter table public.profiles
  add column if not exists starter_pack_claimed boolean not null default false,
  add column if not exists highest_rewarded_level integer not null default 1 check (highest_rewarded_level >= 1 and highest_rewarded_level <= 1500),
  add column if not exists unopened_packs integer not null default 0 check (unopened_packs >= 0);

create table if not exists public.pack_openings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  pack_type text not null check (pack_type in ('starter_pack', 'level_pack', 'admin_grant')),
  cards_granted jsonb not null,
  opened_at timestamptz not null default now()
);

create index if not exists idx_pack_openings_user on public.pack_openings(user_id, opened_at desc);

alter table public.pack_openings enable row level security;

create policy "Players can view own pack openings"
  on public.pack_openings for select
  using (user_id = auth.uid());

grant all on public.pack_openings to service_role;
grant select on public.pack_openings to authenticated;
