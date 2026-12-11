import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Building2, ChevronLeft, ChevronRight, Database, MapPin, Phone, Search, Smartphone } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { AutoSubmitSelect } from "@/features/companies/components/auto-submit-select";
import { companyAge, displayName, formatCnpj, initials, titleCase } from "@/features/companies/format";
import { NICHOS, type Categoria, type Nicho } from "@/features/companies/nichos";
import { formatPhoneBR } from "@/features/companies/phone";
import { getCoverage, listBairros, searchCompanies } from "@/features/companies/queries";
import { ABERTURAS, PAGE_SIZE, PORTES, PORTE_LABEL, searchFiltersSchema } from "@/features/companies/schemas";
import { SiteBadge } from "@/features/sites/site-badge";
import { getMunicipios } from "@/lib/ibge";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Buscar empresas", robots: { index: false } };

type Params = Record<string, string | string[] | undefined>;

const fmtN = (n: number) => n.toLocaleString("pt-BR");
const selectCls =
  "h-10 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20";

const byCategoria = NICHOS.reduce<Record<string, Nicho[]>>((acc, n) => {
  (acc[n.categoria] ??= []).push(n);
  return acc;
}, {} as Record<Categoria, Nicho[]>);

/**
 * ETAPA 5 — Tela de teste da busca de empresas (base da Receita).
 * Na Etapa 6 essa busca é usada pelo onboarding e pelo assistente.
 */
