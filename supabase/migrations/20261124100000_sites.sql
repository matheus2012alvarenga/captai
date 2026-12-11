-- Etapa 11: verificação de site (gratuita: DNS + HTTP feitos pelo worker/servidor, sem API).

-- ─── Resultado na própria empresa (o import da Receita não mexe nestas colunas) ───
alter table public.companies
  add column if not exists has_website boolean,              -- true = tem site | false = não achamos | null = não verificado/incerto
  add column if not exists website_url text check (website_url is null or char_length(website_url) <= 300),
  add column if not exists site_motivo text check (site_motivo is null or char_length(site_motivo) <= 300),
  add column if not exists site_verificado_em timestamptz;   -- cache de 30 dias

-- ─── Fila de verificação (só o worker/servidor acessa) ────────────────
create table public.site_check_queue (
  cnpj text primary key,
  prioridade smallint not null default 5,  -- 1 = campanha criada; 5 = pré-verificação do público
  pedido_em timestamptz not null default now(),
  pego_em timestamptz                      -- worker pegou; volta para a fila se travar por 10 min
);
create index site_check_queue_ordem_idx on public.site_check_queue (prioridade, pedido_em);
alter table public.site_check_queue enable row level security; -- sem políticas: só service_role / funções

-- Enfileira CNPJs ainda sem verificação (ou vencida). Interna.
create or replace function public.site_enqueue(p_cnpjs text[], p_prioridade smallint default 5)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  insert into public.site_check_queue (cnpj, prioridade)
  select c.cnpj, p_prioridade from public.companies c
  where c.cnpj = any (p_cnpjs)
    and (c.site_verificado_em is null or c.site_verificado_em < now() - interval '30 days')
  on conflict (cnpj) do update set prioridade = least(public.site_check_queue.prioridade, excluded.prioridade);
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke execute on function public.site_enqueue from public, anon, authenticated;

-- Usuário pede pré-verificação do público escolhido (onboarding/assistente com "sem site").
create or replace function public.sites_enqueue_search(
  p_municipio_ibge integer, p_cnaes text[], p_bairros text[] default null, p_so_celular boolean default true, p_limit integer default 2000
)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_cnpjs text[];
begin
  if (select auth.uid()) is null or not public.has_active_subscription() then return 0; end if;
  select array_agg(x.cnpj) into v_cnpjs from (
    select c.cnpj from public.companies c
    where c.municipio_ibge = p_municipio_ibge
      and c.cnae_principal = any (p_cnaes)
      and (p_bairros is null or cardinality(p_bairros) = 0 or c.bairro = any (p_bairros))
      and (not p_so_celular or c.is_celular)
      and c.site_verificado_em is null
    order by c.is_celular desc, c.data_abertura desc nulls last
    limit least(greatest(p_limit, 1), 3000)
  ) x;
  if v_cnpjs is null then return 0; end if;
  return public.site_enqueue(v_cnpjs, 5::smallint);
end;
$$;
revoke execute on function public.sites_enqueue_search from public, anon;
grant execute on function public.sites_enqueue_search to authenticated;

-- ─── Worker: pega e grava verificações ────────────────────────────────
create or replace function public.worker_claim_site_checks(p_limit integer default 20)
returns table (cnpj text, nome_fantasia text, razao_social text, email text, telefone text)
language plpgsql security definer set search_path = '' as $$
begin
  -- Já verificadas por outro caminho (ex.: na hora do envio) saem da fila
  delete from public.site_check_queue q using public.companies c
  where c.cnpj = q.cnpj and c.site_verificado_em > now() - interval '30 days';
  delete from public.site_check_queue q where not exists (select 1 from public.companies c where c.cnpj = q.cnpj);

  return query
  with pegos as (
    update public.site_check_queue q set pego_em = now()
    where q.cnpj in (
      select s.cnpj from public.site_check_queue s
      where s.pego_em is null or s.pego_em < now() - interval '10 minutes'
      order by s.prioridade, s.pedido_em
      limit least(greatest(p_limit, 1), 100)
      for update skip locked
    )
    returning q.cnpj
  )
  select c.cnpj, c.nome_fantasia, c.razao_social, c.email, c.telefone
  from pegos p join public.companies c on c.cnpj = p.cnpj;
