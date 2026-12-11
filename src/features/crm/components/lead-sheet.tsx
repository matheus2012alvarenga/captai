"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { Ban, Building2, CalendarClock, Check, CheckCheck, Globe, Loader2, MessageSquare, RefreshCw, Save, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { companyAge, formatCnpj, titleCase } from "@/features/companies/format";
import type { MessageView } from "@/features/inbox/types";
import { checkLeadSite, type SiteStatus } from "@/features/sites/actions";
import { SiteBadge, linkSeguro } from "@/features/sites/site-badge";
import { formatNumero } from "@/features/whatsapp/types";
import { cn } from "@/lib/utils";
import { getLeadDetail, updateLead } from "../actions";
import { ETAPAS, ETAPA_INFO, leadName, scoreTone, type Etapa, type LeadView } from "../types";

type Detail = Extract<Awaited<ReturnType<typeof getLeadDetail>>, { ok: true }>["data"];

const input =
  "h-9 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20 aria-invalid:border-danger disabled:bg-surface";

/** ISO → valor do <input type="datetime-local"> (horário de Brasília) */
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const p = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(d);
  return p.replace(" ", "T");
}
/** datetime-local (Brasília) → ISO com fuso */
const fromLocalInput = (v: string) => (v ? `${v}:00-03:00` : null);