export default async function BuscarPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const coverage = await getCoverage();
  const ufs = coverage?.ufs ?? [];
  const uf = typeof params.uf === "string" && ufs.includes(params.uf) ? params.uf : ufs[0];
  const municipios = uf ? await getMunicipios(uf).catch(() => []) : [];

  const parsed = searchFiltersSchema.safeParse({
    municipioIbge: params.cidade,
    nicho: params.nicho,
    bairros: params.bairro,
    portes: params.porte,
    abertura: params.abertura,
    soMatriz: params.matriz,
    soCelular: params.celular,
    semSite: params.semsite,
    pagina: params.pagina,
  });
  const cidadeId = Number(params.cidade) || undefined;
  const cidadeValida = municipios.some((m) => m.id === cidadeId);
  const filters = parsed.success && cidadeValida ? parsed.data : null;

  const [result, bairros] = await Promise.all([
    filters ? searchCompanies(filters) : Promise.resolve(null),
    cidadeValida && cidadeId ? listBairros(cidadeId, typeof params.nicho === "string" ? params.nicho : undefined) : Promise.resolve([]),
  ]);

  const cidadeNome = municipios.find((m) => m.id === cidadeId)?.nome;
  const nichoNome = NICHOS.find((n) => n.slug === params.nicho)?.nome;
  const selectedBairros = new Set(([] as string[]).concat(params.bairro ?? []));
  const selectedPortes = new Set(([] as string[]).concat(params.porte ?? []));
  const totalPages = result ? Math.max(1, Math.ceil(result.total / PAGE_SIZE)) : 1;

  const pageHref = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (k === "pagina" || v === undefined) continue;
      for (const item of ([] as string[]).concat(v)) q.append(k, item);
    }
    q.set("pagina", String(p));
    return `/app/buscar?${q.toString()}`;
  };

  return (
    <div>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <Link href="/app" className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink">
          <ArrowLeft className="size-4" /> Voltar ao assistente
        </Link>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl text-ink">Buscar empresas</h1>
            <p className="mt-1 text-sm text-ink-muted">Base pública da Receita Federal: empresas ativas e com telefone.</p>
          </div>
          {coverage && (
            <p className="flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1 text-xs text-ink-muted">
              <Database className="size-3.5" /> Base de {coverage.refMes.split("-").reverse().join("/")} · {ufs.join(", ")} ·{" "}
              {fmtN(coverage.total)} empresas
            </p>
          )}
        </div>

        {!coverage ? (
          <div className="card-soft mt-6 p-6 text-sm text-ink-muted">
            A base de empresas ainda não foi importada. Rode <code className="rounded bg-surface px-1.5 py-0.5">npm run receita:importar</code> no
            terminal.
          </div>
        ) : (
          <div className="mt-6 grid gap-6 lg:grid-cols-[320px_1fr]">
            {/* ── Filtros ─────────────────────────────── */}
            <form method="get" className="card-soft h-fit space-y-4 p-5">
              <div className="grid grid-cols-[88px_1fr] gap-2">
                <label className="space-y-1.5">
                  <span className="text-xs font-medium text-ink">Estado</span>
                  <AutoSubmitSelect name="uf" defaultValue={uf} className={selectCls}>
                    {ufs.map((u) => (
                      <option key={u}>{u}</option>
                    ))}
                  </AutoSubmitSelect>
                </label>
                <label className="space-y-1.5">
                  <span className="text-xs font-medium text-ink">Cidade</span>
                  <AutoSubmitSelect name="cidade" defaultValue={cidadeValida ? cidadeId : ""} className={selectCls}>
                    <option value="" disabled>
                      Escolha…
                    </option>
                    {municipios.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nome}
                      </option>
                    ))}
                  </AutoSubmitSelect>
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-ink">Tipo de negócio</span>
                <select name="nicho" defaultValue={typeof params.nicho === "string" ? params.nicho : ""} className={selectCls}>
                  <option value="" disabled>
                    Escolha…
                  </option>
                  {Object.entries(byCategoria).map(([cat, list]) => (
                    <optgroup key={cat} label={cat}>
                      {list.map((n) => (
                        <option key={n.slug} value={n.slug}>
                          {n.nome}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>

              {bairros.length > 0 && (
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-ink">
                    Bairros <span className="font-normal text-ink-muted">(Ctrl+clique para vários; vazio = todos)</span>
                  </span>
                  <select name="bairro" multiple defaultValue={[...selectedBairros]} className={cn(selectCls, "h-36 py-1.5")}>
                    {bairros.map((b) => (
                      <option key={b.bairro} value={b.bairro}>
                        {titleCase(b.bairro)} ({fmtN(b.total)})
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <fieldset className="space-y-1.5">
                <legend className="text-xs font-medium text-ink">Porte</legend>
                <div className="grid grid-cols-2 gap-1.5">
                  {PORTES.map((p) => (
                    <label key={p} className="flex items-center gap-2 text-sm text-ink">
                      <input type="checkbox" name="porte" value={p} defaultChecked={selectedPortes.has(p)} className="size-4 accent-[var(--brand)]" />
                      {PORTE_LABEL[p]}
                    </label>
                  ))}
                </div>
              </fieldset>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-ink">Tempo de abertura</span>
                <select name="abertura" defaultValue={typeof params.abertura === "string" ? params.abertura : "qualquer"} className={selectCls}>
                  {Object.entries(ABERTURAS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="space-y-1.5">
                <label className="flex items-center gap-2 text-sm text-ink">
                  <input type="checkbox" name="celular" value="1" defaultChecked={params.celular === "1"} className="size-4 accent-[var(--brand)]" />
                  Só celular (pode ter WhatsApp)
                </label>
                <label className="flex items-center gap-2 text-sm text-ink">
                  <input type="checkbox" name="matriz" value="1" defaultChecked={params.matriz === "1"} className="size-4 accent-[var(--brand)]" />
                  Só matriz (sem filiais)
                </label>
                <label className="flex items-start gap-2 text-sm text-ink">
                  <input type="checkbox" name="semsite" value="1" defaultChecked={params.semsite === "1"} className="mt-0.5 size-4 accent-[var(--brand)]" />
                  <span>
                    Só empresas sem site
                    <span className="block text-xs text-ink-muted">Verificação gratuita, feita aos poucos em segundo plano</span>
                  </span>
                </label>
              </div>

              <button type="submit" className={cn(buttonVariants(), "h-10 w-full bg-brand text-white hover:bg-brand-hover")}>
                <Search /> Buscar
              </button>
            </form>

            {/* ── Resultados ──────────────────────────── */}
            <section aria-live="polite" className="min-w-0">
              {!result ? (
                <div className="card-soft grid place-items-center gap-2 p-10 text-center text-sm text-ink-muted">
                  <Building2 className="size-8 text-ink-muted/60" />
                  Escolha a cidade e o tipo de negócio para ver as empresas.
                </div>
              ) : result.error ? (
                <div className="rounded-xl border border-danger/30 bg-danger-soft p-4 text-sm text-danger">{result.error}</div>
              ) : (
                <>
                  <p className="mb-3 text-lg text-ink">
                    Encontrei <strong>{fmtN(result.total)}</strong> {result.total === 1 ? "empresa" : "empresas"} · {nichoNome} em {cidadeNome}
                  </p>
                  {result.rows.length === 0 ? (
                    <div className="card-soft p-8 text-center text-sm text-ink-muted">Nenhuma empresa com esses filtros. Tente tirar algum filtro.</div>
                  ) : (
                    <ul className="card-soft divide-y divide-line overflow-hidden">
                      {result.rows.map((c) => {
                        const name = displayName(c);
                        return (
                          <li key={c.cnpj} className="flex gap-3 p-4">
                            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand">
                              {initials(name)}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                <p className="truncate font-medium text-ink">{name}</p>
                                {c.porte && <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] text-ink-muted">{c.porte}</span>}
                                {!c.matriz && <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] text-ink-muted">Filial</span>}
                                <SiteBadge has={c.has_website} url={c.website_url} />
                              </div>
                              <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-ink-muted">
                                <MapPin className="size-3 shrink-0" />
                                {[titleCase(c.logradouro), c.numero, titleCase(c.bairro)].filter(Boolean).join(", ")}
                              </p>
                              <p className="mt-0.5 text-xs text-ink-muted">
                                CNPJ {formatCnpj(c.cnpj)} · aberta há {companyAge(c.data_abertura)}
                              </p>
                            </div>
                            <p className="flex shrink-0 items-start gap-1 text-sm whitespace-nowrap text-ink tabular-nums">
                              {c.is_celular ? <Smartphone className="mt-0.5 size-3.5 text-success" /> : <Phone className="mt-0.5 size-3.5 text-ink-muted" />}
                              {formatPhoneBR(c.telefone)}
                            </p>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {totalPages > 1 && (
                    <nav className="mt-4 flex items-center justify-between text-sm" aria-label="Paginação">
                      {filters && filters.pagina > 1 ? (
                        <Link href={pageHref(filters.pagina - 1)} className={buttonVariants({ variant: "outline" })}>
                          <ChevronLeft /> Anterior
                        </Link>
                      ) : (
                        <span />
                      )}
                      <span className="text-ink-muted">
                        Página {filters?.pagina} de {fmtN(totalPages)}
                      </span>
                      {filters && filters.pagina < totalPages ? (
                        <Link href={pageHref(filters.pagina + 1)} className={buttonVariants({ variant: "outline" })}>
                          Próxima <ChevronRight />
                        </Link>
                      ) : (
                        <span />
                      )}
                    </nav>
                  )}
                </>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
