-- ============================================================================
-- CARDVERSE — ETAPA 4: SISTEMA DE TROCAS ATÔMICAS
-- Execute este script no SQL Editor do seu projeto Supabase.
-- ============================================================================

create table if not exists public.trades (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  offered_instance_ids uuid[] not null check (cardinality(offered_instance_ids) > 0),
  requested_instance_ids uuid[] not null check (cardinality(requested_instance_ids) > 0),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  note text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  constraint trades_different_players check (sender_id <> recipient_id)
);

create index if not exists idx_trades_sender on public.trades(sender_id, created_at desc);
create index if not exists idx_trades_recipient on public.trades(recipient_id, created_at desc);

alter table public.trades enable row level security;

create policy "Players can view own trades"
  on public.trades for select
  using (sender_id = auth.uid() or recipient_id = auth.uid());

grant all on public.trades to service_role;
grant select on public.trades to authenticated;

-- ============================================================================
-- FUNÇÃO TRANSACIONAL ATÔMICA PARA EXECUÇÃO DE TROCAS
-- Impede dupla execução, cartas bloqueadas ou transferência sem posse.
-- ============================================================================
create or replace function public.execute_trade_atomic(
  p_trade_id uuid,
  p_actor_id uuid
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_trade public.trades%rowtype;
  v_inst_id uuid;
  v_inst public.card_instances%rowtype;
begin
  -- Trava a linha da troca para impedir execução dupla simultânea
  select * into v_trade
  from public.trades
  where id = p_trade_id
  for update;

  if not found then
    raise exception 'Proposta de troca não encontrada.';
  end if;

  if v_trade.status <> 'pending' then
    raise exception 'Esta troca já foi finalizada (%).', v_trade.status;
  end if;

  if v_trade.recipient_id <> p_actor_id then
    raise exception 'Apenas o destinatário pode aceitar esta proposta.';
  end if;

  -- Valida e transfere as cartas oferecidas pelo remetente -> destinatário
  foreach v_inst_id in array v_trade.offered_instance_ids loop
    select * into v_inst
    from public.card_instances
    where instance_id = v_inst_id
    for update;

    if not found or v_inst.owner_id <> v_trade.sender_id then
      raise exception 'Uma das cartas oferecidas não pertence mais ao remetente.';
    end if;

    if v_inst.locked_in_trade_id is not null and v_inst.locked_in_trade_id <> p_trade_id then
      raise exception 'Uma das cartas oferecidas está bloqueada em outra negociação.';
    end if;

    update public.card_instances
    set owner_id = v_trade.recipient_id,
        locked_in_trade_id = null,
        source = 'trade',
        origin_label = 'Troca entre Jogadores'
    where instance_id = v_inst_id;

    insert into public.card_provenance (instance_id, action, from_user_id, to_user_id, source, note)
    values (v_inst_id, 'transferred', v_trade.sender_id, v_trade.recipient_id, 'trade', 'Troca confirmada');
  end loop;

  -- Valida e transfere as cartas solicitadas do destinatário -> remetente
  foreach v_inst_id in array v_trade.requested_instance_ids loop
    select * into v_inst
    from public.card_instances
    where instance_id = v_inst_id
    for update;

    if not found or v_inst.owner_id <> v_trade.recipient_id then
      raise exception 'Você não possui mais uma das cartas solicitadas.';
    end if;

    if v_inst.locked_in_trade_id is not null and v_inst.locked_in_trade_id <> p_trade_id then
      raise exception 'Uma das cartas solicitadas está bloqueada em outra negociação.';
    end if;

    update public.card_instances
    set owner_id = v_trade.sender_id,
        locked_in_trade_id = null,
        source = 'trade',
        origin_label = 'Troca entre Jogadores'
    where instance_id = v_inst_id;

    insert into public.card_provenance (instance_id, action, from_user_id, to_user_id, source, note)
    values (v_inst_id, 'transferred', v_trade.recipient_id, v_trade.sender_id, 'trade', 'Troca confirmada');
  end loop;

  update public.trades
  set status = 'accepted',
      resolved_at = now()
  where id = p_trade_id;

  return jsonb_build_object('ok', true, 'trade_id', p_trade_id);
end;
$$;
