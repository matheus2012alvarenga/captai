-- =============================================================================
-- Etapa 4 — Billing: idempotência do webhook e consumo de uso atômico
-- =============================================================================

-- Eventos do Stripe já processados (evita processar o mesmo evento 2x).
-- Só o servidor (service_role) acessa: RLS ligado e nenhuma policy.
create table public.stripe_events (
  id text primary key,
  type text not null,
  received_at timestamptz not null default now()
);

comment on table public.stripe_events is 'IDs de eventos do Stripe já processados (idempotência do webhook).';

alter table public.stripe_events enable row level security;
revoke all on public.stripe_events from anon, authenticated;

-- -----------------------------------------------------------------------------
-- consume_usage: soma uso do mês de forma atômica e aplica o limite no banco.
-- Retorna ok=false (sem somar nada) se passar do limite de empresas.
-- Chamado só pelo backend com service_role.
-- -----------------------------------------------------------------------------
create or replace function public.consume_usage(
  p_user_id uuid,
  p_empresas integer default 0,
  p_mensagens integer default 0,
  p_limite_empresas integer default null
)
returns table (ok boolean, total_empresas integer, total_mensagens integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_periodo date := (date_trunc('month', now() at time zone 'America/Sao_Paulo'))::date;
  v_id uuid;
  v_empresas integer;
  v_mensagens integer;
begin
  if p_empresas < 0 or p_mensagens < 0 then
    raise exception 'Valores de consumo não podem ser negativos';
  end if;

  insert into public.usage (user_id, periodo)
  values (p_user_id, v_periodo)
  on conflict (user_id, periodo) do nothing;

  -- trava a linha do mês para evitar corrida entre requisições simultâneas
  select u.id, u.empresas_usadas, u.mensagens_enviadas
    into v_id, v_empresas, v_mensagens
  from public.usage u
  where u.user_id = p_user_id and u.periodo = v_periodo
  for update;

  if p_limite_empresas is not null and v_empresas + p_empresas > p_limite_empresas then
    return query select false, v_empresas, v_mensagens;
    return;
  end if;

  update public.usage u
     set empresas_usadas = u.empresas_usadas + p_empresas,
         mensagens_enviadas = u.mensagens_enviadas + p_mensagens
   where u.id = v_id
  returning u.empresas_usadas, u.mensagens_enviadas into v_empresas, v_mensagens;

  return query select true, v_empresas, v_mensagens;
end;
$$;

revoke execute on function public.consume_usage(uuid, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_usage(uuid, integer, integer, integer) to service_role;
