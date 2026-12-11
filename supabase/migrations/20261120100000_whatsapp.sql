-- Etapa 7: WhatsApp (worker com Baileys). O site e o worker conversam SÓ pelo Supabase:
-- o site muda o status da instância (pending/logout/removing) → o worker reage (Realtime + varredura).

-- ─── Instâncias (números conectados) ──────────────────────────────────
create table public.whatsapp_instances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  nome text not null default 'Meu WhatsApp' check (char_length(nome) between 1 and 40),
  numero text,                      -- E.164 sem "+" (ex.: 5531999998888), preenchido ao conectar
  status text not null default 'pending'
    check (status in ('pending', 'qr', 'connecting', 'connected', 'disconnected', 'expired', 'logout', 'removing', 'error')),
  qr_code text,                     -- data URL (PNG) do QR atual
  qr_atualizado_em timestamptz,
  ultimo_erro text,
  limite_diario integer not null default 20 check (limite_diario between 1 and 1000),
  enviados_hoje integer not null default 0,
  enviados_dia date,                -- dia (America/Sao_Paulo) a que enviados_hoje se refere
  aquecimento_dia integer not null default 1, -- dias desde a 1ª conexão (aquecimento do número novo)
  ultimo_envio_em timestamptz,
  conectado_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index whatsapp_instances_user_idx on public.whatsapp_instances (user_id);
create index whatsapp_instances_status_idx on public.whatsapp_instances (status);
create trigger whatsapp_instances_updated_at before update on public.whatsapp_instances
  for each row execute function public.set_updated_at();

alter table public.whatsapp_instances enable row level security;
create policy "whatsapp_instances: ver as próprias" on public.whatsapp_instances
  for select to authenticated using ((select auth.uid()) = user_id);
-- Sem insert/update/delete direto: o usuário usa as funções abaixo (não dá para mexer em limites/contadores).

-- ─── Status do worker (batimento a cada 20s) ──────────────────────────
create table public.worker_status (
  id text primary key default 'principal',
  visto_em timestamptz not null default now(),
  versao text,
  instancias_ativas integer not null default 0
);
alter table public.worker_status enable row level security;
create policy "worker_status: leitura para usuários logados" on public.worker_status
  for select to authenticated using (true);

-- ─── Conversas e mensagens ────────────────────────────────────────────
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  instance_id uuid not null references public.whatsapp_instances (id) on delete cascade,
  telefone text not null,           -- E.164 sem "+"
  wa_jid text,                      -- JID do WhatsApp (pode ser @lid)
  contato_nome text,
  company_cnpj text,
  ultima_mensagem text,
  ultima_mensagem_em timestamptz,
  nao_lidas integer not null default 0,
  classificacao text check (classificacao in ('interessado', 'pediu_info', 'sem_interesse', 'opt_out', 'neutro')),
  assumida boolean not null default false, -- "Assumir conversa" (Etapa 9)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (instance_id, telefone)
);
create index conversations_user_idx on public.conversations (user_id, ultima_mensagem_em desc);
create index conversations_jid_idx on public.conversations (instance_id, wa_jid);
create trigger conversations_updated_at before update on public.conversations
  for each row execute function public.set_updated_at();
alter table public.conversations enable row level security;
create policy "conversations: ver as próprias" on public.conversations
  for select to authenticated using ((select auth.uid()) = user_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  instance_id uuid not null references public.whatsapp_instances (id) on delete cascade,
  wa_message_id text,
  direcao text not null check (direcao in ('entrada', 'saida')),
  conteudo text not null default '',
  status text not null default 'pendente'
    check (status in ('pendente', 'enviada', 'entregue', 'lida', 'falhou', 'recebida')),
  classificacao text check (classificacao in ('interessado', 'pediu_info', 'sem_interesse', 'opt_out', 'neutro')),
  erro text,
  enviada_em timestamptz,
  entregue_em timestamptz,
  lida_em timestamptz,
  created_at timestamptz not null default now(),
  unique (instance_id, wa_message_id)
);
create index messages_conversation_idx on public.messages (conversation_id, created_at);
alter table public.messages enable row level security;
create policy "messages: ver as próprias" on public.messages
  for select to authenticated using ((select auth.uid()) = user_id);

