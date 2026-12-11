"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { AlertTriangle, Check, Loader2, LogOut, Pencil, Plus, QrCode, Send, Smartphone, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { PLANS } from "@/config/plans";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { logoutInstance, removeInstance, renameInstance, sendTestMessage } from "../actions";
import { STATUS_INFO, TONE_DOT, canRequestQr, formatNumero, sentToday, type InstanceView } from "../types";
import { useChannels } from "./channels-provider";

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "short", year: "numeric" });

export function ChannelsPage() {
  const { instances, workerOnline, openConnect } = useChannels();
  const limite = PLANS.pro.limits.whatsappInstances;
  const visiveis = instances.filter((i) => i.status !== "removing");

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl text-ink">Seus canais</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Números de WhatsApp que enviam suas campanhas · {visiveis.length} de {limite} no seu plano
          </p>
        </div>
        {visiveis.length < limite && (
          <Button onClick={() => openConnect()} className="h-9 bg-brand text-white hover:bg-brand-hover">
            <Plus /> Conectar WhatsApp
          </Button>
        )}
      </div>

      {workerOnline === false && (
        <div role="status" className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="font-medium">O conector do WhatsApp está desligado</p>
            <p className="text-amber-800">
              Os números continuam salvos, mas nada é enviado nem recebido até ele voltar.
              {process.env.NODE_ENV === "development" && (
                <>
                  {" "}
                  Rode <code className="rounded bg-amber-100 px-1">npm run worker</code> num segundo terminal.
                </>
              )}
            </p>
          </div>
        </div>
      )}

      {visiveis.length === 0 ? (
        <div className="card-soft flex flex-col items-center gap-3 px-6 py-14 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand">
            <Smartphone className="size-5" />
          </span>
          <p className="font-semibold text-ink">Nenhum WhatsApp conectado</p>
          <p className="max-w-sm text-sm text-ink-muted">Conecte seu número pelo QR Code para começar a enviar campanhas e receber respostas aqui.</p>
          <Button onClick={() => openConnect()} className="mt-2 bg-brand text-white hover:bg-brand-hover">
            <QrCode /> Gerar QR Code
          </Button>
        </div>
      ) : (
        <ul className="space-y-4">
          {visiveis.map((i) => (
            <li key={i.id}>
              <ChannelCard inst={i} workerOnline={workerOnline} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ChannelCard({ inst, workerOnline }: { inst: InstanceView; workerOnline: boolean | null }) {
  const { openConnect, patch } = useChannels();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState(false);
  const [nome, setNome] = useState(inst.nome);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const info = STATUS_INFO[inst.status];
  const enviados = sentToday(inst);
  const offline = workerOnline === false && inst.status === "connected";

  const act = (fn: () => Promise<{ ok: boolean; error?: string }>, ok: string, optimistic?: Partial<InstanceView>) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        if (optimistic) patch(inst.id, optimistic);
        toast.success(ok);
      } else toast.error(r.error);
    });

  return (
    <article className="card-soft overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-4 p-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="relative grid size-11 shrink-0 place-items-center rounded-xl bg-surface">
            <Smartphone className="size-5 text-ink-muted" />
            <span className={cn("absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-white", TONE_DOT[offline ? "warning" : info.tone])} />
          </span>
          <div className="min-w-0">
            {editing ? (
              <form
                className="flex items-center gap-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  act(() => renameInstance(inst.id, nome), "Nome atualizado.", { nome: nome.trim() });
                  setEditing(false);
                }}
              >
                <input
                  autoFocus
                  value={nome}
                  maxLength={40}
                  onChange={(e) => setNome(e.target.value)}
                  aria-label="Nome do número"
                  className="h-8 w-44 rounded-md border border-line px-2 text-sm outline-none focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20"
                />
                <button type="submit" aria-label="Salvar nome" className="grid size-8 place-items-center rounded-md text-success hover:bg-surface">
                  <Check className="size-4" />
                </button>
                <button type="button" aria-label="Cancelar" onClick={() => (setEditing(false), setNome(inst.nome))} className="grid size-8 place-items-center rounded-md text-ink-muted hover:bg-surface">
                  <X className="size-4" />
                </button>
              </form>
            ) : (
              <p className="flex items-center gap-1.5 font-semibold text-ink">
                <span className="truncate">{inst.nome}</span>
                <button type="button" aria-label="Renomear" onClick={() => setEditing(true)} className="grid size-6 place-items-center rounded text-ink-muted hover:bg-surface hover:text-ink">
                  <Pencil className="size-3" />
                </button>
              </p>
            )}
            <p className="text-sm text-ink-muted">
              {formatNumero(inst.numero) || "Número ainda não conectado"} · <span className={cn(info.tone === "danger" && "text-danger")}>{offline ? "Conector desligado" : info.label}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(canRequestQr(inst.status) || inst.status === "qr" || inst.status === "pending") && (
            <Button size="sm" onClick={() => openConnect(inst.id)} className="bg-brand text-white hover:bg-brand-hover">
              <QrCode /> {inst.status === "qr" || inst.status === "pending" ? "Mostrar QR Code" : "Reconectar"}
            </Button>
          )}
          {(inst.status === "connected" || inst.status === "connecting") && (
            <Button size="sm" variant="outline" disabled={pending} onClick={() => act(() => logoutInstance(inst.id), "Desconectando…", { status: "logout" })}>
              <LogOut /> Desconectar
            </Button>
          )}
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirmRemove(true)} className="text-ink-muted hover:text-danger">
            <Trash2 /> Remover
          </Button>
        </div>
      </div>

      {inst.ultimo_erro && inst.status !== "connected" && (
        <p className="mx-5 mb-4 flex items-start gap-2 rounded-lg bg-danger-soft px-3 py-2 text-xs text-danger">
          <AlertTriangle className="mt-px size-3.5 shrink-0" /> {inst.ultimo_erro}
        </p>
      )}

      <dl className="grid grid-cols-2 border-t border-line text-sm sm:grid-cols-4">
        <Stat label="Enviadas hoje" value={`${enviados} de ${inst.limite_diario}`} bar={enviados / inst.limite_diario} />
        <Stat label="Limite diário" value={`${inst.limite_diario} mensagens`} hint="Sobe aos poucos (aquecimento)" />
        <Stat label="Conectado desde" value={inst.conectado_em ? fmtDate(inst.conectado_em) : "—"} />
        <Stat label="Último envio" value={inst.ultimo_envio_em ? new Date(inst.ultimo_envio_em).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }) : "—"} />
      </dl>

      {inst.status === "connected" && !offline && <TestMessage instanceId={inst.id} />}

      <Dialog open={confirmRemove} onOpenChange={setConfirmRemove}>
        <DialogContent className="bg-white sm:max-w-md">
          <DialogTitle className="text-lg font-semibold text-ink">Remover &ldquo;{inst.nome}&rdquo;?</DialogTitle>
          <DialogDescription className="text-sm text-ink-muted">
            O número é desconectado deste sistema e as campanhas dele param. As conversas já gravadas continuam no histórico. Você pode conectar de novo depois.
          </DialogDescription>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirmRemove(false)}>
              Cancelar
            </Button>
            <Button
              className="bg-danger text-white hover:bg-danger/90"
              disabled={pending}
              onClick={() => {
                setConfirmRemove(false);
                act(() => removeInstance(inst.id), "Removendo o número…", { status: "removing" });
              }}
            >
              <Trash2 /> Remover
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </article>
  );
}