end;
$$;

create or replace function public.worker_save_site_check(p_cnpj text, p_has boolean, p_url text, p_motivo text)
returns void language sql security definer set search_path = '' as $$
  update public.companies set has_website = p_has, website_url = left(p_url, 300), site_motivo = left(p_motivo, 300),
    site_verificado_em = now()
  where cnpj = p_cnpj;
  delete from public.site_check_queue where cnpj = p_cnpj;
$$;

revoke execute on function public.worker_claim_site_checks, public.worker_save_site_check from public, anon, authenticated;
grant execute on function public.worker_claim_site_checks, public.worker_save_site_check, public.site_enqueue to service_role;

-- ─── Busca com filtro "sem site" (exclui só quem COM CERTEZA tem site) ───
drop function if exists public.search_companies(integer, text[], text[], text[], date, date, boolean, boolean, text[], integer, integer);
create or replace function public.search_companies(
  p_municipio_ibge integer,
  p_cnaes text[],
  p_bairros text[] default null,
  p_portes text[] default null,
  p_aberta_desde date default null,
  p_aberta_ate date default null,
  p_so_matriz boolean default false,
  p_so_celular boolean default false,
  p_excluir_cnpjs text[] default null,
  p_limit integer default 50,
  p_offset integer default 0,
  p_sem_site boolean default false
)
returns table (
  cnpj text, nome_fantasia text, razao_social text, cnae_principal text, porte text, matriz boolean,
  data_abertura date, logradouro text, numero text, bairro text, cep text, municipio text, uf text,
  telefone text, is_celular boolean, email text, has_website boolean, website_url text, total bigint
)
language sql stable security invoker set search_path = '' as $$
  select c.cnpj, c.nome_fantasia, c.razao_social, c.cnae_principal, c.porte, c.matriz,
         c.data_abertura, c.logradouro, c.numero, c.bairro, c.cep, c.municipio, c.uf,
         c.telefone, c.is_celular, c.email, c.has_website, c.website_url,
         count(*) over () as total
  from public.companies c
  where c.municipio_ibge = p_municipio_ibge
    and c.cnae_principal = any (p_cnaes)
    and (p_bairros is null or cardinality(p_bairros) = 0 or c.bairro = any (p_bairros))
    and (p_portes is null or cardinality(p_portes) = 0 or c.porte = any (p_portes))
    and (p_aberta_desde is null or c.data_abertura >= p_aberta_desde)
    and (p_aberta_ate is null or c.data_abertura <= p_aberta_ate)
    and (not p_so_matriz or c.matriz)
    and (not p_so_celular or c.is_celular)
    and (not p_sem_site or c.has_website is not true)
    and (p_excluir_cnpjs is null or c.cnpj <> all (p_excluir_cnpjs))
  order by c.is_celular desc, c.data_abertura desc nulls last, c.cnpj
  limit least(greatest(p_limit, 1), 500)
  offset greatest(p_offset, 0);
$$;
revoke execute on function public.search_companies from anon, public;
grant execute on function public.search_companies to authenticated;

-- ─── Campanhas "só sem site" ──────────────────────────────────────────
alter table public.campaigns add column if not exists sem_site boolean not null default false;

alter table public.send_queue drop constraint if exists send_queue_status_check;
alter table public.send_queue add constraint send_queue_status_check
  check (status in ('pendente', 'processando', 'enviada', 'falhou', 'cancelada', 'sem_whatsapp', 'opt_out', 'tem_site'));

