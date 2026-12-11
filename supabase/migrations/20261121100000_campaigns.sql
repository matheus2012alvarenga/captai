-- Etapa 8: campanhas, leads, fila anti-bloqueio e follow-ups.

-- Limite diário configurável por número (o aquecimento começa em 20/dia e sobe +10 por dia até esse teto)
alter table public.whatsapp_instances alter column limite_diario set default 150;
update public.whatsapp_instances set limite_diario = 150 where limite_diario = 20;

-- ─── Campanhas ────────────────────────────────────────────────────────
create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 80),
  status text not null default 'rodando' check (status in ('rodando', 'pausada', 'concluida', 'cancelada')),
  pausa_motivo text,
  instance_ids uuid[] not null check (cardinality(instance_ids) between 1 and 5),
  filtros_json jsonb not null,      -- público (contexto do assistente)
  contexto_json jsonb not null,     -- MessageContext: oferta, nichoNome, cidade, meuNome, minhaEmpresa
  templates_json jsonb not null,    -- ["variação 1", "variação 2", "variação 3"] (spintax + variáveis)
  followups_json jsonb not null default '[]', -- [{"dias": 2, "template": "..."}]
  janela_json jsonb not null,       -- {"dias": [1,2,3,4,5], "inicio": "09:00", "fim": "18:00"} (isodow; São Paulo)
  lote_tamanho integer not null default 40 check (lote_tamanho between 5 and 200),
  intervalo_min integer not null default 45 check (intervalo_min between 20 and 900),
  intervalo_max integer not null default 180 check (intervalo_max between 20 and 1800),
  total_leads integer not null default 0,
  concluida_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (intervalo_max >= intervalo_min)
);
create index campaigns_user_idx on public.campaigns (user_id, created_at desc);
create index campaigns_status_idx on public.campaigns (status) where status = 'rodando';
create trigger campaigns_updated_at before update on public.campaigns
  for each row execute function public.set_updated_at();
alter table public.campaigns enable row level security;
create policy "campaigns: ver as próprias" on public.campaigns
  for select to authenticated using ((select auth.uid()) = user_id);

-- ─── Leads (empresa abordada numa campanha; vira card no CRM) ─────────
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  campaign_id uuid references public.campaigns (id) on delete set null,
  company_cnpj text,
  telefone text not null,           -- E.164 sem "+"
  nome_empresa text,
  bairro text,
  cidade text,
  etapa_crm text not null default 'novo'
    check (etapa_crm in ('novo', 'abordado', 'respondeu', 'interessado', 'reuniao', 'fechado', 'perdido')),
  score integer not null default 0,
  tags text[] not null default '{}',
  valor_estimado numeric(12, 2),
  notas text,
  conversation_id uuid references public.conversations (id) on delete set null,
  abordado_em timestamptz,
  respondeu_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_id, telefone)
);
create index leads_user_tel_idx on public.leads (user_id, telefone);
create index leads_user_cnpj_idx on public.leads (user_id, company_cnpj);
create index leads_conversation_idx on public.leads (conversation_id);
create index leads_campaign_idx on public.leads (campaign_id);
create trigger leads_updated_at before update on public.leads
  for each row execute function public.set_updated_at();
alter table public.leads enable row level security;
create policy "leads: ver os próprios" on public.leads
  for select to authenticated using ((select auth.uid()) = user_id);

-- ─── Fila: ligação com campanha/lead ──────────────────────────────────
alter table public.send_queue
  add column campaign_id uuid references public.campaigns (id) on delete cascade,
  add column followup_index smallint not null default 0, -- 0 = mensagem inicial; 1, 2… = follow-ups
  add column is_template boolean not null default false,  -- true: o worker sorteia o spintax na hora do envio
  add column variaveis jsonb;                             -- dados da empresa para as variáveis
alter table public.send_queue
  add constraint send_queue_lead_id_fkey foreign key (lead_id) references public.leads (id) on delete cascade;
create index send_queue_campaign_idx on public.send_queue (campaign_id, status);
create index send_queue_inst_due_idx on public.send_queue (instance_id, agendado_para) where status = 'pendente' and campaign_id is not null;
create index send_queue_lead_idx on public.send_queue (lead_id) where status = 'pendente';

