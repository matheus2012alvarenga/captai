"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertCircle, ArrowUp, Building2, Loader2, MapPin, Phone, Rocket, SlidersHorizontal, Smartphone, Sparkles } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { siteConfig } from "@/config/site";
import { initials } from "@/features/companies/format";
import { ABERTURAS, PORTE_LABEL } from "@/features/companies/schemas";
import { NewCampaignDialog } from "@/features/campaigns/components/new-campaign-dialog";
import { getMessageGenerator } from "@/features/messages/generator";
import { countVariations, validateTemplate } from "@/features/messages/spintax";
import { SiteBadge } from "@/features/sites/site-badge";
import { cn } from "@/lib/utils";
import { askAssistant } from "../actions";
import type { AssistantContext, AssistantReply, Chip } from "../types";

type Msg = { id: number; role: "user"; text: string } | { id: number; role: "assistant"; reply: AssistantReply } | { id: number; role: "error"; text: string };

const fmtN = (n: number) => n.toLocaleString("pt-BR");
const EXAMPLES = ["dentistas em BH no Savassi", "academias em São Paulo, só empresas novas", "pet shops em BH sem MEI"];

export function AssistantChat({ initialReply, initialContext, firstName }: { initialReply: AssistantReply | null; initialContext: AssistantContext; firstName: string }) {
  const reduce = useReducedMotion();
  const [messages, setMessages] = useState<Msg[]>(initialReply ? [{ id: 0, role: "assistant", reply: initialReply }] : []);
  const [context, setContext] = useState<AssistantContext>(initialReply?.context ?? initialContext);
  const [text, setText] = useState("");
  const [pending, startTransition] = useTransition();
  const idRef = useRef(1);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (messages.length > 1) endRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "end" });
  }, [messages.length, pending, reduce]);

  const send = (raw: string) => {
    const value = raw.trim();
    if (!value || pending) return;
    setText("");
    setMessages((m) => [...m, { id: idRef.current++, role: "user", text: value }]);
    startTransition(async () => {
      const r = await askAssistant({ text: value, context });
      if (r.kind === "error") {
        setMessages((m) => [...m, { id: idRef.current++, role: "error", text: r.text }]);
        return;
      }
      setContext(r.context);
      setMessages((m) => [...m, { id: idRef.current++, role: "assistant", reply: r }]);
    });
  };

  const last = [...messages].reverse().find((m): m is Extract<Msg, { role: "assistant" }> => m.role === "assistant");
  const chips: Chip[] = last?.reply.chips ?? EXAMPLES.map((e) => ({ label: e, send: e }));

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-3.5rem-4rem)] max-w-3xl flex-col px-4 sm:px-6 lg:min-h-dvh">
      <div className="flex-1 space-y-5 py-6 sm:py-8">
        {messages.length === 0 && (
          <div className="py-10 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-brand text-white shadow-glow">
              <Sparkles className="size-5" />
            </span>
            <h1 className="mt-4 text-2xl text-ink">Olá{firstName ? `, ${firstName}` : ""}! Que empresas vamos encontrar hoje?</h1>
            <p className="mt-1 text-sm text-ink-muted">Diga o tipo de negócio e o lugar, do seu jeito.</p>
          </div>
        )}

        <AnimatePresence initial={false}>
          {messages.map((m) => (
            <motion.div key={m.id} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
              {m.role === "user" ? (
                <div className="flex justify-end">
                  <p className="max-w-[85%] rounded-2xl rounded-br-md bg-ink px-4 py-2.5 text-sm text-white">{m.text}</p>
                </div>
              ) : m.role === "error" ? (
                <AssistantBubble>
                  <p className="flex items-center gap-2 text-sm text-danger">
                    <AlertCircle className="size-4 shrink-0" /> {m.text}
                  </p>
                </AssistantBubble>
              ) : (
                <AssistantBubble>
                  {m.reply.kind === "result" ? <ResultCard reply={m.reply} /> : <p className="text-sm text-ink">{m.reply.text}</p>}
                </AssistantBubble>
              )}
            </motion.div>
          ))}
        </AnimatePresence>

        {pending && (
          <AssistantBubble>
            <p className="flex items-center gap-2 text-sm text-ink-muted" role="status">
              <span className="flex gap-1" aria-hidden>
                {[0, 1, 2].map((i) => (
                  <span key={i} className="size-1.5 animate-bounce rounded-full bg-ink-muted/60" style={{ animationDelay: `${i * 120}ms` }} />
                ))}
              </span>
              Procurando empresas…
            </p>
          </AssistantBubble>
        )}
        <div ref={endRef} />
      </div>

      {/* Entrada */}
      <div className="sticky bottom-16 z-10 -mx-4 bg-gradient-to-t from-surface via-surface to-surface/0 px-4 pt-6 pb-4 sm:-mx-6 sm:px-6 lg:bottom-0">
        {chips.length > 0 && (
          <div className="mb-2 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
            {chips.map((c) => (
              <button
                key={c.label}
                type="button"
                disabled={pending}
                onClick={() => send(c.send)}
                className="h-8 shrink-0 rounded-full border border-line bg-white px-3 text-sm text-ink transition-colors hover:border-brand hover:text-brand disabled:opacity-50"
              >
                {c.label}
              </button>
            ))}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(text);
          }}
          className="flex items-end gap-2 rounded-2xl border border-line bg-white p-2 shadow-card focus-within:border-brand focus-within:ring-3 focus-within:ring-brand/15"
        >
          <label htmlFor="assistente-input" className="sr-only">
            Mensagem para o assistente
          </label>
          <textarea
            ref={inputRef}
            id="assistente-input"
            rows={1}
            value={text}
            maxLength={300}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(text);
              }
            }}
            placeholder="Peça qualquer coisa… ex.: academias em BH no Funcionários"
            className="max-h-32 min-h-10 flex-1 resize-none bg-transparent px-2 py-2.5 text-sm text-ink outline-none placeholder:text-ink-muted/70"
          />
          <button
            type="submit"
            disabled={pending || !text.trim()}
            aria-label="Enviar"
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand text-white transition-opacity hover:bg-brand-hover disabled:opacity-40"
          >
            {pending ? <Loader2 className="size-4 animate-spin" /> : <ArrowUp className="size-4" />}
          </button>
        </form>
      </div>
    </div>
  );
}

