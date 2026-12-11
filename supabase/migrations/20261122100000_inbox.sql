-- Etapa 9: inbox em tempo real, classificação por regras e opt-out global.

-- ─── Conversas: classificação manual e motivo ─────────────────────────
alter table public.conversations
  add column classificacao_manual boolean not null default false, -- o usuário corrigiu: as regras não mexem mais
  add column classificacao_motivo text,                           -- termo que disparou a regra ("quanto custa")
  add column classificada_em timestamptz;
create index conversations_user_class_idx on public.conversations (user_id, classificacao);

-- ─── Opt-out: guarda a origem (permite desfazer um engano da regra na mesma conversa) ───
alter table public.opt_outs
  add column user_id uuid references auth.users (id) on delete set null,
  add column conversation_id uuid references public.conversations (id) on delete set null,
  add column origem text not null default 'auto' check (origem in ('auto', 'manual'));

-- ─── Respostas rápidas ────────────────────────────────────────────────
create table public.quick_replies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  titulo text not null check (char_length(titulo) between 1 and 40),
  texto text not null check (char_length(texto) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index quick_replies_user_idx on public.quick_replies (user_id, created_at);
alter table public.quick_replies enable row level security;
create policy "quick_replies: ver as próprias" on public.quick_replies
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "quick_replies: criar" on public.quick_replies
  for insert to authenticated with check ((select auth.uid()) = user_id);
-- Limite de 30 por usuário (trigger: uma subconsulta na política daria recursão)
create or replace function public.quick_replies_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.quick_replies where user_id = new.user_id) >= 30 then
    raise exception 'Você chegou ao limite de 30 respostas rápidas.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function public.quick_replies_limit from public, anon, authenticated;
create trigger quick_replies_limit before insert on public.quick_replies
  for each row execute function public.quick_replies_limit();
create policy "quick_replies: editar" on public.quick_replies
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "quick_replies: apagar" on public.quick_replies
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ─── Variações do telefone BR (com e sem o 9 extra) ───────────────────
create or replace function public.br_phone_variants(p text)
returns text[] language sql immutable set search_path = '' as $$
  select case
    when p ~ '^55\d{2}9\d{8}$' then array[p, substr(p, 1, 4) || substr(p, 6)]
    when p ~ '^55\d{2}[6-9]\d{7}$' then array[p, substr(p, 1, 4) || '9' || substr(p, 5)]
    else array[p]
  end;
$$;

