-- Acesso cortesia: e-mails que usam o plano Pro de graça, sem Stripe e sem vencimento.
--
-- Como funciona:
--  - a lista fica na tabela acessos_cortesia (só o service_role mexe; nada pelo site);
--  - quando a conta com esse e-mail é criada (ou confirma o e-mail), recebe uma assinatura
--    'active', plano 'pro', marcada como cortesia, válida até 2099;
--  - SÓ libera com e-mail confirmado: ninguém ganha o acesso só por digitar o e-mail no cadastro.
--
-- Para dar cortesia a outra pessoa (SQL Editor do Supabase):
--   insert into public.acessos_cortesia (email) values ('pessoa@exemplo.com');
--   select public.aplicar_cortesia(id) from auth.users where lower(email) = 'pessoa@exemplo.com';
-- Para tirar: delete from public.acessos_cortesia where email = '...'; e
--   update public.subscriptions set status = 'canceled', cortesia = false where user_id = (...);

alter table public.subscriptions add column if not exists cortesia boolean not null default false;

create table if not exists public.acessos_cortesia (
  email text primary key check (email = lower(trim(email))),
  motivo text,
  criado_em timestamptz not null default now()
);
alter table public.acessos_cortesia enable row level security;
revoke all on public.acessos_cortesia from anon, authenticated;

create or replace function public.aplicar_cortesia(p_user uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
begin
  select lower(u.email) into v_email
  from auth.users u
  where u.id = p_user and u.email_confirmed_at is not null;
  if v_email is null or not exists (select 1 from public.acessos_cortesia c where c.email = v_email) then
    return false;
  end if;
  insert into public.subscriptions (user_id, plano, intervalo, status, current_period_end, cancel_at_period_end, cortesia)
    values (p_user, 'pro', 'monthly', 'active', '2099-12-31T23:59:59Z', false, true)
  on conflict (user_id) do update
    set plano = 'pro', status = 'active', current_period_end = '2099-12-31T23:59:59Z',
        cancel_at_period_end = false, trial_end = null, cortesia = true, updated_at = now();
  return true;
end;
$$;
revoke execute on function public.aplicar_cortesia(uuid) from public, anon, authenticated;

create or replace function public.cortesia_ao_confirmar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email_confirmed_at is not null then
    perform public.aplicar_cortesia(new.id);
  end if;
  return new;
end;
$$;
revoke execute on function public.cortesia_ao_confirmar() from public, anon, authenticated;

drop trigger if exists on_auth_user_cortesia on auth.users;
create trigger on_auth_user_cortesia
  after insert or update of email_confirmed_at on auth.users
  for each row execute function public.cortesia_ao_confirmar();

-- Dono do produto
insert into public.acessos_cortesia (email, motivo)
  values ('matheus2012.alvarenga@gmail.com', 'Dono do produto')
  on conflict (email) do nothing;

-- Se a conta já existir, aplica agora
select public.aplicar_cortesia(u.id) from auth.users u where lower(u.email) in (select email from public.acessos_cortesia);