function AssistantBubble({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-brand text-white" aria-hidden>
        <Sparkles className="size-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="mb-1 text-xs font-medium text-ink-muted">{siteConfig.assistantName}</p>
        {children}
      </div>
    </div>
  );
}

function ResultCard({ reply }: { reply: Extract<AssistantReply, { kind: "result" }> }) {
  const ctx = reply.context;
  const filtros = [
    ...(reply.bairros.length ? [reply.bairros.join(", ")] : []),
    ...(ctx.soCelular ? ["Só celular"] : []),
    ...(ctx.abertura !== "qualquer" ? [ABERTURAS[ctx.abertura].label] : []),
    ...(ctx.portes.length ? [ctx.portes.map((p) => PORTE_LABEL[p]).join(" + ")] : []),
    ...(ctx.soMatriz ? ["Só matriz"] : []),
    ...(ctx.semSite ? ["Sem site"] : []),
  ];
  const buscarHref = useMemo(() => {
    const q = new URLSearchParams({ uf: ctx.uf ?? "", cidade: String(ctx.municipioIbge ?? ""), nicho: ctx.nicho ?? "", abertura: ctx.abertura });
    ctx.bairros.forEach((b) => q.append("bairro", b));
    ctx.portes.forEach((p) => q.append("porte", p));
    if (ctx.soCelular) q.set("celular", "1");
    if (ctx.soMatriz) q.set("matriz", "1");
    if (ctx.semSite) q.set("semsite", "1");
    return `/app/buscar?${q}`;
  }, [ctx]);

  return (
    <div className="card-soft overflow-hidden">
      <div className="space-y-3 p-4 sm:p-5">
        <p className="text-base text-ink">
          {reply.total > 0 ? (
            <>
              Encontrei <strong className="text-2xl font-bold tracking-tight tabular-nums">{fmtN(reply.total)}</strong> {reply.nichoNome.toLowerCase()} em{" "}
              <strong>{reply.cidade}</strong>.
            </>
          ) : (
            reply.text
          )}
        </p>
        {filtros.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {filtros.map((f) => (
              <span key={f} className="rounded-full bg-surface px-2.5 py-1 text-xs text-ink-muted">
                {f}
              </span>
            ))}
          </div>
        )}
      </div>

      {reply.companies.length > 0 && (
        <>
          <ul className="divide-y divide-line border-t border-line">
            {reply.companies.map((c) => (
              <li key={c.cnpj} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand">{initials(c.nome)}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-medium text-ink">{c.nome}</span>
                    <SiteBadge has={c.temSite} url={c.siteUrl} className="shrink-0" />
                  </span>
                  <span className="flex items-center gap-1 truncate text-xs text-ink-muted">
                    <MapPin className="size-3 shrink-0" /> {c.bairro}
                  </span>
                </span>
                <span className="hidden shrink-0 items-center gap-1 text-xs text-ink-muted tabular-nums sm:flex">
                  {c.isCelular ? <Smartphone className="size-3 text-success" /> : <Phone className="size-3" />} {c.telefone}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-xs text-ink-muted sm:px-5">
            <span>
              Mostrando {reply.companies.length} de {fmtN(reply.total)}
            </span>
            <Link href={buscarHref} className="inline-flex items-center gap-1 font-medium text-brand hover:underline">
              <SlidersHorizontal className="size-3.5" /> Ver todas e filtrar
            </Link>
          </div>
          <Messages reply={reply} />
        </>
      )}
      {reply.total === 0 && (
        <div className="flex items-center gap-2 border-t border-line px-4 py-3 text-xs text-ink-muted sm:px-5">
          <Building2 className="size-3.5" /> Dica: tente outro bairro ou escreva &ldquo;cidade toda&rdquo;.
        </div>
      )}
    </div>
  );
}

function Messages({ reply }: { reply: Extract<AssistantReply, { kind: "result" }> }) {
  const [templates, setTemplates] = useState(reply.templates);
  const [tab, setTab] = useState(0);
  const [campanha, setCampanha] = useState(false);
  const gen = useMemo(() => getMessageGenerator(), []);
  const tpl = templates[tab] ?? "";
  const error = validateTemplate(tpl);
  const preview = reply.sample && !error ? gen.render(tpl, reply.messageContext, reply.sample, { seed: `${reply.sample.cnpj}-${tab}` }) : null;

  return (
    <div className="space-y-3 border-t border-line bg-surface/50 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-ink">Mensagens</p>
        <div role="tablist" aria-label="Variações de mensagem" className="inline-flex rounded-lg border border-line bg-white p-0.5">
          {templates.map((_, i) => (
            <button
              key={i}
              role="tab"
              type="button"
              aria-selected={tab === i}
              onClick={() => setTab(i)}
              className={cn("h-7 rounded-md px-3 text-xs font-medium transition-colors", tab === i ? "bg-ink text-white" : "text-ink-muted hover:text-ink")}
            >
              Variação {i + 1}
            </button>
          ))}
        </div>
      </div>

      <div role="tabpanel" className="space-y-3">
        <label className="block space-y-1.5">
          <span className="sr-only">Texto da variação {tab + 1}</span>
          <textarea
            value={tpl}
            onChange={(e) => setTemplates((t) => t.map((x, i) => (i === tab ? e.target.value : x)))}
            rows={5}
            aria-invalid={error ? true : undefined}
            className="w-full resize-y rounded-lg border border-line bg-white p-3 font-mono text-xs leading-relaxed text-ink outline-none focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20 aria-invalid:border-danger"
          />
          <span className="flex flex-wrap justify-between gap-2 text-[11px] text-ink-muted">
            <span>
              {"{a|b}"} sorteia uma opção · variáveis: {"{nome_empresa} {bairro} {cidade} {nicho} {meu_nome} {minha_empresa} {saudacao}"}
            </span>
            {!error && <span className="tabular-nums">{fmtN(countVariations(tpl))} combinações</span>}
          </span>
        </label>
        {error ? (
          <p className="text-xs text-danger">{error}</p>
        ) : (
          preview && (
            <div>
              <p className="mb-1.5 text-xs text-ink-muted">Prévia com uma empresa real da lista:</p>
              <div className="max-w-md rounded-2xl rounded-tl-md bg-[#DCF8C6] px-3.5 py-2.5 text-sm text-[#111B21] shadow-card">{preview}</div>
            </div>
          )
        )}
      </div>

      <button
        type="button"
        disabled={templates.some((t) => validateTemplate(t))}
        onClick={() => setCampanha(true)}
        className={cn(buttonVariants(), "h-10 w-full bg-brand text-white hover:bg-brand-hover sm:w-auto")}
      >
        <Rocket /> Iniciar campanha com {fmtN(reply.total)} empresas
      </button>
      <NewCampaignDialog open={campanha} onOpenChange={setCampanha} reply={reply} templates={templates} />
    </div>
  );
}
