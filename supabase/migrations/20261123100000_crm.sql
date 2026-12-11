-- Etapa 10: Contatos, CRM (kanban), pontuação dos leads e painel.

-- ─── Novos campos do lead ─────────────────────────────────────────────
alter table public.leads
  add column origem text not null default 'campanha' check (origem in ('campanha', 'importado')),
  add column email text check (email is null or char_length(email) <= 120),
  add column proxima_tarefa text check (proxima_tarefa is null or char_length(proxima_tarefa) <= 200),
  add column proxima_tarefa_em timestamptz,
  add column score_motivos text[] not null default '{}',
  add column fechado_em timestamptz,
  add column etapa_em timestamptz not null default now();
alter table public.leads add constraint leads_notas_len check (notas is null or char_length(notas) <= 4000);
alter table public.leads add constraint leads_tags_len check (cardinality(tags) <= 10);
alter table public.leads add constraint leads_valor_pos check (valor_estimado is null or valor_estimado between 0 and 100000000);

-- Contato importado: um por telefone (os de campanha já são únicos por campanha)
create unique index leads_importado_tel_uidx on public.leads (user_id, telefone) where campaign_id is null;
create index leads_user_etapa_idx on public.leads (user_id, etapa_crm, score desc);
create index leads_user_tags_idx on public.leads using gin (tags);

-- ─── Permissões: o usuário edita só os campos de CRM e apaga só contatos importados ───
revoke insert, update, delete on public.leads from authenticated, anon;
grant update (etapa_crm, tags, valor_estimado, notas, proxima_tarefa, proxima_tarefa_em, nome_empresa, email) on public.leads to authenticated;
grant delete on public.leads to authenticated;
create policy "leads: editar os próprios" on public.leads
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "leads: apagar importados" on public.leads
  for delete to authenticated using ((select auth.uid()) = user_id and campaign_id is null);

-- ─── Pontuação por regras (0–100), recalculada a cada mudança no lead ───
create or replace function public.lead_compute_score()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_score integer := 0;
  v_mot text[] := '{}';
  v_class text;
  v_recebidas integer := 0;
  v_preco boolean := false;
begin
  if tg_op = 'INSERT' or new.etapa_crm is distinct from old.etapa_crm then
    new.etapa_em := now();
    if new.etapa_crm = 'fechado' then new.fechado_em := coalesce(new.fechado_em, now()); end if;
  end if;

  if new.conversation_id is not null then
    select c.classificacao into v_class from public.conversations c where c.id = new.conversation_id;
    select count(*),
           coalesce(bool_or(translate(lower(m.conteudo), 'áàâãéêíóôõúç', 'aaaaeeiooouc') ~ '(quanto|preco|valor|orcamento|custa)'), false)
      into v_recebidas, v_preco
      from public.messages m where m.conversation_id = new.conversation_id and m.direcao = 'entrada';
  end if;

  if new.respondeu_em is not null then
    v_score := v_score + 20; v_mot := array_append(v_mot, 'Respondeu');
    if new.abordado_em is not null and new.respondeu_em - new.abordado_em < interval '1 hour' then
      v_score := v_score + 15; v_mot := array_append(v_mot, 'Respondeu em menos de 1h');
    elsif new.abordado_em is not null and new.respondeu_em - new.abordado_em < interval '1 day' then
      v_score := v_score + 5; v_mot := array_append(v_mot, 'Respondeu no mesmo dia');
    end if;
  end if;
  if v_preco then v_score := v_score + 20; v_mot := array_append(v_mot, 'Perguntou preço'); end if;
  if v_recebidas >= 3 then v_score := v_score + 10; v_mot := array_append(v_mot, 'Conversa ativa (3+ mensagens)'); end if;
  case v_class
    when 'interessado' then v_score := v_score + 25; v_mot := array_append(v_mot, 'Classificado como interessado');
    when 'pediu_info' then v_score := v_score + 10; v_mot := array_append(v_mot, 'Pediu informações');
    when 'sem_interesse' then v_score := v_score - 30; v_mot := array_append(v_mot, 'Disse que não tem interesse');
    else null;
  end case;
  if new.etapa_crm = 'reuniao' then v_score := v_score + 20; v_mot := array_append(v_mot, 'Reunião marcada'); end if;
  if new.valor_estimado > 0 then v_score := v_score + 5; v_mot := array_append(v_mot, 'Valor estimado definido'); end if;

  if v_class = 'opt_out' then v_score := 0; v_mot := array['Pediu para não receber mensagens']; end if;
  if new.etapa_crm = 'fechado' then v_score := 100; v_mot := array_append(v_mot, 'Negócio fechado'); end if;
  if new.etapa_crm = 'perdido' then v_score := least(v_score, 10); end if;

  new.score := greatest(0, least(100, v_score));
  new.score_motivos := v_mot;
  return new;
end;
$$;
revoke execute on function public.lead_compute_score from public, anon, authenticated;
create trigger leads_compute_score before insert or update on public.leads
  for each row execute function public.lead_compute_score();

-- Mensagem nova ou classificação mudou → recalcula a pontuação do lead da conversa
create or replace function public.leads_touch_by_conversation()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.leads set updated_at = now() where conversation_id = new.conversation_id;
  return null;
end;
$$;
create or replace function public.leads_touch_by_conversation_row()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.classificacao is distinct from old.classificacao then
    update public.leads set updated_at = now() where conversation_id = new.id;
  end if;
  return null;
