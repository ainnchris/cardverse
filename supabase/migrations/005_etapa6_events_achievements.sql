-- ============================================================================
-- CARDVERSE — ETAPA 6: EVENTOS, CONQUISTAS E VITRINE DE PERFIL PÚBLICO
-- Execute este script no SQL Editor do seu projeto Supabase.
-- ============================================================================

-- 1. Vitrine de Cartas no Perfil Público (até 4 cartas destacadas)
alter table public.profiles
  add column if not exists showcase_card_ids uuid[] not null default '{}'::uuid[];

-- 2. Eventos e Distribuições de Edições Limitadas
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  card_id uuid not null references public.cards(id) on delete cascade,
  max_supply integer check (max_supply is null or max_supply > 0),
  distributed_count integer not null default 0 check (distributed_count >= 0),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.event_claims (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  instance_id uuid not null references public.card_instances(instance_id) on delete cascade,
  claimed_at timestamptz not null default now(),
  unique(event_id, user_id)
);

-- 3. Conquistas Desbloqueadas
create table if not exists public.player_achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  achievement_key text not null,
  unlocked_at timestamptz not null default now(),
  unique(user_id, achievement_key)
);

alter table public.events enable row level security;
alter table public.event_claims enable row level security;
alter table public.player_achievements enable row level security;

create policy "Events readable by all"
  on public.events for select
  using (true);

create policy "Players view own event claims"
  on public.event_claims for select
  using (user_id = auth.uid());

create policy "Achievements readable by all"
  on public.player_achievements for select
  using (true);

grant all on public.events, public.event_claims, public.player_achievements to service_role;
grant select on public.events, public.player_achievements to anon, authenticated;
grant select on public.event_claims to authenticated;

-- Função atômica para resgate de carta de evento (respeita max_supply sem race condition)
create or replace function public.claim_event_card_atomic(
  p_event_id uuid,
  p_user_id uuid
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_event public.events%rowtype;
  v_instance_id uuid;
begin
  select * into v_event
  from public.events
  where id = p_event_id
  for update;

  if not found or not v_event.is_active then
    raise exception 'Evento não encontrado ou inativo.';
  end if;

  if v_event.starts_at > now() then
    raise exception 'Este evento ainda não começou.';
  end if;

  if v_event.ends_at is not null and v_event.ends_at < now() then
    raise exception 'Este evento já foi encerrado.';
  end if;

  if v_event.max_supply is not null and v_event.distributed_count >= v_event.max_supply then
    raise exception 'Edição limitada esgotada!';
  end if;

  if exists (
    select 1 from public.event_claims
    where event_id = p_event_id and user_id = p_user_id
  ) then
    raise exception 'Você já resgatou a carta deste evento.';
  end if;

  v_instance_id := gen_random_uuid();

  insert into public.card_instances (instance_id, card_id, owner_id, source, origin_label)
  values (v_instance_id, v_event.card_id, p_user_id, 'event', 'Evento: ' || v_event.title);

  insert into public.card_provenance (instance_id, action, from_user_id, to_user_id, source, note)
  values (v_instance_id, 'minted', null, p_user_id, 'event', 'Evento: ' || v_event.title);

  insert into public.event_claims (event_id, user_id, instance_id)
  values (p_event_id, p_user_id, v_instance_id);

  update public.events
  set distributed_count = distributed_count + 1
  where id = p_event_id;

  return jsonb_build_object('ok', true, 'instance_id', v_instance_id, 'card_id', v_event.card_id);
end;
$$;