-- ─── Fila de envio (o worker lê a cada 30s + Realtime) ────────────────
create table public.send_queue (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  instance_id uuid not null references public.whatsapp_instances (id) on delete cascade,
  lead_id uuid,                     -- FK para leads entra na Etapa 8
  telefone text not null check (telefone ~ '^55\d{10,11}$'),
  mensagem text not null check (char_length(mensagem) between 1 and 4000),
  tipo text not null default 'inicial' check (tipo in ('inicial', 'followup', 'manual', 'teste')),
  agendado_para timestamptz not null default now(),
  status text not null default 'pendente'
    check (status in ('pendente', 'processando', 'enviada', 'falhou', 'cancelada', 'sem_whatsapp', 'opt_out')),
  tentativas integer not null default 0,
  erro text,
  message_id uuid references public.messages (id) on delete set null,
  processado_em timestamptz,
  created_at timestamptz not null default now()
);
create index send_queue_due_idx on public.send_queue (status, agendado_para) where status = 'pendente';
create index send_queue_user_idx on public.send_queue (user_id, created_at desc);
alter table public.send_queue enable row level security;
create policy "send_queue: ver a própria" on public.send_queue
  for select to authenticated using ((select auth.uid()) = user_id);

-- ─── Opt-out global (ninguém mais envia para esse telefone) ───────────
create table public.opt_outs (
  telefone text primary key,
  motivo text,
  created_at timestamptz not null default now()
);
alter table public.opt_outs enable row level security; -- sem políticas: só o servidor/worker