export function LeadSheet({ leadId, onOpenChange, onSaved }: { leadId: string | null; onOpenChange: (open: boolean) => void; onSaved?: (lead: LeadView) => void }) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!leadId) return;
    setDetail(null);
    setErro(null);
    let vivo = true;
    void getLeadDetail(leadId).then((r) => {
      if (!vivo) return;
      if (r.ok) setDetail(r.data);
      else setErro(r.error);
    });
    return () => {
      vivo = false;
    };
  }, [leadId]);

  return (
    <Sheet open={!!leadId} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto bg-white p-0 sm:max-w-xl">
        {!detail ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-sm text-ink-muted">
            <SheetTitle className="sr-only">Contato</SheetTitle>
            {erro ?? <Loader2 className="size-5 animate-spin" aria-label="Carregando" />}
          </div>
        ) : (
          <LeadForm
            key={detail.lead.id + detail.lead.updated_at}
            detail={detail}
            onSaved={(l) => {
              setDetail((d) => (d ? { ...d, lead: l } : d));
              onSaved?.(l);
            }}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function LeadForm({ detail, onSaved }: { detail: Detail; onSaved: (l: LeadView) => void }) {
  const { lead, empresa, mensagens, optOut } = detail;
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    etapa_crm: lead.etapa_crm,
    nome_empresa: lead.nome_empresa ?? "",
    email: lead.email ?? "",
    valor: lead.valor_estimado !== null ? String(lead.valor_estimado).replace(".", ",") : "",
    proxima_tarefa: lead.proxima_tarefa ?? "",
    proxima_tarefa_em: toLocalInput(lead.proxima_tarefa_em),
    notas: lead.notas ?? "",
    tags: lead.tags,
  });
  const [novaTag, setNovaTag] = useState("");
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k === "valor" ? "valor_estimado" : k]: "" }));
  };

  const valorNum = form.valor.trim() ? Number(form.valor.replace(/\./g, "").replace(",", ".")) : null;
  const salvar = (extra?: { etapa_crm?: Etapa; tags?: string[] }) =>
    start(async () => {
      if (valorNum !== null && Number.isNaN(valorNum)) {
        setErrors({ valor_estimado: "Use só números, ex.: 1.500,00" });
        return;
      }
      const r = await updateLead(lead.id, {
        etapa_crm: extra?.etapa_crm ?? form.etapa_crm,
        tags: extra?.tags ?? form.tags,
        valor_estimado: valorNum,
        notas: form.notas,
        proxima_tarefa: form.proxima_tarefa,
        proxima_tarefa_em: form.proxima_tarefa.trim() ? fromLocalInput(form.proxima_tarefa_em) : null,
        ...(lead.origem === "importado" ? { nome_empresa: form.nome_empresa, email: form.email } : {}),
      });
      if (!r.ok) {
        setErrors(r.fieldErrors ?? {});
        toast.error(r.error);
        return;
      }
      onSaved(r.data);
      toast.success("Contato salvo.");
    });

  const addTag = () => {
    const t = novaTag.trim().toLowerCase();
    if (!t || form.tags.includes(t)) return setNovaTag("");
    if (form.tags.length >= 10) return void toast.error("Use até 10 tags.");
    set("tags", [...form.tags, t]);
    setNovaTag("");
  };

  const endereco = empresa
    ? [titleCase([empresa.logradouro, empresa.numero].filter(Boolean).join(", ")), titleCase(empresa.bairro), `${titleCase(empresa.municipio)}/${empresa.uf}`, empresa.cep]
        .filter(Boolean)
        .join(" · ")
    : null;

  return (
    <>
      <div className="sticky top-0 z-10 border-b border-line bg-white/95 p-5 pr-14 backdrop-blur">
        <SheetTitle className="text-lg font-bold tracking-tight text-ink">{leadName(lead)}</SheetTitle>
        <SheetDescription className="mt-0.5 text-sm text-ink-muted">
          {formatNumero(lead.telefone)}
          {lead.campanha ? ` · ${lead.campanha}` : lead.origem === "importado" ? " · Importado" : ""}
        </SheetDescription>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="etapa">
            Etapa
          </label>
          <select
            id="etapa"
            value={form.etapa_crm}
            onChange={(e) => {
              const etapa = e.target.value as Etapa;
              set("etapa_crm", etapa);
              salvar({ etapa_crm: etapa });
            }}
            disabled={pending}
            className={cn("h-8 rounded-full border-0 px-3 text-xs font-medium outline-none focus-visible:ring-3 focus-visible:ring-brand/20", ETAPA_INFO[form.etapa_crm].cls)}
          >
            {ETAPAS.map((e) => (
              <option key={e} value={e}>
                {ETAPA_INFO[e].label}
              </option>
            ))}
          </select>
          <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums", scoreTone(lead.score))} title="Pontuação do lead (0–100)">
            {lead.score} pts
          </span>
          {optOut && (
            <span className="flex items-center gap-1 rounded-full bg-danger-soft px-2.5 py-1 text-xs font-medium text-danger">
              <Ban className="size-3" /> Opt-out
            </span>
          )}
          {lead.conversation_id && (
            <Link href={`/app/conversas?c=${lead.conversation_id}`} className="ml-auto flex items-center gap-1 text-xs font-medium text-brand hover:underline">
              <MessageSquare className="size-3.5" /> Abrir conversa
            </Link>
          )}
        </div>
      </div>

      <div className="space-y-6 p-5">
        {/* Pontuação */}
        <section className="rounded-xl bg-surface/60 p-3.5">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-ink-muted uppercase">
            <Sparkles className="size-3.5" /> Por que {lead.score} pontos
          </h3>
          {lead.score_motivos.length ? (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {lead.score_motivos.map((m) => (
                <li key={m} className="rounded-full bg-white px-2 py-0.5 text-xs text-ink shadow-sm">
                  {m}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-xs text-ink-muted">Ainda sem sinais. A pontuação sobe quando o contato responde rápido, pergunta preço, demonstra interesse…</p>
          )}
        </section>

        {/* Negócio */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-ink">Negócio</h3>
          {lead.origem === "importado" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Nome" error={errors.nome_empresa}>
                {(id) => <input id={id} className={input} value={form.nome_empresa} maxLength={120} onChange={(e) => set("nome_empresa", e.target.value)} aria-invalid={!!errors.nome_empresa} />}
              </Field>
              <Field label="E-mail" error={errors.email}>
                {(id) => <input id={id} type="email" className={input} value={form.email} maxLength={120} onChange={(e) => set("email", e.target.value)} aria-invalid={!!errors.email} />}
              </Field>
            </div>
          )}
          <Field label="Valor estimado (R$)" error={errors.valor_estimado}>
            {(id) => (
              <input
                id={id}
                inputMode="decimal"
                placeholder="Ex.: 1.500,00"
                className={cn(input, "tabular-nums")}
                value={form.valor}
                onChange={(e) => set("valor", e.target.value.replace(/[^\d.,]/g, ""))}
                aria-invalid={!!errors.valor_estimado}
              />
            )}
          </Field>
          <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
            <Field label="Próxima tarefa" error={errors.proxima_tarefa}>
              {(id) => (
                <input id={id} className={input} placeholder="Ex.: Ligar para apresentar proposta" maxLength={200} value={form.proxima_tarefa} onChange={(e) => set("proxima_tarefa", e.target.value)} />
              )}
            </Field>
            <Field label="Quando" error={errors.proxima_tarefa_em}>
              {(id) => (
                <input id={id} type="datetime-local" className={input} value={form.proxima_tarefa_em} disabled={!form.proxima_tarefa.trim()} onChange={(e) => set("proxima_tarefa_em", e.target.value)} />
              )}
            </Field>
          </div>
          <Field label="Notas" error={errors.notas}>
            {(id) => (
              <textarea
                id={id}
                rows={4}
                maxLength={4000}
                className={cn(input, "h-auto resize-y py-2 leading-relaxed")}
                placeholder="O que você sabe sobre este contato?"
                value={form.notas}
                onChange={(e) => set("notas", e.target.value)}
              />
            )}
          </Field>
          <div className="space-y-1.5">
            <span className="text-sm font-medium text-ink">Tags</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {form.tags.map((t) => (
                <span key={t} className="flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-xs text-ink">
                  {t}
                  <button type="button" aria-label={`Remover tag ${t}`} onClick={() => set("tags", form.tags.filter((x) => x !== t))} className="text-ink-muted hover:text-danger">
                    <X className="size-3" />
                  </button>
                </span>
              ))}
              <input
                value={novaTag}
                onChange={(e) => setNovaTag(e.target.value.slice(0, 24))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    addTag();
                  }
                }}
                onBlur={addTag}
                placeholder="+ tag"
                aria-label="Nova tag"
                className="h-7 w-28 rounded-full border border-dashed border-line px-2.5 text-xs outline-none focus-visible:border-brand"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <Button onClick={() => salvar()} disabled={pending} className="bg-brand text-white hover:bg-brand-hover">
              {pending ? <Loader2 className="animate-spin" /> : <Save />} Salvar
            </Button>
          </div>
        </section>

        {/* Empresa */}
        {empresa && (
          <section className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
              <Building2 className="size-4 text-ink-muted" /> Empresa (Receita Federal)
            </h3>
            <dl className="grid grid-cols-1 gap-x-3 gap-y-0.5 text-sm sm:grid-cols-[110px_minmax(0,1fr)] sm:gap-y-1.5 [&>dt:not(:first-child)]:max-sm:mt-2">
              <dt className="text-ink-muted">CNPJ</dt>
              <dd className="text-ink tabular-nums">{formatCnpj(empresa.cnpj)}</dd>
              {empresa.razao_social && (
                <>
                  <dt className="text-ink-muted">Razão social</dt>
                  <dd className="text-ink">{titleCase(empresa.razao_social)}</dd>
                </>
              )}
              <dt className="text-ink-muted">Endereço</dt>
              <dd className="text-ink">{endereco || "—"}</dd>
              <dt className="text-ink-muted">Telefone</dt>
              <dd className="text-ink tabular-nums">{formatNumero(lead.telefone)}</dd>
              <dt className="text-ink-muted">Abertura</dt>
              <dd className="text-ink">
                {empresa.data_abertura ? `${new Date(`${empresa.data_abertura}T12:00:00-03:00`).toLocaleDateString("pt-BR")} · ${companyAge(empresa.data_abertura)}` : "—"}
              </dd>
              {empresa.porte && (
                <>
                  <dt className="text-ink-muted">Porte</dt>
                  <dd className="text-ink">{empresa.porte}</dd>
                </>
              )}
              <dt className="text-ink-muted">Site</dt>
              <dd>
                <SiteRow
                  leadId={lead.id}
                  inicial={{ has: empresa.has_website, url: empresa.website_url, motivo: empresa.site_motivo, verificadoEm: empresa.site_verificado_em }}
                />
              </dd>
            </dl>
          </section>
        )}

        {/* Histórico */}
        <section className="space-y-2">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
            <CalendarClock className="size-4 text-ink-muted" /> Histórico da conversa
          </h3>
          {mensagens.length === 0 ? (
            <p className="text-sm text-ink-muted">{lead.abordado_em ? "Sem mensagens registradas." : "Ainda não recebeu mensagem."}</p>
          ) : (
            <ol className="space-y-1.5 rounded-xl bg-[#F4F4F2] p-3">
              {mensagens.map((m) => (
                <HistItem key={m.id} m={m} />
              ))}
            </ol>
          )}
        </section>
      </div>
    </>
  );
}

