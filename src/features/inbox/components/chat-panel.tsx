"use client";

import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  Check,
  CheckCheck,
  ChevronDown,
  Clock,
  Hand,
  Loader2,
  Plus,
  SendHorizontal,
  Trash2,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { titleCase } from "@/features/companies/format";
import { useChannels } from "@/features/whatsapp/components/channels-provider";
import { formatNumero } from "@/features/whatsapp/types";
import { cn } from "@/lib/utils";
import {
  createQuickReply,
  deleteQuickReply,
  sendInboxMessage,
  setAssumida,
  setClassificacao,
} from "../actions";
import {
  CLASSIFICACAO_INFO,
  CLASSIFICACOES,
  type Classificacao,
} from "../classifier";
import {
  RESPOSTAS_RAPIDAS_PADRAO,
  displayName,
  initials,
  type ConversationView,
  type MessageView,
} from "../types";

export interface Pendente {
  tempId: string;
  conversationId: string;
  texto: string;
  created_at: string;
  queueId?: string;
  erro?: string;
}
export type QuickReply = { id: string; titulo: string; texto: string };

const TZ = "America/Sao_Paulo";
const hhmm = (iso: string) =>
  new Date(iso).toLocaleTimeString("pt-BR", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
  });
const diaKey = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { timeZone: TZ });
function diaLabel(iso: string) {
  const k = diaKey(iso);
  const hoje = new Date();
  if (k === diaKey(hoje.toISOString())) return "Hoje";
  if (k === diaKey(new Date(hoje.getTime() - 86_400_000).toISOString()))
    return "Ontem";
  return new Date(iso).toLocaleDateString("pt-BR", {
    timeZone: TZ,
    weekday: "long",
    day: "2-digit",
    month: "long",
  });
}