-- ─── Funções para o usuário (security definer, conferem o dono) ───────
create or replace function public.whatsapp_limite_instancias(p_user uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select case s.plano when 'pro' then 5 else 1 end
  from public.subscriptions s where s.user_id = p_user and s.status in ('trialing', 'active');
$$;
revoke execute on function public.whatsapp_limite_instancias from public, anon, authenticated;

create or replace function public.whatsapp_create_instance(p_nome text default 'Meu WhatsApp')
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_limite integer;
  v_total integer;
  v_id uuid;
begin
  if v_user is null then raise exception 'Entre na sua conta.' using errcode = '28000'; end if;
  v_limite := public.whatsapp_limite_instancias(v_user);
  if v_limite is null then raise exception 'Sua assinatura não está ativa.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtext('wa-inst-' || v_user::text));
  select count(*) into v_total from public.whatsapp_instances where user_id = v_user and status <> 'removing';
  if v_total >= v_limite then
    raise exception 'Seu plano permite até % WhatsApp(s) conectados.', v_limite using errcode = 'P0001';
  end if;
  insert into public.whatsapp_instances (user_id, nome)
    values (v_user, coalesce(nullif(trim(p_nome), ''), 'Meu WhatsApp'))
    returning id into v_id;
  return v_id;
end;
$$;

-- Pede um QR novo (instância caída, expirada ou com erro)
create or replace function public.whatsapp_request_qr(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if public.whatsapp_limite_instancias(auth.uid()) is null then
    raise exception 'Sua assinatura não está ativa.' using errcode = 'P0001';
  end if;
  update public.whatsapp_instances
    set status = 'pending', qr_code = null, ultimo_erro = null
    where id = p_id and user_id = auth.uid() and status in ('disconnected', 'expired', 'error', 'pending', 'qr');
  if not found then raise exception 'Não foi possível gerar um novo QR agora.' using errcode = 'P0001'; end if;
end;
$$;

create or replace function public.whatsapp_request_logout(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.whatsapp_instances set status = 'logout'
    where id = p_id and user_id = auth.uid() and status in ('connected', 'connecting', 'qr', 'pending');
  if not found then raise exception 'Este número já está desconectado.' using errcode = 'P0001'; end if;
end;
$$;

-- Remover: se o worker estiver fora do ar e o número nunca conectou, apaga na hora;
-- senão marca "removing" e o worker faz logout, apaga a sessão e a linha.
create or replace function public.whatsapp_remove(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_inst public.whatsapp_instances;
begin
  select * into v_inst from public.whatsapp_instances where id = p_id and user_id = auth.uid();
  if not found then raise exception 'Número não encontrado.' using errcode = 'P0001'; end if;
  if v_inst.conectado_em is null and not exists (
    select 1 from public.worker_status w where w.visto_em > now() - interval '1 minute'
  ) then
    delete from public.whatsapp_instances where id = p_id;
  else
    update public.whatsapp_instances set status = 'removing' where id = p_id;
  end if;
end;
$$;

create or replace function public.whatsapp_rename(p_id uuid, p_nome text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if char_length(trim(coalesce(p_nome, ''))) not between 1 and 40 then
    raise exception 'Use um nome de 1 a 40 caracteres.' using errcode = 'P0001';
  end if;
  update public.whatsapp_instances set nome = trim(p_nome) where id = p_id and user_id = auth.uid();
  if not found then raise exception 'Número não encontrado.' using errcode = 'P0001'; end if;
end;
$$;

-- Mensagem de teste (vai para a fila; o worker envia na hora). Máx. 10 testes/dia por usuário.
create or replace function public.whatsapp_send_test(p_id uuid, p_telefone text, p_texto text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_id uuid;
begin
  if public.whatsapp_limite_instancias(v_user) is null then
    raise exception 'Sua assinatura não está ativa.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.whatsapp_instances where id = p_id and user_id = v_user and status = 'connected') then
    raise exception 'Conecte este número antes de enviar.' using errcode = 'P0001';
  end if;
  if p_telefone !~ '^55\d{10,11}$' then raise exception 'Telefone inválido.' using errcode = 'P0001'; end if;
  if exists (select 1 from public.opt_outs where telefone = p_telefone) then
    raise exception 'Este número pediu para não receber mensagens.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.send_queue
      where user_id = v_user and tipo = 'teste' and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Limite de 10 mensagens de teste por dia atingido.' using errcode = 'P0001';
  end if;
  insert into public.send_queue (user_id, instance_id, telefone, mensagem, tipo)
    values (v_user, p_id, p_telefone, left(trim(p_texto), 1000), 'teste')
    returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function public.whatsapp_create_instance, public.whatsapp_request_qr, public.whatsapp_request_logout,
  public.whatsapp_remove, public.whatsapp_rename, public.whatsapp_send_test from public, anon;
grant execute on function public.whatsapp_create_instance, public.whatsapp_request_qr, public.whatsapp_request_logout,
  public.whatsapp_remove, public.whatsapp_rename, public.whatsapp_send_test to authenticated;

-- ─── Funções do worker (só service_role) ──────────────────────────────
-- Pega itens vencidos da fila com trava (dois workers nunca pegam o mesmo item)
create or replace function public.worker_claim_queue(p_instance_ids uuid[], p_limit integer default 10)
returns setof public.send_queue language sql security definer set search_path = '' as $$
  update public.send_queue q set status = 'processando', tentativas = q.tentativas + 1
  where q.id in (
    select id from public.send_queue
    where status = 'pendente' and agendado_para <= now() and instance_id = any (p_instance_ids)
    order by (tipo in ('teste', 'manual')) desc, agendado_para
    limit least(greatest(p_limit, 1), 100)
    for update skip locked
  )
  returning q.*;
$$;

-- Soma um envio no contador diário (zera quando muda o dia em São Paulo)
create or replace function public.worker_count_send(p_instance uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_total integer;
begin
  update public.whatsapp_instances set
    enviados_hoje = case when enviados_dia = v_hoje then enviados_hoje + 1 else 1 end,
    enviados_dia = v_hoje,
    ultimo_envio_em = now()
  where id = p_instance
  returning enviados_hoje into v_total;
  return v_total;
end;
$$;

revoke execute on function public.worker_claim_queue, public.worker_count_send from public, anon, authenticated;
grant execute on function public.worker_claim_queue, public.worker_count_send to service_role;

-- ─── Realtime ─────────────────────────────────────────────────────────
alter publication supabase_realtime add table public.whatsapp_instances, public.conversations, public.messages, public.send_queue;
