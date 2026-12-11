-- Etapa 6: onboarding + assistente

-- Passo atual do onboarding (para retomar de onde parou)
alter table public.profiles add column if not exists onboarding_passo smallint not null default 1
  check (onboarding_passo between 1 and 4);

-- Oferta escolhida no passo 1 (sites, trafego, social…) — usada nos templates
alter table public.profiles add column if not exists oferta text;

-- Público-alvo salvo (passos 2 e 3 do onboarding; o assistente usa como ponto de partida)
create table public.search_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  uf text check (uf ~ '^[A-Z]{2}$'),
  municipio_ibge integer,
  municipio text,
  bairros text[] not null default '{}',
  nicho text,
  portes text[] not null default '{}',
  abertura text not null default 'qualquer',
  so_matriz boolean not null default false,
  so_celular boolean not null default true,
  excluir_abordadas boolean not null default true,
  sem_site boolean not null default false,
  updated_at timestamptz not null default now()
);

create trigger search_preferences_updated_at before update on public.search_preferences
  for each row execute function public.set_updated_at();

alter table public.search_preferences enable row level security;
create policy "search_preferences: ver as próprias" on public.search_preferences
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "search_preferences: criar as próprias" on public.search_preferences
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "search_preferences: editar as próprias" on public.search_preferences
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Bairros com limite configurável (o parser do assistente precisa da lista completa)
drop function if exists public.list_bairros(integer, text[]);
create or replace function public.list_bairros(p_municipio_ibge integer, p_cnaes text[] default null, p_limit integer default 500)
returns table (bairro text, total bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.bairro, count(*) as total
  from public.companies c
  where c.municipio_ibge = p_municipio_ibge
    and c.bairro is not null and c.bairro <> ''
    and (p_cnaes is null or cardinality(p_cnaes) = 0 or c.cnae_principal = any (p_cnaes))
  group by c.bairro
  order by total desc, c.bairro
  limit least(greatest(p_limit, 1), 5000);
$$;
revoke execute on function public.list_bairros from anon, public;
grant execute on function public.list_bairros to authenticated;

-- Cidades que têm empresas na base (o onboarding só oferece essas)
create or replace function public.list_cidades_disponiveis()
returns table (uf text, municipio_ibge integer, municipio text, total bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.uf, c.municipio_ibge, min(c.municipio), count(*)
  from public.companies c
  where c.municipio_ibge is not null
  group by c.uf, c.municipio_ibge
  order by count(*) desc;
$$;
revoke execute on function public.list_cidades_disponiveis from anon, public;
grant execute on function public.list_cidades_disponiveis to authenticated;

-- ─── Ajustes de desempenho (aplicados depois, no mesmo dia) ───────────
-- list_bairros em plpgsql: o plano genérico da versão SQL com "p_cnaes opcional" levava ~5s
create or replace function public.list_bairros(p_municipio_ibge integer, p_cnaes text[] default null, p_limit integer default 500)
returns table (bairro text, total bigint)
language plpgsql stable security invoker set search_path = ''
as $$
declare
  lim integer := least(greatest(coalesce(p_limit, 500), 1), 5000);
begin
  if p_cnaes is null or cardinality(p_cnaes) = 0 then
    return query
      select c.bairro, count(*)::bigint from public.companies c
      where c.municipio_ibge = p_municipio_ibge and c.bairro is not null and c.bairro <> ''
      group by c.bairro order by 2 desc, 1 limit lim;
  else
    return query
      select c.bairro, count(*)::bigint from public.companies c
      where c.municipio_ibge = p_municipio_ibge and c.cnae_principal = any (p_cnaes) and c.bairro is not null and c.bairro <> ''
      group by c.bairro order by 2 desc, 1 limit lim;
  end if;
end;
$$;
revoke execute on function public.list_bairros from anon, public;
grant execute on function public.list_bairros to authenticated;

-- Resumo de cidades (o import atualiza via refresh_cidades_disponiveis)
create table public.cidades_disponiveis (
  municipio_ibge integer primary key,
  uf text not null,
  municipio text not null,
  total integer not null,
  atualizado_em timestamptz not null default now()
);
alter table public.cidades_disponiveis enable row level security;
create policy "cidades_disponiveis: leitura para usuários logados"
  on public.cidades_disponiveis for select to authenticated using (true);

create or replace function public.refresh_cidades_disponiveis()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare n integer;
begin
  delete from public.cidades_disponiveis where true; -- "where true": o pg_safeupdate bloqueia delete sem where via API
  insert into public.cidades_disponiveis (municipio_ibge, uf, municipio, total)
    select c.municipio_ibge, c.uf, min(c.municipio), count(*)
    from public.companies c where c.municipio_ibge is not null
    group by c.municipio_ibge, c.uf;
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke execute on function public.refresh_cidades_disponiveis from anon, authenticated, public;
grant execute on function public.refresh_cidades_disponiveis to service_role;

create or replace function public.list_cidades_disponiveis()
returns table (uf text, municipio_ibge integer, municipio text, total bigint)
language sql stable security invoker set search_path = ''
as $$
  select d.uf, d.municipio_ibge, d.municipio, d.total::bigint
  from public.cidades_disponiveis d
  order by d.total desc;
$$;

select public.refresh_cidades_disponiveis();