-- ─── Aplica o opt-out: bloqueio GLOBAL (todas as contas) e fila cancelada ───
create or replace function public.apply_opt_out(p_telefone text, p_user uuid, p_conversation uuid, p_origem text, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_tels text[] := public.br_phone_variants(p_telefone);
begin
  insert into public.opt_outs (telefone, motivo, user_id, conversation_id, origem)
    select t, left(p_motivo, 200), p_user, p_conversation, p_origem from unnest(v_tels) t
    on conflict (telefone) do nothing;
  update public.send_queue set status = 'opt_out', erro = 'O contato pediu para não receber mensagens.', processado_em = now()
    where telefone = any (v_tels) and status = 'pendente';
  update public.leads set etapa_crm = 'perdido'
    where telefone = any (v_tels) and etapa_crm in ('novo', 'abordado', 'respondeu');
end;
$$;
revoke execute on function public.apply_opt_out from public, anon, authenticated;

-- Efeito da classificação no CRM (interessado sobe de etapa; nunca rebaixa etapas manuais avançadas)
create or replace function public.apply_classification_to_lead(p_conversation uuid, p_class text)
returns void language sql security definer set search_path = '' as $$
  update public.leads set etapa_crm = 'interessado'
    where conversation_id = p_conversation and p_class = 'interessado' and etapa_crm in ('novo', 'abordado', 'respondeu');
$$;
revoke execute on function public.apply_classification_to_lead from public, anon, authenticated;

-- ─── Worker: classificou uma mensagem recebida ────────────────────────
-- Regras de atualização da conversa:
--  • correção manual do usuário vence sempre (exceto opt-out, que é segurança e sempre aplica)
--  • "neutro" não apaga uma classificação anterior ("ok", "bom dia" depois de "quanto custa?")
create or replace function public.worker_classify_message(p_message uuid, p_class text, p_motivo text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_msg record;
  v_conv record;
begin
  if p_class not in ('interessado', 'pediu_info', 'sem_interesse', 'opt_out', 'neutro') then
    raise exception 'classificação inválida';
  end if;
  update public.messages set classificacao = p_class where id = p_message and direcao = 'entrada'
    returning conversation_id, user_id into v_msg;
  if v_msg is null then return null; end if;
  select * into v_conv from public.conversations where id = v_msg.conversation_id;

  if p_class = 'opt_out' then
    update public.conversations set classificacao = 'opt_out', classificacao_motivo = p_motivo, classificada_em = now(),
      classificacao_manual = false
      where id = v_conv.id;
    perform public.apply_opt_out(v_conv.telefone, v_conv.user_id, v_conv.id, 'auto', p_motivo);
  elsif not v_conv.classificacao_manual and (p_class <> 'neutro' or v_conv.classificacao is null) then
    update public.conversations set classificacao = p_class, classificacao_motivo = p_motivo, classificada_em = now()
      where id = v_conv.id;
    perform public.apply_classification_to_lead(v_conv.id, p_class);
  end if;
  return (select classificacao from public.conversations where id = v_conv.id);
end;
$$;
revoke execute on function public.worker_classify_message from public, anon, authenticated;
grant execute on function public.worker_classify_message to service_role;

-- ─── Usuário: corrige a classificação ────────────────────────────────
create or replace function public.inbox_set_classificacao(p_conversation uuid, p_class text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_conv record;
begin
  select * into v_conv from public.conversations where id = p_conversation and user_id = (select auth.uid());
  if v_conv is null then raise exception 'Conversa não encontrada.' using errcode = 'P0001'; end if;
  if p_class not in ('interessado', 'pediu_info', 'sem_interesse', 'opt_out', 'neutro') then
    raise exception 'Classificação inválida.' using errcode = 'P0001';
  end if;

  if v_conv.classificacao = 'opt_out' and p_class <> 'opt_out' then
    -- Só desfaz o bloqueio que nasceu NESTA conversa (engano da regra). Pedido de outro lugar continua valendo.
    if exists (select 1 from public.opt_outs
               where telefone = any (public.br_phone_variants(v_conv.telefone))
                 and (conversation_id is distinct from v_conv.id)) then
      raise exception 'Este telefone pediu para não receber mensagens e continua bloqueado.' using errcode = 'P0001';
    end if;
    delete from public.opt_outs where conversation_id = v_conv.id;
  end if;

  update public.conversations set classificacao = p_class, classificacao_manual = true, classificacao_motivo = null, classificada_em = now()
    where id = v_conv.id;
  if p_class = 'opt_out' then
    perform public.apply_opt_out(v_conv.telefone, v_conv.user_id, v_conv.id, 'manual', 'Marcado pelo usuário');
  else
    perform public.apply_classification_to_lead(v_conv.id, p_class);
  end if;
end;
$$;

-- ─── Usuário: marcar como lida ───────────────────────────────────────
create or replace function public.inbox_mark_read(p_conversation uuid)
returns void language sql security definer set search_path = '' as $$
  update public.conversations set nao_lidas = 0
    where id = p_conversation and user_id = (select auth.uid()) and nao_lidas > 0;
$$;

-- ─── Usuário: assumir conversa (para a automação: follow-ups cancelados) ───
create or replace function public.inbox_set_assumida(p_conversation uuid, p_assumida boolean)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_n integer := 0;
begin
  update public.conversations set assumida = p_assumida
    where id = p_conversation and user_id = (select auth.uid());
  if not found then raise exception 'Conversa não encontrada.' using errcode = 'P0001'; end if;
  if p_assumida then
    update public.send_queue s set status = 'cancelada', erro = 'Conversa assumida por você.', processado_em = now()
      from public.leads l
      where l.conversation_id = p_conversation and s.lead_id = l.id and s.status = 'pendente' and s.tipo = 'followup';
    get diagnostics v_n = row_count;
  end if;
  return v_n;
end;
$$;

-- ─── Usuário: enviar mensagem manual pelo inbox ──────────────────────
create or replace function public.inbox_send(p_conversation uuid, p_texto text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_conv record;
  v_id uuid;
  v_texto text := left(trim(p_texto), 4000);
begin
  if public.whatsapp_limite_instancias(v_user) is null then
    raise exception 'Sua assinatura não está ativa.' using errcode = 'P0001';
  end if;
  select * into v_conv from public.conversations where id = p_conversation and user_id = v_user;
  if v_conv is null then raise exception 'Conversa não encontrada.' using errcode = 'P0001'; end if;
  if char_length(v_texto) = 0 then raise exception 'Escreva uma mensagem.' using errcode = 'P0001'; end if;
  if exists (select 1 from public.opt_outs where telefone = any (public.br_phone_variants(v_conv.telefone))) then
    raise exception 'Este contato pediu para não receber mensagens.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.whatsapp_instances where id = v_conv.instance_id and status <> 'removing') then
    raise exception 'O número desta conversa foi removido.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.send_queue
      where user_id = v_user and tipo = 'manual' and created_at > now() - interval '1 hour') >= 120 then
    raise exception 'Muitas mensagens em pouco tempo. Aguarde alguns minutos.' using errcode = 'P0001';
  end if;
  insert into public.send_queue (user_id, instance_id, telefone, mensagem, tipo)
    values (v_user, v_conv.instance_id, v_conv.telefone, v_texto, 'manual')
    returning id into v_id;
  -- Responder à mão = assumir a conversa (follow-ups automáticos param)
  perform public.inbox_set_assumida(p_conversation, true);
  return v_id;
end;
$$;

revoke execute on function public.inbox_set_classificacao, public.inbox_mark_read, public.inbox_set_assumida, public.inbox_send
  from public, anon;
grant execute on function public.inbox_set_classificacao, public.inbox_mark_read, public.inbox_set_assumida, public.inbox_send
  to authenticated;
