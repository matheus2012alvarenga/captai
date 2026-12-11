"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, Smartphone, TimerOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { createInstance, requestQr } from "../actions";
import { canRequestQr, formatNumero } from "../types";
import { useChannels } from "./channels-provider";

const PASSOS = [
  "Abra o WhatsApp no celular",
  "Toque em ⋮ (Android) ou Configurações (iPhone) → Aparelhos conectados",
  "Toque em Conectar um aparelho e aponte a câmera para o código",
];

/** Modal do QR Code: cria/reaproveita a instância e acompanha o status em tempo real. */
export function ConnectDialog() {
  const { connectingId, closeConnect, instances, workerOnline, refresh } = useChannels();
  const [id, setId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  const notified = useRef<string | null>(null);
  const open = connectingId !== null;
  const inst = instances.find((i) => i.id === id) ?? null;

  // Abriu o modal: cria uma instância nova ou usa a escolhida
  useEffect(() => {
    if (!connectingId) {
      setId(null);
      setError(null);
      return;
    }
    if (connectingId !== "novo") {
      setId(connectingId);
      const cur = instances.find((i) => i.id === connectingId);
      if (cur && canRequestQr(cur.status)) void requestQr(connectingId).then((r) => !r.ok && setError(r.error));
      return;
    }
    // Reaproveita um número que ainda não conectou, em vez de criar outro
    const parado = instances.find((i) => !i.conectado_em && i.status !== "removing" && i.status !== "logout");
    if (parado) {
      setId(parado.id);
      if (canRequestQr(parado.status)) void requestQr(parado.id).then((r) => !r.ok && setError(r.error));
      return;
    }
    setCreating(true);
    void createInstance().then(async (r) => {
      setCreating(false);
      if (r.ok) {
        setId(r.data);
        await refresh();
      } else setError(r.error);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao abrir
  }, [connectingId]);

  // Avisa quando o QR demora (worker lento/desligado)
  const waiting = creating || !inst || inst.status === "pending";
  useEffect(() => {
    setSlow(false);
    if (!waiting) return;
    const t = setTimeout(() => setSlow(true), 15_000);
    return () => clearTimeout(t);
  }, [waiting, id]);

  useEffect(() => {
    if (inst?.status === "connected" && notified.current !== inst.id && open) {
      notified.current = inst.id;
      toast.success("WhatsApp conectado!", { description: formatNumero(inst.numero) || undefined });
    }
  }, [inst?.status, inst?.id, inst?.numero, open]);

  const retry = async () => {
    if (!id) return;
    setError(null);
    const r = await requestQr(id);
    if (!r.ok) setError(r.error);
  };

  const status = inst?.status;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && closeConnect()}>
      <DialogContent className="gap-0 overflow-hidden bg-white p-0 sm:max-w-2xl">
        <div className="grid md:grid-cols-[1fr_300px]">
          <div className="space-y-5 p-6">
            <div>
              <DialogTitle className="text-xl font-bold tracking-tight text-ink">Conectar WhatsApp</DialogTitle>
              <DialogDescription className="mt-1 text-sm text-ink-muted">As mensagens saem do seu número, como se você tivesse digitado.</DialogDescription>
            </div>
            <ol className="space-y-3 text-sm">
              {PASSOS.map((p, i) => (
                <li key={p} className="flex gap-3">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-white">{i + 1}</span>
                  <span className="pt-0.5 text-ink">{p}</span>
                </li>
              ))}
            </ol>
            <p className="flex items-start gap-2 rounded-lg bg-surface p-3 text-xs text-ink-muted">
              <Smartphone className="mt-0.5 size-3.5 shrink-0" />
              Use um número que você conversa com clientes. O celular precisa ficar com internet; o código se renova sozinho a cada 20 segundos.
            </p>
          </div>

          <div className="grid min-h-[340px] place-items-center border-t border-line bg-surface/60 p-6 md:border-t-0 md:border-l" aria-live="polite">
            {error ? (
              <State icon={<AlertTriangle className="size-6 text-danger" />} title="Não deu certo" text={error}>
                {id && (
                  <Button variant="outline" size="sm" onClick={retry}>
                    <RefreshCw /> Tentar de novo
                  </Button>
                )}
              </State>
            ) : workerOnline === false && status !== "connected" ? (
              <State icon={<AlertTriangle className="size-6 text-amber-500" />} title="Conector do WhatsApp desligado" text="O serviço que gera o QR Code não está rodando agora.">
                {process.env.NODE_ENV === "development" && (
                  <code className="rounded bg-ink px-2 py-1 text-xs text-white">npm run worker</code>
                )}
              </State>
            ) : status === "connected" ? (
              <State icon={<CheckCircle2 className="size-10 text-success" />} title="Conectado!" text={formatNumero(inst?.numero ?? null) || "Seu WhatsApp está pronto para enviar."}>
                <Button size="sm" className="bg-brand text-white hover:bg-brand-hover" onClick={closeConnect}>
                  Concluir
                </Button>
              </State>
            ) : status === "qr" && inst?.qr_code ? (
              <figure className="space-y-3 text-center">
                {/* eslint-disable-next-line @next/next/no-img-element -- data URL gerada pelo worker */}
                <img src={inst.qr_code} alt="QR Code para conectar o WhatsApp" width={240} height={240} className="mx-auto size-60 rounded-xl bg-white p-2 shadow-card" />
                <figcaption className="flex items-center justify-center gap-1.5 text-xs text-ink-muted">
                  <span className="size-1.5 animate-pulse rounded-full bg-success" /> Aguardando leitura…
                </figcaption>
              </figure>
            ) : status === "connecting" ? (
              <State icon={<Loader2 className="size-8 animate-spin text-brand" />} title="Conectando…" text="QR lido! Sincronizando com o seu celular." />
            ) : status && canRequestQr(status) ? (
              <State
                icon={status === "expired" ? <TimerOff className="size-6 text-ink-muted" /> : <AlertTriangle className="size-6 text-amber-500" />}
                title={status === "expired" ? "O QR Code expirou" : "Desconectado"}
                text={inst?.ultimo_erro ?? "Gere um novo código para conectar."}
              >
                <Button size="sm" className="bg-brand text-white hover:bg-brand-hover" onClick={retry}>
                  <RefreshCw /> Gerar novo QR Code
                </Button>
              </State>
            ) : (
              <div className="space-y-3 text-center">
                <div className={cn("mx-auto size-60 animate-pulse rounded-xl bg-white shadow-card")} />
                <p className="flex items-center justify-center gap-1.5 text-xs text-ink-muted">
                  <Loader2 className="size-3.5 animate-spin" /> {slow ? "Demorando mais que o normal…" : "Gerando QR Code…"}
                </p>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function State({ icon, title, text, children }: { icon: React.ReactNode; title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="flex max-w-60 flex-col items-center gap-2 text-center">
      {icon}
      <p className="font-semibold text-ink">{title}</p>
      <p className="text-xs text-ink-muted">{text}</p>
      {children && <div className="pt-2">{children}</div>}
    </div>
  );
}