end;
$$;
revoke execute on function public.leads_touch_by_conversation, public.leads_touch_by_conversation_row from public, anon, authenticated;
create trigger messages_touch_lead after insert on public.messages
  for each row when (new.direcao = 'entrada') execute function public.leads_touch_by_conversation();
create trigger conversations_touch_lead after update of classificacao on public.conversations
  for each row execute function public.leads_touch_by_conversation_row();

-- ─── Importar a própria lista (telefones já validados no servidor) ───
create or replace function public.contacts_import(p_rows jsonb)
returns table (inseridos integer, repetidos integer, bloqueados integer)
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_total integer := jsonb_array_length(p_rows);
  v_ins integer;
  v_bloq integer;
begin
  if v_user is null then raise exception 'Entre na sua conta de novo.' using errcode = 'P0001'; end if;
  if public.whatsapp_limite_instancias(v_user) is null then
    raise exception 'Sua assinatura não está ativa.' using errcode = 'P0001';
  end if;
  if v_total > 5000 then raise exception 'Importe até 5.000 contatos por vez.' using errcode = 'P0001'; end if;
  if (select count(*) from public.leads where user_id = v_user and campaign_id is null) + v_total > 20000 then
    raise exception 'Você pode ter até 20.000 contatos importados.' using errcode = 'P0001';
  end if;

  with r as (
    select distinct on (x->>'telefone')
      x->>'telefone' as telefone,
      nullif(left(trim(x->>'nome'), 120), '') as nome,
      nullif(left(trim(x->>'email'), 120), '') as email,
      coalesce((select array_agg(distinct lower(left(trim(t), 24))) from jsonb_array_elements_text(coalesce(x->'tags', '[]')) t where trim(t) <> ''), '{}') as tags
    from jsonb_array_elements(p_rows) x
    where x->>'telefone' ~ '^55\d{10,11}$'
  ), ins as (
    insert into public.leads (user_id, telefone, nome_empresa, email, tags, origem, etapa_crm)
    select v_user, r.telefone, r.nome, r.email, r.tags[1:10], 'importado', 'novo' from r
    on conflict (user_id, telefone) where campaign_id is null do nothing
    returning telefone
  )
  select count(*) into v_ins from ins;
  select count(*) into v_bloq from jsonb_array_elements(p_rows) x
    join public.opt_outs o on o.telefone = x->>'telefone';
  return query select v_ins, v_total - v_ins, v_bloq;
end;
$$;
revoke execute on function public.contacts_import from public, anon;
grant execute on function public.contacts_import to authenticated;

-- ─── Painel: números do CRM (security invoker: RLS garante que são só os do usuário) ───
create or replace function public.crm_dashboard()
returns jsonb language sql stable security invoker set search_path = '' as $$
  with l as (select * from public.leads where user_id = (select auth.uid())),
  meses as (
    select generate_series(date_trunc('month', now() at time zone 'America/Sao_Paulo') - interval '5 months',
                           date_trunc('month', now() at time zone 'America/Sao_Paulo'), interval '1 month') as mes
  )
  select jsonb_build_object(
    'meses', (select jsonb_agg(jsonb_build_object(
        'mes', to_char(m.mes, 'YYYY-MM'),
        'abordados', (select count(*) from l where date_trunc('month', l.abordado_em at time zone 'America/Sao_Paulo') = m.mes),
        'clientes', (select count(*) from l where l.etapa_crm = 'fechado' and date_trunc('month', l.fechado_em at time zone 'America/Sao_Paulo') = m.mes)
      ) order by m.mes) from meses m),
    'funil', jsonb_build_object(
      'abordados', (select count(*) from l where abordado_em is not null),
      'responderam', (select count(*) from l where respondeu_em is not null),
      'interessados', (select count(*) from l where etapa_crm in ('interessado', 'reuniao', 'fechado')),
      'reunioes', (select count(*) from l where etapa_crm in ('reuniao', 'fechado')),
      'fechados', (select count(*) from l where etapa_crm = 'fechado')
    ),
    'mes_atual', jsonb_build_object(
      'abordados', (select count(*) from l where abordado_em >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'),
      'responderam', (select count(*) from l where respondeu_em >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'),
      'fechados', (select count(*) from l where etapa_crm = 'fechado' and fechado_em >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'),
      'valor_fechado', (select coalesce(sum(valor_estimado), 0) from l where etapa_crm = 'fechado' and fechado_em >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo')
    ),
    'pipeline_valor', (select coalesce(sum(valor_estimado), 0) from l where etapa_crm in ('interessado', 'reuniao')),
    'tarefas_hoje', (select count(*) from l where proxima_tarefa_em < (date_trunc('day', now() at time zone 'America/Sao_Paulo') + interval '1 day') at time zone 'America/Sao_Paulo' and etapa_crm not in ('fechado', 'perdido'))
  );
$$;
grant execute on function public.crm_dashboard to authenticated;

-- Contagem por etapa (para o kanban, sem carregar todos os cards)
create or replace function public.crm_stage_counts(p_campaign uuid default null, p_busca text default null)
returns table (etapa text, total integer, valor numeric) language sql stable security invoker set search_path = '' as $$
  select etapa_crm, count(*)::int, coalesce(sum(valor_estimado), 0)
  from public.leads
  where user_id = (select auth.uid())
    and (p_campaign is null or campaign_id = p_campaign)
    and (p_busca is null or nome_empresa ilike '%' || p_busca || '%' or telefone like '%' || p_busca || '%')
  group by etapa_crm;
$$;
grant execute on function public.crm_stage_counts to authenticated;

-- Pontuação inicial dos leads que já existem
update public.leads set updated_at = now() where true;
