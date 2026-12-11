"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Download, FileUp, Loader2, Search, Tag, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { titleCase } from "@/features/companies/format";
import { formatNumero } from "@/features/whatsapp/types";
import { cn } from "@/lib/utils";
import { addTagToContacts, deleteContacts } from "../actions";
import type { ContactsFilter } from "../schemas";
import { ETAPAS, ETAPA_INFO, leadName, scoreTone, type LeadView } from "../types";
import { ImportDialog } from "./import-dialog";
import { LeadSheet } from "./lead-sheet";

const fmtN = (n: number) => n.toLocaleString("pt-BR");
const sel = "h-9 rounded-lg border border-line bg-white px-2.5 text-sm text-ink outline-none focus-visible:border-brand";

export function ContactsView({
  rows,
  total,
  pageSize,
  filtro,
  opcoes,
}: {
  rows: LeadView[];
  total: number;
  pageSize: number;
  filtro: ContactsFilter;
  opcoes: { campanhas: { id: string; nome: string }[]; tags: string[] };
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [navegando, startNav] = useTransition();
  const [pending, start] = useTransition();
  const [busca, setBusca] = useState(filtro.q ?? "");
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [aberto, setAberto] = useState<string | null>(null);
  const [importar, setImportar] = useState(false);
  const [tagDialog, setTagDialog] = useState(false);
  const [novaTag, setNovaTag] = useState("");
  const [apagar, setApagar] = useState(false);

  const pagina = filtro.pagina ?? 1;
  const paginas = Math.max(1, Math.ceil(total / pageSize));
  const temFiltro = !!(filtro.q || filtro.etapa || filtro.tag || filtro.campanha);

  const setParam = (k: string, v: string | undefined) => {
    const p = new URLSearchParams(params.toString());
    if (v) p.set(k, v);
    else p.delete(k);
    if (k !== "pagina") p.delete("pagina");
    setMarcados(new Set());
    startNav(() => router.replace(`${pathname}?${p.toString()}`, { scroll: false }));
  };

  // Busca com pequeno atraso
  useEffect(() => {
    if ((filtro.q ?? "") === busca.trim()) return;
    const t = setTimeout(() => setParam("q", busca.trim() || undefined), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só quando o texto muda
  }, [busca]);

  const exportHref = `/app/contatos/exportar?${new URLSearchParams(Object.entries(filtro).filter(([k, v]) => v && k !== "pagina") as [string, string][]).toString()}`;
  const todos = rows.length > 0 && rows.every((r) => marcados.has(r.id));
  const importadosMarcados = rows.filter((r) => marcados.has(r.id) && r.origem === "importado").length;
  const toggle = (id: string) =>
    setMarcados((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Contatos</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {fmtN(total)} {total === 1 ? "contato" : "contatos"}
            {temFiltro ? " com estes filtros" : ""}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setImportar(true)}>
            <FileUp /> Importar CSV
          </Button>
          <a href={exportHref} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-sm font-medium text-ink hover:bg-surface" download>
            <Download className="size-4" /> Exportar
          </a>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-0 flex-1 basis-56">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar nome, telefone, CNPJ, bairro…"
            aria-label="Buscar contatos"
            className="h-9 w-full rounded-lg border border-line bg-white pr-3 pl-9 text-sm text-ink outline-none focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20"
          />
        </label>
        <select aria-label="Etapa" className={sel} value={filtro.etapa ?? ""} onChange={(e) => setParam("etapa", e.target.value || undefined)}>
          <option value="">Todas as etapas</option>
          {ETAPAS.map((e) => (
            <option key={e} value={e}>
              {ETAPA_INFO[e].label}
            </option>
          ))}
        </select>
        <select aria-label="Tag" className={sel} value={filtro.tag ?? ""} onChange={(e) => setParam("tag", e.target.value || undefined)}>
          <option value="">Todas as tags</option>
          {opcoes.tags.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select aria-label="Origem" className={cn(sel, "max-w-[200px]")} value={filtro.campanha ?? ""} onChange={(e) => setParam("campanha", e.target.value || undefined)}>
          <option value="">Todas as origens</option>
          <option value="importados">Importados</option>
          {opcoes.campanhas.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
        <select aria-label="Ordenar" className={sel} value={filtro.ordem ?? "recentes"} onChange={(e) => setParam("ordem", e.target.value === "recentes" ? undefined : e.target.value)}>
          <option value="recentes">Mais recentes</option>
          <option value="score">Maior pontuação</option>
          <option value="nome">Nome (A–Z)</option>
        </select>
        {navegando && <Loader2 className="size-4 animate-spin text-ink-muted" aria-label="Carregando" />}
      </div>

      {/* Ações em lote */}
      {marcados.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm text-white">
          <span className="font-medium">{marcados.size} selecionados</span>
          <button type="button" onClick={() => setTagDialog(true)} className="ml-auto flex h-8 items-center gap-1.5 rounded-lg px-2.5 hover:bg-white/10">
            <Tag className="size-4" /> Adicionar tag
          </button>
          {importadosMarcados > 0 && (
            <button type="button" onClick={() => setApagar(true)} className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[#FCA5A5] hover:bg-white/10">
              <Trash2 className="size-4" /> Apagar importados ({importadosMarcados})
            </button>
          )}
          <button type="button" onClick={() => setMarcados(new Set())} className="h-8 rounded-lg px-2.5 text-white/70 hover:bg-white/10">
            Limpar
          </button>
        </div>
      )}

      {rows.length === 0 ? (
        <div className="card-soft flex flex-col items-center gap-3 px-6 py-14 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand">
            <Users className="size-5" />
          </span>
          <p className="font-semibold text-ink">{temFiltro ? "Nenhum contato com estes filtros" : "Nenhum contato ainda"}</p>
          <p className="max-w-sm text-sm text-ink-muted">
            {temFiltro ? "Tente mudar a busca ou os filtros." : "As empresas das suas campanhas aparecem aqui. Você também pode importar sua própria lista em CSV."}
          </p>
          {!temFiltro && (
            <div className="mt-2 flex gap-2">
              <Button variant="outline" onClick={() => setImportar(true)}>
                <FileUp /> Importar CSV
              </Button>
              <Link href="/app" className="inline-flex h-9 items-center rounded-lg bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover">
                Criar campanha
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className={cn("card-soft overflow-hidden transition-opacity", navegando && "opacity-60")}>
          {/* Tabela (desktop) */}
          <table className="w-full text-sm max-md:hidden">
            <thead className="border-b border-line bg-surface/50 text-left text-xs text-ink-muted">
              <tr>
                <th className="w-10 px-4 py-2.5">
                  <input
                    type="checkbox"
                    checked={todos}
                    onChange={() => setMarcados(todos ? new Set() : new Set(rows.map((r) => r.id)))}
                    aria-label="Selecionar todos desta página"
                    className="size-4 accent-[var(--color-brand)]"
                  />
                </th>
                <th className="px-2 py-2.5 font-medium">Contato</th>
                <th className="px-2 py-2.5 font-medium">Etapa</th>
                <th className="px-2 py-2.5 font-medium">Pontos</th>
                <th className="px-2 py-2.5 font-medium">Tags</th>
                <th className="px-2 py-2.5 font-medium">Origem</th>
                <th className="px-4 py-2.5 text-right font-medium">Atualizado</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id} className={cn("border-b border-line/70 last:border-0 hover:bg-surface/50", marcados.has(l.id) && "bg-brand-soft/30")}>
                  <td className="px-4 py-2.5">
                    <input type="checkbox" checked={marcados.has(l.id)} onChange={() => toggle(l.id)} aria-label={`Selecionar ${leadName(l)}`} className="size-4 accent-[var(--color-brand)]" />
                  </td>
                  <td className="max-w-[280px] px-2 py-2.5">
                    <button type="button" onClick={() => setAberto(l.id)} className="block max-w-full text-left">
                      <span className="block truncate font-medium text-ink hover:text-brand">{leadName(l)}</span>
                      <span className="block truncate text-xs text-ink-muted">
                        {formatNumero(l.telefone)}
                        {l.bairro ? ` · ${titleCase(l.bairro)}` : ""}
                      </span>
                    </button>
                  </td>
                  <td className="px-2 py-2.5">
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap", ETAPA_INFO[l.etapa_crm].cls)}>{ETAPA_INFO[l.etapa_crm].label}</span>
                  </td>
                  <td className="px-2 py-2.5">
                    <span className={cn("rounded-full px-1.5 py-0.5 text-xs font-semibold tabular-nums", scoreTone(l.score))}>{l.score}</span>
                  </td>
                  <td className="max-w-[180px] px-2 py-2.5">
                    <span className="flex flex-wrap gap-1">
                      {l.tags.slice(0, 3).map((t) => (
                        <button key={t} type="button" onClick={() => setParam("tag", t)} className="rounded bg-surface px-1.5 py-px text-[11px] text-ink-muted hover:text-ink">
                          {t}
                        </button>
                      ))}
                      {l.tags.length > 3 && <span className="text-[11px] text-ink-muted">+{l.tags.length - 3}</span>}
                    </span>
                  </td>
                  <td className="max-w-[160px] truncate px-2 py-2.5 text-xs text-ink-muted">{l.campanha ?? "Importado"}</td>
                  <td className="px-4 py-2.5 text-right text-xs whitespace-nowrap text-ink-muted tabular-nums">
                    {new Date(l.updated_at).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Lista (celular) */}
          <ul className="divide-y divide-line md:hidden">
            {rows.map((l) => (
              <li key={l.id} className={cn("flex items-start gap-3 px-4 py-3", marcados.has(l.id) && "bg-brand-soft/30")}>
                <input type="checkbox" checked={marcados.has(l.id)} onChange={() => toggle(l.id)} aria-label={`Selecionar ${leadName(l)}`} className="mt-1 size-4 accent-[var(--color-brand)]" />
                <button type="button" onClick={() => setAberto(l.id)} className="min-w-0 flex-1 text-left">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium text-ink">{leadName(l)}</span>
                    <span className={cn("shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums", scoreTone(l.score))}>{l.score}</span>
                  </span>
                  <span className="block truncate text-xs text-ink-muted">
                    {formatNumero(l.telefone)} · {l.campanha ?? "Importado"}
                  </span>
                  <span className={cn("mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium", ETAPA_INFO[l.etapa_crm].cls)}>{ETAPA_INFO[l.etapa_crm].label}</span>
                </button>
              </li>
            ))}
          </ul>

          {paginas > 1 && (
            <nav aria-label="Páginas" className="flex items-center justify-between border-t border-line px-4 py-2.5 text-sm text-ink-muted">
              <span className="tabular-nums">
                Página {pagina} de {fmtN(paginas)}
              </span>
              <span className="flex gap-1">
                <Button size="sm" variant="ghost" disabled={pagina <= 1 || navegando} onClick={() => setParam("pagina", String(pagina - 1))} aria-label="Página anterior">
                  <ChevronLeft />
                </Button>
                <Button size="sm" variant="ghost" disabled={pagina >= paginas || navegando} onClick={() => setParam("pagina", String(pagina + 1))} aria-label="Próxima página">
                  <ChevronRight />
                </Button>
              </span>
            </nav>
          )}
        </div>
      )}

      <ImportDialog open={importar} onOpenChange={setImportar} />
      <LeadSheet leadId={aberto} onOpenChange={(o) => !o && setAberto(null)} onSaved={() => router.refresh()} />

      <Dialog open={tagDialog} onOpenChange={setTagDialog}>
        <DialogContent className="bg-white sm:max-w-sm">
          <DialogTitle className="text-lg font-semibold text-ink">Adicionar tag</DialogTitle>
          <DialogDescription className="text-sm text-ink-muted">Nos {marcados.size} contatos selecionados.</DialogDescription>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => {
                const r = await addTagToContacts([...marcados], novaTag);
                if (!r.ok) return void toast.error(r.error);
                toast.success(`Tag “${novaTag.trim().toLowerCase()}” adicionada em ${r.data} contato(s).`);
                setTagDialog(false);
                setNovaTag("");
                setMarcados(new Set());
                router.refresh();
              });
            }}
          >
            <input
              autoFocus
              list="tags-existentes"
              value={novaTag}
              maxLength={24}
              onChange={(e) => setNovaTag(e.target.value)}
              placeholder="Ex.: vip, retornar, bh"
              aria-label="Tag"
              className="h-9 w-full rounded-lg border border-line px-3 text-sm outline-none focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20"
            />
            <datalist id="tags-existentes">
              {opcoes.tags.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setTagDialog(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={pending || !novaTag.trim()} className="bg-brand text-white hover:bg-brand-hover">
                {pending ? <Loader2 className="animate-spin" /> : <Tag />} Adicionar
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={apagar} onOpenChange={setApagar}>
        <DialogContent className="bg-white sm:max-w-md">
          <DialogTitle className="text-lg font-semibold text-ink">Apagar {importadosMarcados} contato(s) importado(s)?</DialogTitle>
          <DialogDescription className="text-sm text-ink-muted">
            Não dá para desfazer. Contatos que vieram de campanhas não são apagados (eles guardam o histórico das métricas).
          </DialogDescription>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setApagar(false)}>
              Voltar
            </Button>
            <Button
              className="bg-danger text-white hover:bg-danger/90"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const ids = rows.filter((r) => marcados.has(r.id) && r.origem === "importado").map((r) => r.id);
                  const r = await deleteContacts(ids);
                  if (!r.ok) return void toast.error(r.error);
                  toast.success(`${r.data} contato(s) apagado(s).`);
                  setApagar(false);
                  setMarcados(new Set());
                  router.refresh();
                })
              }
            >
              {pending ? <Loader2 className="animate-spin" /> : <Trash2 />} Apagar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