function HistItem({ m }: { m: MessageView }) {
  const saida = m.direcao === "saida";
  const q = m.enviada_em ?? m.created_at;
  return (
    <li className={cn("flex", saida ? "justify-end" : "justify-start")}>
      <div className={cn("max-w-[85%] rounded-lg px-2.5 py-1.5 text-[13px] leading-snug whitespace-pre-wrap text-ink shadow-[0_1px_0.5px_rgba(0,0,0,0.08)]", saida ? "bg-[#D9FDD3]" : "bg-white")} style={{ overflowWrap: "anywhere" }}>
        {m.conteudo}
        <span className="mt-0.5 flex items-center justify-end gap-1 text-[10px] text-ink-muted">
          {new Date(q).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
          {saida && (m.status === "lida" ? <CheckCheck className="size-3 text-[#53BDEB]" /> : m.status === "entregue" ? <CheckCheck className="size-3" /> : <Check className="size-3" />)}
        </span>
      </div>
    </li>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: (id: string) => React.ReactNode }) {
  const id = `f-${label.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      {children(id)}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}


/** Situação do site + "Verificar agora" (DNS + HTTP no servidor, grátis). */
function SiteRow({ leadId, inicial }: { leadId: string; inicial: SiteStatus }) {
  const [st, setSt] = useState(inicial);
  const [pending, start] = useTransition();
  const verificar = () =>
    start(async () => {
      const r = await checkLeadSite(leadId);
      if (!r.ok) return void toast.error(r.error);
      setSt(r.data);
      toast.success(r.data.has === true ? "Esta empresa tem site." : r.data.has === false ? "Não encontramos site desta empresa." : "Não deu para confirmar agora.");
    });
  const quando = st.verificadoEm ? new Date(st.verificadoEm).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : null;
  return (
    <div className="space-y-1 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        {st.has === true && linkSeguro(st.url) ? (
          <a href={linkSeguro(st.url)!} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-w-0 items-center gap-1 break-all text-brand hover:underline">
            <Globe className="size-3.5" /> {linkSeguro(st.url)!.replace(/^https?:\/\//, "")}
          </a>
        ) : st.has === false ? (
          <SiteBadge has={false} />
        ) : (
          <span className="text-ink-muted">{quando ? "Não deu para confirmar" : "Ainda não verificado"}</span>
        )}
        <button type="button" onClick={verificar} disabled={pending} className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-brand hover:bg-brand-soft disabled:opacity-60">
          {pending ? <Loader2 className="size-3 animate-spin" /> : <RefreshCw className="size-3" />} {pending ? "Verificando…" : quando ? "Verificar de novo" : "Verificar agora"}
        </button>
      </div>
      {quando && <p className="text-xs text-ink-muted">Verificado em {quando}{st.motivo ? ` · ${st.motivo}` : ""}</p>}
    </div>
  );
}
