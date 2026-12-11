-- =============================================================================
-- Etapa 3 — Tabelas base: profiles, subscriptions, usage
-- RLS em todas as tabelas. Cada usuário só acessa os próprios dados.
-- Escritas em subscriptions/usage só pelo servidor (service_role: webhook do
-- Stripe e funções de backend) — o navegador só lê.
-- =============================================================================

-- Função utilitária: mantém updated_at em dia
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- profiles: 1:1 com auth.users
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text,
  empresa text,
  o_que_vende text,
  ticket_medio numeric(12, 2) check (ticket_medio is null or ticket_medio >= 0),
  diferencial text,
  onboarding_completo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is 'Perfil do usuário (dados usados nos templates de mensagem).';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;

create policy "profiles: ler o próprio"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "profiles: atualizar o próprio"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Cria o profile automaticamente no cadastro (e-mail, magic link ou Google)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, nome)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data ->> 'nome',
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name'
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- subscriptions: espelho da assinatura do Stripe (escrita só pelo webhook)
-- -----------------------------------------------------------------------------
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  price_id text,
  plano text check (plano in ('starter', 'growth', 'pro')),
  intervalo text check (intervalo in ('monthly', 'yearly')),
  status text not null default 'incomplete' check (
    status in ('trialing', 'active', 'past_due', 'canceled', 'incomplete', 'incomplete_expired', 'unpaid', 'paused')
  ),
  trial_end timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.subscriptions is 'Assinatura do Stripe. Escrita apenas pelo servidor (service_role).';

create trigger subscriptions_set_updated_at
  before update on public.subscriptions
  for each row execute function public.set_updated_at();

alter table public.subscriptions enable row level security;

create policy "subscriptions: ler a própria"
  on public.subscriptions for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- usage: consumo mensal (limites aplicados no backend)
-- -----------------------------------------------------------------------------
create table public.usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- primeiro dia do mês de referência (fuso America/Sao_Paulo)
  periodo date not null default (date_trunc('month', now() at time zone 'America/Sao_Paulo'))::date,
  empresas_usadas integer not null default 0 check (empresas_usadas >= 0),
  mensagens_enviadas integer not null default 0 check (mensagens_enviadas >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, periodo)
);

comment on table public.usage is 'Consumo mensal por usuário. Escrita apenas pelo servidor (service_role).';

create trigger usage_set_updated_at
  before update on public.usage
  for each row execute function public.set_updated_at();

alter table public.usage enable row level security;

create policy "usage: ler o próprio"
  on public.usage for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- Helper: o usuário logado tem assinatura válida (trialing/active)?
-- Usado pelo middleware e, nas próximas etapas, por políticas e funções.
-- -----------------------------------------------------------------------------
create or replace function public.has_active_subscription()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1
    from public.subscriptions s
    where s.user_id = (select auth.uid())
      and s.status in ('trialing', 'active')
  );
$$;

revoke execute on function public.has_active_subscription() from public, anon;
grant execute on function public.has_active_subscription() to authenticated;