-- ─── Criação da campanha (atômica). Chamada pelo servidor (service_role) depois de validar o usuário ───
create or replace function public.campaign_create(
  p_user uuid,
  p_nome text,
  p_instance_ids uuid[],
  p_filtros jsonb,
  p_contexto jsonb,
  p_templates jsonb,
  p_followups jsonb,
  p_janela jsonb,
  p_lote integer,
  p_intervalo_min integer,
  p_intervalo_max integer,
  p_quantidade integer,
  p_limite_empresas integer,
  p_max_campanhas integer,
  -- filtros já resolvidos
  p_municipio_ibge integer,
  p_cnaes text[],
  p_bairros text[],
  p_portes text[],
  p_aberta_desde date,
  p_aberta_ate date,
  p_so_matriz boolean,
  p_so_celular boolean,
  p_excluir_abordadas boolean
)
returns table (campaign_id uuid, total integer)
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_total integer;
  v_ativas integer;
  v_uso record;
  v_n_inst integer := cardinality(p_instance_ids);
  v_n_tpl integer := jsonb_array_length(p_templates);
begin
  if not exists (select 1 from public.subscriptions s where s.user_id = p_user and s.status in ('trialing', 'active')) then
    raise exception 'Sua assinatura não está ativa.' using errcode = 'P0001';
  end if;
  if v_n_tpl < 1 then raise exception 'Escreva pelo menos uma mensagem.' using errcode = 'P0001'; end if;
  if (select count(*) from public.whatsapp_instances w
      where w.id = any (p_instance_ids) and w.user_id = p_user and w.status not in ('removing', 'logout')) <> v_n_inst then
    raise exception 'Escolha números de WhatsApp válidos.' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtext('campanha-' || p_user::text));
  select count(*) into v_ativas from public.campaigns c where c.user_id = p_user and c.status in ('rodando', 'pausada');
  if v_ativas >= p_max_campanhas then
    raise exception 'Você já tem % campanhas ativas (máximo do plano). Conclua ou cancele uma antes.', v_ativas using errcode = 'P0001';
  end if;

  insert into public.campaigns (user_id, nome, instance_ids, filtros_json, contexto_json, templates_json, followups_json,
                                janela_json, lote_tamanho, intervalo_min, intervalo_max)
  values (p_user, p_nome, p_instance_ids, p_filtros, p_contexto, p_templates, coalesce(p_followups, '[]'::jsonb),
          p_janela, p_lote, p_intervalo_min, p_intervalo_max)
  returning id into v_id;

  -- Empresas do público, sem repetir telefone (muitas usam o número do contador),
  -- sem quem já foi abordado (opcional) e sem quem pediu opt-out
  with base as (
    select c.cnpj, c.nome_fantasia, c.razao_social, c.bairro, c.municipio, c.is_celular, c.data_abertura,
           ltrim(c.telefone, '+') as tel
    from public.companies c
    where c.municipio_ibge = p_municipio_ibge
      and c.cnae_principal = any (p_cnaes)
      and (p_bairros is null or cardinality(p_bairros) = 0 or c.bairro = any (p_bairros))
      and (p_portes is null or cardinality(p_portes) = 0 or c.porte = any (p_portes))
      and (p_aberta_desde is null or c.data_abertura >= p_aberta_desde)
      and (p_aberta_ate is null or c.data_abertura <= p_aberta_ate)
      and (not p_so_matriz or c.matriz)
      and (not p_so_celular or c.is_celular)
      and ltrim(c.telefone, '+') ~ '^55\d{10,11}$'
      and not exists (select 1 from public.opt_outs o where o.telefone = ltrim(c.telefone, '+'))
      and (not p_excluir_abordadas or not exists (
        select 1 from public.leads l
        where l.user_id = p_user and (l.company_cnpj = c.cnpj or l.telefone = ltrim(c.telefone, '+'))
      ))
  ),
  dedup as (
    select distinct on (b.tel) b.* from base b
    order by b.tel, b.is_celular desc, b.data_abertura desc nulls last
  )
  insert into public.leads (user_id, campaign_id, company_cnpj, telefone, nome_empresa, bairro, cidade)
  select p_user, v_id, d.cnpj, d.tel, coalesce(nullif(d.nome_fantasia, ''), d.razao_social), d.bairro, d.municipio
  from dedup d
  order by md5(d.cnpj || v_id::text) -- ordem embaralhada, mas estável
  limit greatest(p_quantidade, 1);
  get diagnostics v_total = row_count;

  if v_total = 0 then
    raise exception 'Nenhuma empresa nova para abordar com esses filtros.' using errcode = 'P0001';
  end if;

  -- Limite mensal de empresas do plano (aviso em 80% fica no app; aqui é o bloqueio em 100%)
  select * into v_uso from public.consume_usage(p_user, v_total, 0, p_limite_empresas);
  if not v_uso.ok then
    raise exception 'Seu plano permite mais % empresas este mês.', greatest(p_limite_empresas - v_uso.total_empresas, 0) using errcode = 'P0001';
  end if;

  -- Fila: distribui entre os números e alterna as variações de mensagem
  insert into public.send_queue (user_id, instance_id, lead_id, campaign_id, telefone, mensagem, tipo, is_template, variaveis, agendado_para)
  select p_user,
         p_instance_ids[((x.rn - 1) % v_n_inst) + 1],
         x.id, v_id, x.telefone,
         p_templates ->> (((x.rn - 1) % v_n_tpl)::int),
         'inicial', true,
         jsonb_build_object('cnpj', c.cnpj, 'nome_fantasia', c.nome_fantasia, 'razao_social', c.razao_social, 'bairro', c.bairro),
         now()
  from (select l.*, row_number() over (order by l.created_at, l.id) as rn from public.leads l where l.campaign_id = v_id) x
  join public.companies c on c.cnpj = x.company_cnpj;

  update public.campaigns set total_leads = v_total where id = v_id;
  return query select v_id, v_total;