export function ChatPanel({
  conv,
  messages,
  pendentes,
  quickReplies,
  onQuickRepliesChange,
  onBack,
  onPatch,
  onPendente,
  onPendenteUpdate,
  onPendenteRemove,
}: {
  conv: ConversationView;
  messages: MessageView[] | null;
  pendentes: Pendente[];
  quickReplies: QuickReply[];
  onQuickRepliesChange: (l: QuickReply[]) => void;
  onBack: () => void;
  onPatch: (p: Partial<ConversationView>) => void;
  onPendente: (p: Pendente) => void;
  onPendenteUpdate: (tempId: string, p: Partial<Pendente>) => void;
  onPendenteRemove: (tempId: string) => void;
}) {
  const { instances, workerOnline } = useChannels();
  const inst = instances.find((i) => i.id === conv.instance_id);
  const [texto, setTexto] = useState("");
  const [pending, start] = useTransition();
  const [gerenciar, setGerenciar] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const nome = displayName(conv);
  const bloqueado = conv.classificacao === "opt_out";
  const info = conv.classificacao
    ? CLASSIFICACAO_INFO[conv.classificacao]
    : null;

  // Sempre no fim ao chegar mensagem nova
  const total = (messages?.length ?? 0) + pendentes.length;
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [total]);

  // Altura automática do campo de texto
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
    el.style.overflowY = el.scrollHeight > 160 ? "auto" : "hidden";
  }, [texto]);

  const enviar = (msg = texto) => {
    const t = msg.trim();
    if (!t || bloqueado) return;
    const tempId = crypto.randomUUID();
    onPendente({
      tempId,
      conversationId: conv.id,
      texto: t,
      created_at: new Date().toISOString(),
    });
    setTexto("");
    start(async () => {
      const r = await sendInboxMessage(conv.id, t);
      if (!r.ok) {
        onPendenteUpdate(tempId, { erro: r.error });
        toast.error(r.error);
        return;
      }
      onPendenteUpdate(tempId, { queueId: r.data });
      if (!conv.assumida) onPatch({ assumida: true });
    });
  };

  const classificar = (c: Classificacao) =>
    start(async () => {
      const antes = {
        classificacao: conv.classificacao,
        classificacao_manual: conv.classificacao_manual,
      };
      onPatch({
        classificacao: c,
        classificacao_manual: true,
        classificacao_motivo: null,
      });
      const r = await setClassificacao(conv.id, c);
      if (!r.ok) {
        onPatch(antes);
        toast.error(r.error);
      } else
        toast.success(
          c === "opt_out"
            ? "Contato bloqueado: ninguém envia mais para este telefone."
            : `Marcada como “${CLASSIFICACAO_INFO[c].label}”.`,
        );
    });

  const assumir = () =>
    start(async () => {
      const r = await setAssumida(conv.id, true);
      if (!r.ok) return void toast.error(r.error);
      onPatch({ assumida: true });
      toast.success("Conversa assumida", {
        description: r.data
          ? `${r.data} follow-up(s) automático(s) cancelado(s).`
          : "A automação não envia mais nada aqui.",
      });
    });

  const respostas = quickReplies.length
    ? quickReplies
    : RESPOSTAS_RAPIDAS_PADRAO.map((r, i) => ({ ...r, id: `padrao-${i}` }));
  const usarResposta = (t: string) => {
    setTexto((atual) => (atual.trim() ? `${atual.trimEnd()} ${t}` : t));
    requestAnimationFrame(() => area.current?.focus());
  };

  const sub = [
    formatNumero(conv.telefone),
    conv.bairro && titleCase(conv.bairro),
    conv.campanha,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="flex h-full flex-col">
      {/* Cabeçalho */}
      <header className="flex items-center gap-3 border-b border-line bg-white px-3 py-2.5 sm:px-4">
        <button
          type="button"
          onClick={onBack}
          aria-label="Voltar para a lista"
          className="grid size-8 place-items-center rounded-lg text-ink-muted hover:bg-surface lg:hidden"
        >
          <ArrowLeft className="size-4" />
        </button>
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface text-xs font-semibold text-ink-muted">
          {initials(nome)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">{nome}</p>
          <p className="truncate text-xs text-ink-muted">
            {conv.contato_nome && conv.empresa ? `${conv.contato_nome} · ` : ""}
            {sub}
            {inst ? ` · via ${inst.nome}` : ""}
          </p>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger
            disabled={pending}
            aria-label="Classificação da conversa"
            className={cn(
              "flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium outline-none focus-visible:ring-3 focus-visible:ring-brand/20",
              info
                ? cn(info.cls, "border-transparent")
                : "border-line text-ink-muted",
            )}
          >
            {info ? (
              <span className={cn("size-1.5 rounded-full", info.dot)} />
            ) : null}
            <span className="max-w-24 truncate">
              {info?.label ?? "Classificar"}
            </span>
            <ChevronDown className="size-3.5 opacity-60" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64 bg-white">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs font-normal text-ink-muted">
                {conv.classificacao_manual
                  ? "Você corrigiu esta classificação."
                  : conv.classificacao_motivo
                    ? `Automática: a resposta tinha “${conv.classificacao_motivo}”.`
                    : "Corrija se a regra errou."}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {CLASSIFICACOES.map((c) => (
                <DropdownMenuItem
                  key={c}
                  onClick={() => c !== conv.classificacao && classificar(c)}
                  className="gap-2"
                >
                  <span
                    className={cn(
                      "size-2 rounded-full",
                      CLASSIFICACAO_INFO[c].dot,
                    )}
                  />
                  {CLASSIFICACAO_INFO[c].label}
                  {c === "opt_out" && (
                    <span className="ml-auto text-[11px] text-ink-muted">
                      bloqueia o número
                    </span>
                  )}
                  {c === conv.classificacao && (
                    <Check className="ml-auto size-3.5" />
                  )}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        {!conv.assumida && !bloqueado && (
          <Button
            size="sm"
            variant="outline"
            onClick={assumir}
            disabled={pending}
            className="shrink-0 max-sm:px-2"
            title="Para os follow-ups automáticos e você continua a conversa"
          >
            <Hand /> <span className="max-sm:hidden">Assumir conversa</span>
          </Button>
        )}
      </header>

      {conv.assumida && !bloqueado && (
        <p className="border-b border-line bg-brand-soft/40 px-4 py-1.5 text-xs text-brand">
          Você está atendendo esta conversa: a automação não envia mais nada
          aqui.
        </p>
      )}

      {/* Mensagens */}
      <div
        ref={scroller}
        className="flex-1 overflow-y-auto bg-[#F4F4F2] bg-[radial-gradient(#E3E3E0_1px,transparent_1px)] [background-size:18px_18px] px-3 py-4 sm:px-6"
        aria-live="polite"
      >
        {messages === null ? (
          <div className="flex h-full items-center justify-center">
            <Loader2
              className="size-5 animate-spin text-ink-muted"
              aria-label="Carregando mensagens"
            />
          </div>
        ) : (
          <div className="mx-auto flex max-w-3xl flex-col gap-1">
            {messages.length === 0 && pendentes.length === 0 && (
              <p className="py-10 text-center text-xs text-ink-muted">
                Nenhuma mensagem ainda.
              </p>
            )}
            {messages.map((m, i) => {
              const quando = m.enviada_em ?? m.created_at;
              const anterior = messages[i - 1];
              const novoDia =
                !anterior ||
                diaKey(anterior.enviada_em ?? anterior.created_at) !==
                  diaKey(quando);
              const juntar =
                anterior && !novoDia && anterior.direcao === m.direcao;
              return (
                <Fragment key={m.id}>
                  {novoDia && (
                    <p className="my-2 self-center rounded-md bg-white/90 px-2.5 py-1 text-[11px] font-medium text-ink-muted shadow-sm first-letter:uppercase">
                      {diaLabel(quando)}
                    </p>
                  )}
                  <Bubble
                    saida={m.direcao === "saida"}
                    juntar={!!juntar}
                    hora={hhmm(quando)}
                    status={m.status}
                    erro={m.erro}
                  >
                    {m.conteudo}
                  </Bubble>
                  {m.direcao === "entrada" &&
                    m.classificacao &&
                    m.classificacao !== "neutro" && (
                      <span
                        className={cn(
                          "mb-1 ml-1 self-start rounded-full px-1.5 py-px text-[10px] font-medium",
                          CLASSIFICACAO_INFO[m.classificacao].cls,
                        )}
                      >
                        {CLASSIFICACAO_INFO[m.classificacao].label}
                      </span>
                    )}
                </Fragment>
              );
            })}
            {pendentes.map((p) => (
              <div key={p.tempId} className="flex flex-col items-end">
                <Bubble
                  saida
                  juntar={false}
                  hora={hhmm(p.created_at)}
                  status={p.erro ? "falhou" : "pendente"}
                  erro={p.erro ?? null}
                >
                  {p.texto}
                </Bubble>
                {p.erro && (
                  <span className="mt-0.5 flex items-center gap-2 text-[11px] text-danger">
                    {p.erro}
                    <button
                      type="button"
                      className="font-medium underline"
                      onClick={() => onPendenteRemove(p.tempId)}
                    >
                      Descartar
                    </button>
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Envio */}
      {bloqueado ? (
        <p className="flex items-start gap-2 border-t border-line bg-danger-soft px-4 py-3 text-sm text-danger">
          <Ban className="mt-0.5 size-4 shrink-0" />
          Este contato pediu para não receber mensagens. O telefone está
          bloqueado em todas as campanhas.
        </p>
      ) : (
        <div className="border-t border-line bg-white p-3">
          {workerOnline === false && (
            <p className="mb-2 text-xs text-amber-700">
              O conector do WhatsApp está desligado. A mensagem sai assim que
              ele ligar.
            </p>
          )}
          <div className="flex items-end gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Respostas rápidas"
                className="grid size-10 shrink-0 place-items-center rounded-lg border border-line text-ink-muted outline-none hover:text-ink focus-visible:ring-3 focus-visible:ring-brand/20"
              >
                <Zap className="size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side="top"
                align="start"
                className="w-80 bg-white"
              >
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="text-xs font-normal text-ink-muted">
                    Respostas rápidas{quickReplies.length ? "" : " (sugestões)"}
                  </DropdownMenuLabel>
                  {respostas.map((r) => (
                    <DropdownMenuItem
                      key={r.id}
                      onClick={() => usarResposta(r.texto)}
                      className="flex-col items-start gap-0.5 py-1.5"
                    >
                      <span className="text-sm font-medium text-ink">
                        {r.titulo}
                      </span>
                      <span className="line-clamp-2 text-xs text-ink-muted">
                        {r.texto}
                      </span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => setGerenciar(true)}
                  className="gap-2 text-sm"
                >
                  <Plus className="size-3.5" /> Gerenciar respostas rápidas
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <textarea
              ref={area}
              value={texto}
              rows={1}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  enviar();
                }
              }}
              maxLength={4000}
              placeholder="Escreva uma mensagem…"
              aria-label="Mensagem"
              className="min-h-10 flex-1 resize-none rounded-lg border border-line bg-white px-3 py-2.5 text-sm leading-5 text-ink outline-none placeholder:text-ink-muted focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20"
            />
            <Button
              onClick={() => enviar()}
              disabled={!texto.trim()}
              aria-label="Enviar"
              className="size-10 shrink-0 bg-brand p-0 text-white hover:bg-brand-hover"
            >
              <SendHorizontal className="size-4" />
            </Button>
          </div>
          <p className="mt-1.5 text-[11px] text-ink-muted max-sm:hidden">
            Enter envia · Shift+Enter quebra a linha
          </p>
        </div>
      )}

      <QuickRepliesDialog
        open={gerenciar}
        onOpenChange={setGerenciar}
        list={quickReplies}
        onChange={onQuickRepliesChange}
      />
    </div>
  );
}

function Bubble({
  saida,
  juntar,
  hora,
  status,
  erro,
  children,
}: {
  saida: boolean;
  juntar: boolean;
  hora: string;
  status: MessageView["status"];
  erro: string | null;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex",
        saida ? "justify-end" : "justify-start",
        !juntar && "mt-1.5",
      )}
    >
      <div
        className={cn(
          "relative max-w-[85%] rounded-xl px-3 py-1.5 text-sm leading-relaxed whitespace-pre-wrap text-ink shadow-[0_1px_0.5px_rgba(0,0,0,0.08)] sm:max-w-[70%]",
          saida ? "bg-[#D9FDD3]" : "bg-white",
          !juntar && (saida ? "rounded-tr-sm" : "rounded-tl-sm"),
          status === "falhou" && "ring-1 ring-danger/40",
        )}
        style={{ overflowWrap: "anywhere" }}
      >
        {children}
        <span
          className="float-right mt-1.5 ml-2 flex translate-y-0.5 items-center gap-0.5 text-[10px] text-ink-muted tabular-nums"
          title={erro ?? undefined}
        >
          {hora}
          {saida && <Ticks status={status} />}
        </span>
      </div>
    </div>
  );
}

function Ticks({ status }: { status: MessageView["status"] }) {
  if (status === "pendente")
    return <Clock className="size-3" aria-label="Enviando" />;
  if (status === "falhou")
    return (
      <AlertCircle className="size-3 text-danger" aria-label="Não enviada" />
    );
  if (status === "lida")
    return <CheckCheck className="size-3.5 text-[#53BDEB]" aria-label="Lida" />;
  if (status === "entregue")
    return <CheckCheck className="size-3.5" aria-label="Entregue" />;
  return <Check className="size-3.5" aria-label="Enviada" />;
}

function QuickRepliesDialog({
  open,
  onOpenChange,
  list,
  onChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  list: QuickReply[];
  onChange: (l: QuickReply[]) => void;
}) {
  const [titulo, setTitulo] = useState("");
  const [texto, setTexto] = useState("");
  const [pending, start] = useTransition();
  const input =
    "h-9 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20";

  const salvar = (r: { titulo: string; texto: string }) =>
    start(async () => {
      const res = await createQuickReply(r);
      if (!res.ok) return void toast.error(res.error);
      onChange([...list, res.data]);
      setTitulo("");
      setTexto("");
    });
  const apagar = (id: string) =>
    start(async () => {
      const res = await deleteQuickReply(id);
      if (!res.ok) return void toast.error(res.error);
      onChange(list.filter((x) => x.id !== id));
    });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto bg-white sm:max-w-lg">
        <DialogTitle className="text-lg font-semibold text-ink">
          Respostas rápidas
        </DialogTitle>
        <DialogDescription className="text-sm text-ink-muted">
          Textos que você usa sempre, a um clique no inbox.
        </DialogDescription>

        <ul className="space-y-2">
          {list.length === 0 && (
            <li className="space-y-2 rounded-lg border border-dashed border-line p-3 text-sm text-ink-muted">
              Nenhuma salva ainda. Quer começar com as sugestões?
              <Button
                size="sm"
                variant="outline"
                className="ml-2"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const novas: QuickReply[] = [];
                    for (const r of RESPOSTAS_RAPIDAS_PADRAO) {
                      const res = await createQuickReply(r);
                      if (res.ok) novas.push(res.data);
                    }
                    onChange(novas);
                  })
                }
              >
                Usar sugestões
              </Button>
            </li>
          )}
          {list.map((r) => (
            <li
              key={r.id}
              className="flex items-start gap-3 rounded-lg border border-line p-3"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ink">{r.titulo}</p>
                <p className="text-xs whitespace-pre-wrap text-ink-muted">
                  {r.texto}
                </p>
              </div>
              <button
                type="button"
                aria-label={`Apagar ${r.titulo}`}
                disabled={pending}
                onClick={() => apagar(r.id)}
                className="grid size-7 place-items-center rounded-md text-ink-muted hover:bg-danger-soft hover:text-danger"
              >
                <Trash2 className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>

        <form
          className="space-y-2 rounded-lg bg-surface/60 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            salvar({ titulo, texto });
          }}
        >
          <input
            className={input}
            placeholder="Título (ex.: Valores)"
            value={titulo}
            maxLength={40}
            onChange={(e) => setTitulo(e.target.value)}
            aria-label="Título da resposta"
          />
          <textarea
            className={cn(input, "h-20 resize-none py-2")}
            placeholder="Texto da resposta"
            value={texto}
            maxLength={1000}
            onChange={(e) => setTexto(e.target.value)}
            aria-label="Texto da resposta"
          />
          <div className="flex justify-end">
            <Button
              type="submit"
              size="sm"
              disabled={pending || !titulo.trim() || !texto.trim()}
              className="bg-brand text-white hover:bg-brand-hover"
            >
              {pending ? <Loader2 className="animate-spin" /> : <Plus />}{" "}
              Adicionar
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
