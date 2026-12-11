-- Etapa 5: base de empresas (Receita Federal) + nichos + busca
-- companies e cnae_aliases são somente leitura para usuários; quem escreve é o
-- script de import (service_role).

-- ─── Nichos → CNAEs ───────────────────────────────────────────────────
create table public.cnae_aliases (
  slug text primary key,
  nome text not null,
  categoria text not null,
  termos text[] not null,
  cnaes text[] not null check (cardinality(cnaes) > 0)
);
create index cnae_aliases_termos_idx on public.cnae_aliases using gin (termos);

alter table public.cnae_aliases enable row level security;
create policy "cnae_aliases: leitura para usuários logados"
  on public.cnae_aliases for select to authenticated using (true);

-- ─── Empresas (só o necessário, para caber no plano grátis) ──────────
create table public.companies (
  cnpj text primary key check (cnpj ~ '^[0-9A-Z]{12}[0-9]{2}$'),  -- já aceita o CNPJ alfanumérico
  nome_fantasia text,
  razao_social text,
  cnae_principal text not null,
  porte text check (porte in ('MEI', 'ME', 'EPP', 'DEMAIS')),
  matriz boolean not null default true,
  data_abertura date,
  logradouro text,
  numero text,
  bairro text,
  cep text,
  municipio text not null,
  municipio_ibge integer,
  uf text not null check (uf ~ '^[A-Z]{2}$'),
  ddd1 smallint,
  telefone1 text,                 -- E.164 (+55…)
  ddd2 smallint,
  telefone2 text,                 -- E.164
  telefone text not null,         -- principal: o celular, se houver; senão o telefone1
  is_celular boolean not null default false,
  email text,
  ref_mes text not null,          -- mês da base da Receita (AAAA-MM) que trouxe a linha
  atualizado_em timestamptz not null default now()
);

create index companies_busca_idx on public.companies (uf, municipio_ibge, cnae_principal);
create index companies_bairro_idx on public.companies (municipio_ibge, bairro);
create index companies_telefone_idx on public.companies (telefone);

alter table public.companies enable row level security;
-- Só quem tem assinatura ativa (ou em teste) consulta a base
create policy "companies: leitura para assinantes"
  on public.companies for select to authenticated
  using ((select public.has_active_subscription()));

-- ─── Histórico dos imports (mostra "base atualizada em…" e a cobertura) ─
create table public.receita_imports (
  id bigint generated always as identity primary key,
  ref_mes text not null,
  ufs text[] not null,
  total integer not null,
  removidas integer not null default 0,
  tamanho_mb numeric,
  iniciado_em timestamptz not null,
  concluido_em timestamptz not null default now()
);
alter table public.receita_imports enable row level security;
create policy "receita_imports: leitura para usuários logados"
  on public.receita_imports for select to authenticated using (true);

-- ─── Busca de empresas ────────────────────────────────────────────────
-- security invoker: respeita a RLS de quem chama (só assinantes enxergam).
create or replace function public.search_companies(
  p_municipio_ibge integer,
  p_cnaes text[],
  p_bairros text[] default null,
  p_portes text[] default null,
  p_aberta_desde date default null,   -- ex.: hoje - 1 ano = "empresas novas"
  p_aberta_ate date default null,     -- ex.: hoje - 5 anos = "mais de 5 anos"
  p_so_matriz boolean default false,
  p_so_celular boolean default false,
  p_excluir_cnpjs text[] default null,
  p_limit integer default 50,
  p_offset integer default 0
)
returns table (
  cnpj text,
  nome_fantasia text,
  razao_social text,
  cnae_principal text,
  porte text,
  matriz boolean,
  data_abertura date,
  logradouro text,
  numero text,
  bairro text,
  cep text,
  municipio text,
  uf text,
  telefone text,
  is_celular boolean,
  email text,
  total bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.cnpj, c.nome_fantasia, c.razao_social, c.cnae_principal, c.porte, c.matriz,
         c.data_abertura, c.logradouro, c.numero, c.bairro, c.cep, c.municipio, c.uf,
         c.telefone, c.is_celular, c.email,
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
    and (p_excluir_cnpjs is null or c.cnpj <> all (p_excluir_cnpjs))
  order by c.is_celular desc, c.data_abertura desc nulls last, c.cnpj
  limit least(greatest(p_limit, 1), 500)
  offset greatest(p_offset, 0);
$$;

-- Bairros de uma cidade (com quantas empresas cada um tem), para o multi-select
create or replace function public.list_bairros(p_municipio_ibge integer, p_cnaes text[] default null)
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
  limit 500;
$$;

revoke execute on function public.search_companies from anon, public;
revoke execute on function public.list_bairros from anon, public;
grant execute on function public.search_companies to authenticated;
grant execute on function public.list_bairros to authenticated;

-- ─── Funções usadas só pelo script de import (service_role) ──────────
create or replace function public.companies_delete_stale(p_ufs text[], p_ref_mes text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare n integer;
begin
  delete from public.companies where uf = any (p_ufs) and ref_mes <> p_ref_mes;
  get diagnostics n = row_count;
  return n;
end;
$$;

create or replace function public.receita_storage_stats()
returns table (banco_mb numeric, companies_mb numeric, companies_linhas bigint)
language sql
security definer
set search_path = ''
as $$
  select round(pg_database_size(current_database()) / 1048576.0, 1),
         round(pg_total_relation_size('public.companies') / 1048576.0, 1),
         (select count(*) from public.companies);
$$;

revoke execute on function public.companies_delete_stale from anon, authenticated, public;
revoke execute on function public.receita_storage_stats from anon, authenticated, public;
grant execute on function public.companies_delete_stale to service_role;
grant execute on function public.receita_storage_stats to service_role;