drop function if exists public.campaign_create(uuid, text, uuid[], jsonb, jsonb, jsonb, jsonb, jsonb, integer, integer, integer, integer,
  integer, integer, integer, text[], text[], text[], date, date, boolean, boolean, boolean);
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
  p_municipio_ibge integer,
  p_cnaes text[],
  p_bairros text[],
  p_portes text[],
  p_aberta_desde date,
  p_aberta_ate date,
  p_so_matriz boolean,
  p_so_celular boolean,
  p_excluir_abordadas boolean,
  p_sem_site boolean default false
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
  v_cnpjs text[];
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
                                janela_json, lote_tamanho, intervalo_min, intervalo_max, sem_site)
  values (p_user, p_nome, p_instance_ids, p_filtros, p_contexto, p_templates, coalesce(p_followups, '[]'::jsonb),
          p_janela, p_lote, p_intervalo_min, p_intervalo_max, coalesce(p_sem_site, false))
  returning id into v_id;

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
      and (not coalesce(p_sem_site, false) or c.has_website is not true)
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
  order by md5(d.cnpj || v_id::text)
  limit greatest(p_quantidade, 1);
  get diagnostics v_total = row_count;

  if v_total = 0 then
    raise exception 'Nenhuma empresa nova para abordar com esses filtros.' using errcode = 'P0001';
  end if;

  select * into v_uso from public.consume_usage(p_user, v_total, 0, p_limite_empresas);
  if not v_uso.ok then
    raise exception 'Seu plano permite mais % empresas este mês.', greatest(p_limite_empresas - v_uso.total_empresas, 0) using errcode = 'P0001';
  end if;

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

  -- "Só sem site": o worker já vai verificando em segundo plano (e confere de novo na hora do envio)
  if coalesce(p_sem_site, false) then
    select array_agg(l.company_cnpj) into v_cnpjs from public.leads l where l.campaign_id = v_id and l.company_cnpj is not null;
    if v_cnpjs is not null then perform public.site_enqueue(v_cnpjs, 1::smallint); end if;
  end if;

  update public.campaigns set total_leads = v_total where id = v_id;
  return query select v_id, v_total;
end;
$$;
revoke execute on function public.campaign_create from public, anon, authenticated;
grant execute on function public.campaign_create to service_role;

-- Pulado na hora do envio porque a empresa tem site
create or replace function public.worker_campaign_skip_site(p_item uuid, p_url text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_q public.send_queue;
begin
  update public.send_queue set status = 'tem_site', erro = left('A empresa já tem site: ' || coalesce(p_url, ''), 300), processado_em = now()
    where id = p_item returning * into v_q;
  if not found then return; end if;
  update public.leads set tags = case when 'tem site' = any (tags) or cardinality(tags) >= 10 then tags else array_append(tags, 'tem site') end
    where id = v_q.lead_id;
  perform public.worker_campaign_refresh(v_q.campaign_id);
end;
$$;
revoke execute on function public.worker_campaign_skip_site from public, anon, authenticated;
grant execute on function public.worker_campaign_skip_site to service_role;

-- Métricas: + puladas por ter site
drop function if exists public.campaign_metrics();
create or replace function public.campaign_metrics()
returns table (
  campaign_id uuid, total integer, processadas integer, enviadas integer, entregues integer, lidas integer,
  respondidas integer, interessados integer, sem_whatsapp integer, com_site integer, falhas integer, pendentes integer,
  followups_agendados integer, proximo_followup timestamptz, ultimo_envio timestamptz
)
language sql stable security invoker set search_path = '' as $$
  select c.id,
    c.total_leads,
    coalesce(q.processadas, 0), coalesce(q.enviadas, 0), coalesce(m.entregues, 0), coalesce(m.lidas, 0),
    coalesce(l.respondidas, 0), coalesce(l.interessados, 0), coalesce(q.sem_whatsapp, 0), coalesce(q.com_site, 0),
    coalesce(q.falhas, 0), coalesce(q.pendentes, 0), coalesce(q.followups, 0), q.proximo_followup, q.ultimo_envio
  from public.campaigns c
  left join lateral (
    select
      count(*) filter (where s.tipo = 'inicial' and s.status not in ('pendente', 'processando'))::int as processadas,
      count(*) filter (where s.tipo = 'inicial' and s.status = 'enviada')::int as enviadas,
      count(*) filter (where s.tipo = 'inicial' and s.status = 'sem_whatsapp')::int as sem_whatsapp,
      count(*) filter (where s.tipo = 'inicial' and s.status = 'tem_site')::int as com_site,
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