end;
$$;
revoke execute on function public.campaign_create from public, anon, authenticated;
grant execute on function public.campaign_create to service_role;

-- ─── Ações do usuário: pausar / retomar / cancelar ────────────────────
create or replace function public.campaign_set_status(p_id uuid, p_acao text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_c public.campaigns;
begin
  select * into v_c from public.campaigns where id = p_id and user_id = auth.uid() for update;
  if not found then raise exception 'Campanha não encontrada.' using errcode = 'P0001'; end if;
  if p_acao = 'pausar' and v_c.status = 'rodando' then
    update public.campaigns set status = 'pausada', pausa_motivo = 'Pausada por você.' where id = p_id;
  elsif p_acao = 'retomar' and v_c.status = 'pausada' then
    if not exists (select 1 from public.subscriptions s where s.user_id = auth.uid() and s.status in ('trialing', 'active')) then
      raise exception 'Reative sua assinatura para retomar a campanha.' using errcode = 'P0001';
    end if;
    update public.campaigns set status = 'rodando', pausa_motivo = null where id = p_id;
  elsif p_acao = 'cancelar' and v_c.status in ('rodando', 'pausada') then
    update public.campaigns set status = 'cancelada', pausa_motivo = null, concluida_em = now() where id = p_id;
    update public.send_queue set status = 'cancelada', erro = 'Campanha cancelada.', processado_em = now()
      where campaign_id = p_id and status = 'pendente';
  else
    raise exception 'Não é possível fazer isso com a campanha agora.' using errcode = 'P0001';
  end if;
end;
$$;
revoke execute on function public.campaign_set_status from public, anon;
grant execute on function public.campaign_set_status to authenticated;

-- ─── Métricas (respeita RLS: cada um vê só as suas) ───────────────────
create or replace function public.campaign_metrics()
returns table (
  campaign_id uuid, total integer, processadas integer, enviadas integer, entregues integer, lidas integer,
  respondidas integer, interessados integer, sem_whatsapp integer, falhas integer, pendentes integer,
  followups_agendados integer, proximo_followup timestamptz, ultimo_envio timestamptz
)
language sql stable security invoker set search_path = '' as $$
  select c.id,
    c.total_leads,
    coalesce(q.processadas, 0), coalesce(q.enviadas, 0), coalesce(m.entregues, 0), coalesce(m.lidas, 0),
    coalesce(l.respondidas, 0), coalesce(l.interessados, 0), coalesce(q.sem_whatsapp, 0), coalesce(q.falhas, 0),
    coalesce(q.pendentes, 0), coalesce(q.followups, 0), q.proximo_followup, q.ultimo_envio
  from public.campaigns c
  left join lateral (
    select
      count(*) filter (where s.tipo = 'inicial' and s.status not in ('pendente', 'processando'))::int as processadas,
      count(*) filter (where s.tipo = 'inicial' and s.status = 'enviada')::int as enviadas,
      count(*) filter (where s.tipo = 'inicial' and s.status = 'sem_whatsapp')::int as sem_whatsapp,
      count(*) filter (where s.status = 'falhou')::int as falhas,
      count(*) filter (where s.tipo = 'inicial' and s.status in ('pendente', 'processando'))::int as pendentes,
      count(*) filter (where s.tipo = 'followup' and s.status = 'pendente')::int as followups,
      min(s.agendado_para) filter (where s.tipo = 'followup' and s.status = 'pendente') as proximo_followup,
      max(s.processado_em) filter (where s.status = 'enviada') as ultimo_envio
    from public.send_queue s where s.campaign_id = c.id
  ) q on true
  left join lateral (
    select count(*) filter (where msg.status in ('entregue', 'lida'))::int as entregues,
           count(*) filter (where msg.status = 'lida')::int as lidas
    from public.send_queue s join public.messages msg on msg.id = s.message_id
    where s.campaign_id = c.id and s.tipo = 'inicial'
  ) m on true
  left join lateral (
    select count(*) filter (where ld.respondeu_em is not null)::int as respondidas,
           count(*) filter (where ld.etapa_crm in ('interessado', 'reuniao', 'fechado'))::int as interessados
    from public.leads ld where ld.campaign_id = c.id
  ) l on true
  where c.user_id = (select auth.uid());
$$;
revoke execute on function public.campaign_metrics from public, anon;
grant execute on function public.campaign_metrics to authenticated;

-- ─── Funções do worker ────────────────────────────────────────────────
-- Testes/mensagens manuais: só itens fora de campanha (as campanhas têm agendador próprio)
create or replace function public.worker_claim_queue(p_instance_ids uuid[], p_limit integer default 10)
returns setof public.send_queue language sql security definer set search_path = '' as $$
  update public.send_queue q set status = 'processando', tentativas = q.tentativas + 1
  where q.id in (
    select id from public.send_queue
    where status = 'pendente' and agendado_para <= now() and instance_id = any (p_instance_ids) and campaign_id is null
    order by agendado_para
    limit least(greatest(p_limit, 1), 100)
    for update skip locked
  )
  returning q.*;
$$;

-- Próximo envio de campanha para um número: só campanhas rodando, dentro da janela de horário
-- (America/Sao_Paulo), com assinatura ativa e, no caso de follow-up, se o lead ainda não respondeu.
-- Follow-ups vencidos têm prioridade sobre mensagens novas.
create or replace function public.worker_next_campaign_item(p_instance uuid)
returns setof public.send_queue language sql security definer set search_path = '' as $$
  update public.send_queue q set status = 'processando', tentativas = q.tentativas + 1
  where q.id = (
    select s.id
    from public.send_queue s
    join public.campaigns c on c.id = s.campaign_id
    left join public.leads l on l.id = s.lead_id
    where s.instance_id = p_instance
      and s.status = 'pendente'
      and s.agendado_para <= now()
      and c.status = 'rodando'
      and extract(isodow from (now() at time zone 'America/Sao_Paulo'))::int
          in (select jsonb_array_elements_text(c.janela_json -> 'dias')::int)
      and (now() at time zone 'America/Sao_Paulo')::time >= (c.janela_json ->> 'inicio')::time
      and (now() at time zone 'America/Sao_Paulo')::time < (c.janela_json ->> 'fim')::time
      and exists (select 1 from public.subscriptions sub where sub.user_id = s.user_id and sub.status in ('trialing', 'active'))
      and (s.tipo <> 'followup' or l.respondeu_em is null)
    order by (s.tipo = 'followup') desc, s.agendado_para, s.id
    limit 1
    for update of s skip locked
  )
  returning q.*;
$$;

-- Há envios de campanha esperando a janela abrir? (só para o log "fora do horário")
create or replace function public.worker_pending_campaign_items(p_instance uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.send_queue s join public.campaigns c on c.id = s.campaign_id
  where s.instance_id = p_instance and s.status = 'pendente' and c.status = 'rodando' and s.agendado_para <= now();
$$;

-- Envio de campanha concluído: marca lead como abordado, agenda follow-ups, conta uso e atualiza o contador diário
create or replace function public.worker_campaign_sent(p_item uuid, p_message uuid, p_conversation uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_q public.send_queue;
  v_c public.campaigns;
  v_f jsonb;
  v_i integer := 0;
begin
  update public.send_queue set status = 'enviada', message_id = p_message, erro = null, processado_em = now()
    where id = p_item returning * into v_q;
  if not found then return; end if;
  perform public.worker_count_send(v_q.instance_id);
  perform public.consume_usage(v_q.user_id, 0, 1, null);

  update public.leads set
    conversation_id = coalesce(conversation_id, p_conversation),
    abordado_em = coalesce(abordado_em, now()),
    etapa_crm = case when etapa_crm = 'novo' then 'abordado' else etapa_crm end
  where id = v_q.lead_id;

  -- Mensagem inicial enviada → agenda os follow-ups (D+2, D+5…)
  if v_q.tipo = 'inicial' then
    select * into v_c from public.campaigns where id = v_q.campaign_id;
    for v_f in select * from jsonb_array_elements(v_c.followups_json) loop
      v_i := v_i + 1;
      if coalesce(v_f ->> 'template', '') <> '' then
        insert into public.send_queue (user_id, instance_id, lead_id, campaign_id, telefone, mensagem, tipo,
                                       is_template, variaveis, followup_index, agendado_para)
        values (v_q.user_id, v_q.instance_id, v_q.lead_id, v_q.campaign_id, v_q.telefone, v_f ->> 'template', 'followup',
                true, v_q.variaveis, v_i, now() + make_interval(days => greatest((v_f ->> 'dias')::int, 1)));
      end if;
    end loop;
  end if;
  perform public.worker_campaign_refresh(v_q.campaign_id);
end;
$$;

-- Fim da campanha e pausa automática por falhas
create or replace function public.worker_campaign_refresh(p_campaign uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_falhas integer;
begin
  if p_campaign is null then return null; end if;
  -- 5 falhas nas últimas 10 tentativas reais → pausa (protege o número)
  select count(*) filter (where x.status = 'falhou') into v_falhas
  from (select s.status from public.send_queue s
        where s.campaign_id = p_campaign and s.status in ('enviada', 'falhou')
        order by s.processado_em desc nulls last limit 10) x;
  if v_falhas >= 5 then
    update public.campaigns set status = 'pausada',
      pausa_motivo = 'Pausada automaticamente: muitas mensagens falharam. Confira se o número está conectado e retome.'
    where id = p_campaign and status = 'rodando';
    return 'pausada';
  end if;
  if not exists (select 1 from public.send_queue s where s.campaign_id = p_campaign and s.status in ('pendente', 'processando')) then
    update public.campaigns set status = 'concluida', concluida_em = now() where id = p_campaign and status = 'rodando';
    return 'concluida';
  end if;
  return 'rodando';
end;
$$;

-- O contato respondeu → para os follow-ups dele e move o lead para "respondeu"
create or replace function public.worker_lead_replied(p_conversation uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  with l as (
    update public.leads set respondeu_em = coalesce(respondeu_em, now()),
      etapa_crm = case when etapa_crm in ('novo', 'abordado') then 'respondeu' else etapa_crm end
    where conversation_id = p_conversation
    returning id
  )
  update public.send_queue s set status = 'cancelada', erro = 'O contato respondeu.', processado_em = now()
  from l where s.lead_id = l.id and s.status = 'pendente' and s.tipo = 'followup';
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

revoke execute on function public.worker_claim_queue, public.worker_next_campaign_item, public.worker_pending_campaign_items,
  public.worker_campaign_sent, public.worker_campaign_refresh, public.worker_lead_replied from public, anon, authenticated;
grant execute on function public.worker_claim_queue, public.worker_next_campaign_item, public.worker_pending_campaign_items,
  public.worker_campaign_sent, public.worker_campaign_refresh, public.worker_lead_replied to service_role;

-- ─── Assinatura inativa → campanhas pausadas (o worker também confere antes de cada envio) ───
create or replace function public.pause_campaigns_on_inactive_sub()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status not in ('trialing', 'active') and old.status in ('trialing', 'active') then
    update public.campaigns set status = 'pausada', pausa_motivo = 'Assinatura inativa: envios pausados.'
      where user_id = new.user_id and status = 'rodando';
  end if;
  return new;
end;
$$;
revoke execute on function public.pause_campaigns_on_inactive_sub from public, anon, authenticated;
create trigger subscriptions_pause_campaigns after update of status on public.subscriptions
  for each row execute function public.pause_campaigns_on_inactive_sub();

alter publication supabase_realtime add table public.campaigns;