function Stat({ label, value, hint, bar }: { label: string; value: string; hint?: string; bar?: number }) {
  return (
    <div className="space-y-1 border-line p-4 not-last:border-r max-sm:nth-[2]:border-r-0 max-sm:nth-[-n+2]:border-b">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="font-medium text-ink tabular-nums">{value}</dd>
      {bar !== undefined && (
        <div className="h-1 overflow-hidden rounded-full bg-surface">
          <div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${Math.min(100, bar * 100)}%` }} />
        </div>
      )}
      {hint && <p className="text-[11px] text-ink-muted">{hint}</p>}
    </div>
  );
}

const FINAL: Record<string, { ok: boolean; text: string }> = {
  enviada: { ok: true, text: "Mensagem enviada! Confira no celular de destino." },
  sem_whatsapp: { ok: false, text: "Esse número não tem WhatsApp." },
  opt_out: { ok: false, text: "Esse número pediu para não receber mensagens." },
  falhou: { ok: false, text: "Não foi possível enviar." },
  cancelada: { ok: false, text: "Envio cancelado (assinatura inativa)." },
};

/** Envia uma mensagem de teste e acompanha o resultado na fila. */
function TestMessage({ instanceId }: { instanceId: string }) {
  const [telefone, setTelefone] = useState("");
  const [texto, setTexto] = useState("Oi! Teste de conexão do meu WhatsApp. 👋");
  const [queueId, setQueueId] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    if (!queueId) return;
    let stop = false;
    const t0 = Date.now();
    const poll = async () => {
      while (!stop && Date.now() - t0 < 90_000) {
        const { data } = await supabase.from("send_queue").select("status, erro").eq("id", queueId).maybeSingle();
        const fin = data && FINAL[data.status];
        if (fin) {
          if (fin.ok) toast.success(fin.text);
          else toast.error(fin.text, { description: data.status === "falhou" ? (data.erro ?? undefined) : undefined });
          setQueueId(null);
          return;
        }
        await new Promise((r) => setTimeout(r, 1500));
      }
      if (!stop) {
        toast.info("Ainda na fila. O envio acontece assim que o conector processar.");
        setQueueId(null);
      }
    };
    void poll();
    return () => {
      stop = true;
    };
  }, [queueId, supabase]);

  const busy = pending || queueId !== null;
  return (
    <form
      className="space-y-3 border-t border-line bg-surface/50 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await sendTestMessage({ id: instanceId, telefone, texto });
          if (r.ok) setQueueId(r.data);
          else toast.error(r.error);
        });
      }}
    >
      <p className="text-sm font-semibold text-ink">Enviar mensagem de teste</p>
      <div className="grid gap-2 sm:grid-cols-[180px_1fr_auto]">
        <input
          value={telefone}
          onChange={(e) => setTelefone(e.target.value)}
          inputMode="tel"
          placeholder="(31) 99999-8888"
          aria-label="Número de destino"
          className="h-9 rounded-lg border border-line bg-white px-3 text-sm outline-none focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20"
        />
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          maxLength={1000}
          aria-label="Mensagem"
          className="h-9 rounded-lg border border-line bg-white px-3 text-sm outline-none focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20"
        />
        <Button type="submit" disabled={busy} className="h-9 bg-ink text-white hover:bg-ink/90">
          {busy ? <Loader2 className="animate-spin" /> : <Send />} {queueId ? "Enviando…" : "Enviar"}
        </Button>
      </div>
      <p className="text-xs text-ink-muted">Use o seu próprio celular ou o de alguém conhecido. Até 10 testes por dia.</p>
    </form>
  );
}
