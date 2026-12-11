"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { MessagesSquare, Search } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { markRead } from "../actions";
import { CLASSIFICACAO_INFO, type Classificacao } from "../classifier";
import { CONVERSATION_COLUMNS, MESSAGE_COLUMNS, displayName, initials, toConversationView, type ConversationView, type MessageView } from "../types";
import { ChatPanel, type Pendente, type QuickReply } from "./chat-panel";

type Filtro = "todas" | "nao_lidas" | Classificacao;
const FILTROS: { id: Filtro; label: string }[] = [
  { id: "todas", label: "Todas" },
  { id: "nao_lidas", label: "Não lidas" },
  { id: "interessado", label: "Interessados" },
  { id: "pediu_info", label: "Pediu info" },
  { id: "sem_interesse", label: "Sem interesse" },
  { id: "opt_out", label: "Opt-out" },
];

const hora = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const hoje = new Date();
  const mesmoDia = d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) === hoje.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  return mesmoDia
    ? d.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" });
};
const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function Inbox({ userId, initial, quickReplies }: { userId: string; initial: ConversationView[]; quickReplies: QuickReply[] }) {
  const supabase = useMemo(() => createClient(), []);
  const pathname = usePathname();
  const params = useSearchParams();
  const selectedId = params.get("c");

  const [convs, setConvs] = useState(initial);
  const [msgs, setMsgs] = useState<Record<string, MessageView[]>>({});
  const [pendentes, setPendentes] = useState<Pendente[]>([]);
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [busca, setBusca] = useState("");
  const [replies, setReplies] = useState(quickReplies);
  const selectedRef = useRef(selectedId);
  selectedRef.current = selectedId;

  // Troca a conversa só no navegador (sem ir ao servidor): o Next sincroniza com useSearchParams
  const select = useCallback((id: string | null) => window.history.replaceState(null, "", id ? `${pathname}?c=${id}` : pathname), [pathname]);

  const loadMessages = useCallback(
    async (id: string) => {
      const { data } = await supabase.from("messages").select(MESSAGE_COLUMNS).eq("conversation_id", id).order("created_at", { ascending: false }).limit(300);
      setMsgs((m) => ({ ...m, [id]: ((data ?? []) as MessageView[]).reverse() }));
    },
    [supabase],
  );

  const lerSeAberta = useCallback((id: string) => {
    if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
    setConvs((l) => l.map((c) => (c.id === id ? { ...c, nao_lidas: 0 } : c)));
    void markRead(id);
  }, []);

  // Abriu uma conversa → carrega mensagens e marca como lida
  useEffect(() => {
    if (!selectedId) return;
    void loadMessages(selectedId);
    if (convs.find((c) => c.id === selectedId)?.nao_lidas) lerSeAberta(selectedId);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao trocar de conversa
  }, [selectedId]);

  // Tempo real: conversas, mensagens e status dos envios manuais
  useEffect(() => {
    const ch = supabase
      .channel(`inbox-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "conversations", filter: `user_id=eq.${userId}` }, async (p) => {
        if (p.eventType === "DELETE") {
          setConvs((l) => l.filter((c) => c.id !== (p.old as { id: string }).id));
          return;
        }
        const row = p.new as Partial<ConversationView> & { id: string; ultima_mensagem_em: string | null };
        let existe = false;
        setConvs((l) =>
          l.map((c) => {
            if (c.id !== row.id) return c;
            existe = true;
            // Conversa aberta e visível continua "lida"
            const lida = selectedRef.current === row.id && document.visibilityState === "visible";
            return { ...c, ...row, classificacao: (row.classificacao ?? null) as Classificacao | null, nao_lidas: lida ? 0 : (row.nao_lidas ?? c.nao_lidas) };
          }),
        );
        // Conversa nova na lista → busca com os dados da empresa/campanha
        if (!existe && row.ultima_mensagem_em) {
          const { data } = await supabase.from("conversations").select(CONVERSATION_COLUMNS).eq("id", row.id).maybeSingle();
          if (data) setConvs((l) => (l.some((c) => c.id === row.id) ? l : [toConversationView(data as never), ...l]));
        }
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: `user_id=eq.${userId}` }, (p) => {
        if (p.eventType === "DELETE") return;
        const m = p.new as MessageView;
        setMsgs((all) => {
          const list = all[m.conversation_id];
          if (!list) return all;
          const i = list.findIndex((x) => x.id === m.id);
          const next = i >= 0 ? list.map((x) => (x.id === m.id ? m : x)) : [...list, m];
          return { ...all, [m.conversation_id]: next };
        });
        if (p.eventType === "INSERT" && m.direcao === "saida") {
          // A mensagem real chegou → tira o balão provisório
          setPendentes((l) => {
            const i = l.findIndex((x) => x.conversationId === m.conversation_id && x.texto.trim() === m.conteudo.trim());
            return i < 0 ? l : l.filter((_, j) => j !== i);
          });
        }
        if (p.eventType === "INSERT" && m.direcao === "entrada" && selectedRef.current === m.conversation_id) lerSeAberta(m.conversation_id);
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "send_queue", filter: `user_id=eq.${userId}` }, (p) => {
        const q = p.new as { id: string; status: string; erro: string | null };
        if (["falhou", "sem_whatsapp", "opt_out", "cancelada"].includes(q.status))
          setPendentes((l) => l.map((x) => (x.queueId === q.id ? { ...x, erro: q.erro ?? "Não foi possível enviar." } : x)));
      })
      .subscribe();
    return () => void supabase.removeChannel(ch);
  }, [supabase, userId, lerSeAberta]);

  // Voltou para a aba com a conversa aberta → marca como lida
  useEffect(() => {
    const onVis = () => {
      const id = selectedRef.current;
      if (id && document.visibilityState === "visible" && convs.find((c) => c.id === id)?.nao_lidas) lerSeAberta(id);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [convs, lerSeAberta]);

  const contagem = useMemo(() => {
    const c: Partial<Record<Filtro, number>> = { todas: convs.length, nao_lidas: convs.filter((x) => x.nao_lidas > 0).length };
    for (const x of convs) if (x.classificacao) c[x.classificacao] = (c[x.classificacao] ?? 0) + 1;
    return c;
  }, [convs]);

  const visiveis = useMemo(() => {
    const q = semAcento(busca.trim());
    return convs
      .filter((c) => (filtro === "todas" ? true : filtro === "nao_lidas" ? c.nao_lidas > 0 : c.classificacao === filtro))
      .filter((c) => !q || semAcento(`${displayName(c)} ${c.contato_nome ?? ""} ${c.telefone} ${c.bairro ?? ""} ${c.campanha ?? ""}`).includes(q))
      .sort((a, b) => (b.ultima_mensagem_em ?? "").localeCompare(a.ultima_mensagem_em ?? ""));
  }, [convs, filtro, busca]);

  const selecionada = convs.find((c) => c.id === selectedId) ?? null;

  return (
    <div className="flex h-[calc(100dvh-7.5rem-env(safe-area-inset-bottom))] overflow-hidden border-line bg-white max-lg:-mb-8 lg:h-dvh">
      {/* Lista */}
      <section aria-label="Conversas" className={cn("flex w-full flex-col border-r border-line lg:w-[360px] lg:shrink-0", selecionada && "max-lg:hidden")}>
        <div className="space-y-3 border-b border-line p-4">
          <h1 className="text-xl font-bold tracking-tight text-ink">Conversas</h1>
          <label className="relative block">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" />
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar empresa, telefone, bairro…"
              aria-label="Buscar conversas"
              className="h-9 w-full rounded-lg border border-line bg-surface/60 pr-3 pl-9 text-sm text-ink outline-none placeholder:text-ink-muted focus-visible:border-brand focus-visible:bg-white focus-visible:ring-3 focus-visible:ring-brand/20"
            />
          </label>
          <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none]" role="tablist" aria-label="Filtrar conversas">
            {FILTROS.map((f) => (
              <button
                key={f.id}
                role="tab"
                aria-selected={filtro === f.id}
                onClick={() => setFiltro(f.id)}
                className={cn(
                  "h-7 shrink-0 rounded-full border px-2.5 text-xs font-medium transition-colors",
                  filtro === f.id ? "border-ink bg-ink text-white" : "border-line bg-white text-ink-muted hover:text-ink",
                )}
              >
                {f.label}
                {!!contagem[f.id] && <span className={cn("ml-1 tabular-nums", filtro === f.id ? "text-white/70" : "text-ink-muted/70")}>{contagem[f.id]}</span>}
              </button>
            ))}
          </div>
        </div>

        <ul className="flex-1 overflow-y-auto">
          {visiveis.length === 0 && (
            <li className="flex flex-col items-center gap-2 px-6 py-16 text-center">
              <MessagesSquare className="size-6 text-ink-muted" />
              <p className="text-sm font-medium text-ink">{convs.length === 0 ? "Nenhuma conversa ainda" : "Nada por aqui"}</p>
              <p className="text-xs text-ink-muted">
                {convs.length === 0 ? "Quando você iniciar uma campanha, as conversas aparecem aqui em tempo real." : "Tente outro filtro ou busca."}
              </p>
            </li>
          )}
          {visiveis.map((c) => {
            const nome = displayName(c);
            const info = c.classificacao ? CLASSIFICACAO_INFO[c.classificacao] : null;
            const ativa = c.id === selectedId;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => select(c.id)}
                  aria-current={ativa ? "true" : undefined}
                  className={cn("flex w-full gap-3 border-b border-line/70 px-4 py-3 text-left transition-colors", ativa ? "bg-brand-soft/50" : "hover:bg-surface/70")}
                >
                  <span className="relative grid size-10 shrink-0 place-items-center rounded-full bg-surface text-xs font-semibold text-ink-muted">
                    {initials(nome)}
                    {info && c.classificacao !== "neutro" && <span className={cn("absolute -right-0.5 -bottom-0.5 size-3 rounded-full ring-2 ring-white", info.dot)} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={cn("truncate text-sm text-ink", c.nao_lidas > 0 ? "font-semibold" : "font-medium")}>{nome}</span>
                      <span className={cn("shrink-0 text-[11px] tabular-nums", c.nao_lidas > 0 ? "font-semibold text-success" : "text-ink-muted")}>{hora(c.ultima_mensagem_em)}</span>
                    </span>
                    <span className="mt-0.5 flex items-center justify-between gap-2">
                      <span className={cn("truncate text-[13px]", c.nao_lidas > 0 ? "text-ink" : "text-ink-muted")}>{c.ultima_mensagem}</span>
                      {c.nao_lidas > 0 && (
                        <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-success px-1.5 text-[11px] font-semibold text-white tabular-nums" aria-label={`${c.nao_lidas} não lidas`}>
                          {c.nao_lidas}
                        </span>
                      )}
                    </span>
                    {(info || c.campanha) && (
                      <span className="mt-1 flex items-center gap-1.5 text-[11px] text-ink-muted">
                        {info && c.classificacao !== "neutro" && <span className={cn("rounded-full px-1.5 py-px font-medium", info.cls)}>{info.label}</span>}
                        {c.campanha && <span className="truncate">{c.campanha}</span>}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Chat */}
      <section aria-label="Conversa" className={cn("min-w-0 flex-1", !selecionada && "max-lg:hidden")}>
        {selecionada ? (
          <ChatPanel
            key={selecionada.id}
            conv={selecionada}
            messages={msgs[selecionada.id] ?? null}
            pendentes={pendentes.filter((p) => p.conversationId === selecionada.id)}
            quickReplies={replies}
            onQuickRepliesChange={setReplies}
            onBack={() => select(null)}
            onPatch={(p) => setConvs((l) => l.map((c) => (c.id === selecionada.id ? { ...c, ...p } : c)))}
            onPendente={(p) => setPendentes((l) => [...l, p])}
            onPendenteUpdate={(tempId, p) => setPendentes((l) => l.map((x) => (x.tempId === tempId ? { ...x, ...p } : x)))}
            onPendenteRemove={(tempId) => setPendentes((l) => l.filter((x) => x.tempId !== tempId))}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 bg-surface/40 p-8 text-center">
            <span className="grid size-12 place-items-center rounded-2xl bg-white text-ink-muted shadow-card">
              <MessagesSquare className="size-5" />
            </span>
            <p className="text-sm font-medium text-ink">Escolha uma conversa</p>
            <p className="max-w-xs text-xs text-ink-muted">As respostas chegam aqui na hora e já vêm classificadas: interessado, pediu info, sem interesse ou opt-out.</p>
          </div>
        )}
      </section>
    </div>
  );
}
