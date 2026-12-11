"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { CalendarClock, Megaphone, Pause, Play, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { fetchCampaigns, setCampaignStatus } from "../actions";
import { CAMPAIGN_STATUS, janelaLabel, type CampaignView } from "../schemas";

const fmtN = (n: number) => n.toLocaleString("pt-BR");
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const quando = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

export function CampaignsList({ initial }: { initial: CampaignView[] }) {
  const [items, setItems] = useState(initial);
  const supabase = useMemo(() => createClient(), []);
  const rodando = items.some((c) => c.status === "rodando");

  // Atualiza: Realtime nas campanhas + consulta periódica das métricas
  useEffect(() => {
    let alive = true;
    const refresh = () => fetchCampaigns().then((l) => alive && setItems(l));
    const ch = supabase
      .channel("campanhas")
      .on("postgres_changes", { event: "*", schema: "public", table: "campaigns" }, () => void refresh())
      .subscribe();
    const t = setInterval(refresh, rodando ? 10_000 : 30_000);
    return () => {
      alive = false;
      clearInterval(t);
      void supabase.removeChannel(ch);
    };
  }, [supabase, rodando]);

  if (items.length === 0)
    return (
      <div className="card-soft flex flex-col items-center gap-3 px-6 py-14 text-center">
        <span className="grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand">
          <Megaphone className="size-5" />
        </span>
        <p className="font-semibold text-ink">Nenhuma campanha ainda</p>
        <p className="max-w-sm text-sm text-ink-muted">Peça ao assistente as empresas que você quer abordar e clique em &ldquo;Iniciar campanha&rdquo;.</p>
        <Link href="/app" className="mt-2 inline-flex h-9 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover">
          <Sparkles className="size-4" /> Falar com o assistente
        </Link>
      </div>
    );

  return (
    <ul className="space-y-4">
      {items.map((c) => (
        <li key={c.id}>
          <CampaignCard c={c} onChanged={(next) => setItems((l) => l.map((x) => (x.id === c.id ? { ...x, ...next } : x)))} />
        </li>
      ))}
    </ul>
  );
}

function CampaignCard({ c, onChanged }: { c: CampaignView; onChanged: (p: Partial<CampaignView>) => void }) {
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const st = CAMPAIGN_STATUS[c.status];
  const m = c.m;
  const progresso = pct(m.processadas, m.total);
  const lote = Math.floor(m.enviadas / c.lote_tamanho) + 1;

  const act = (acao: "pausar" | "retomar" | "cancelar", next: Partial<CampaignView>, ok: string) =>
    start(async () => {
      const r = await setCampaignStatus(c.id, acao);
      if (r.ok) {
        onChanged(next);
        toast.success(ok);
      } else toast.error(r.error);
    });

  const metricas: [string, string, string?][] = [
    ["Enviadas", fmtN(m.enviadas)],
    ["Entregues", fmtN(m.entregues), m.enviadas ? `${pct(m.entregues, m.enviadas)}%` : undefined],
    ["Lidas", fmtN(m.lidas), m.enviadas ? `${pct(m.lidas, m.enviadas)}%` : undefined],
    ["Respondidas", fmtN(m.respondidas)],
    ["Interessados", fmtN(m.interessados)],
    ["Taxa de resposta", `${pct(m.respondidas, m.enviadas)}%`],
  ];

  return (
    <article className="card-soft overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 p-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-base font-semibold text-ink">{c.nome}</h2>
            <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", st.cls)}>
              {c.status === "rodando" && <span className="mr-1 inline-block size-1.5 animate-pulse rounded-full bg-success align-middle" />}
              {st.label}
            </span>
          </div>
          <p className="mt-0.5 text-sm text-ink-muted">
            {c.nichoNome} · {c.cidade} · criada em {new Date(c.created_at).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}
          </p>
        </div>
        <div className="flex gap-2">
          {c.status === "rodando" && (
            <Button size="sm" variant="outline" disabled={pending} onClick={() => act("pausar", { status: "pausada", pausa_motivo: "Pausada por você." }, "Campanha pausada.")}>
              <Pause /> Pausar
            </Button>
          )}
          {c.status === "pausada" && (
            <Button size="sm" className="bg-brand text-white hover:bg-brand-hover" disabled={pending} onClick={() => act("retomar", { status: "rodando", pausa_motivo: null }, "Campanha retomada.")}>
              <Play /> Retomar
            </Button>
          )}
          {(c.status === "rodando" || c.status === "pausada") && (
            <Button size="sm" variant="ghost" className="text-ink-muted hover:text-danger" disabled={pending} onClick={() => setConfirm(true)}>
              <X /> Cancelar
            </Button>
          )}
        </div>
      </div>

      {c.pausa_motivo && c.status === "pausada" && <p className="mx-5 -mt-1 mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">{c.pausa_motivo}</p>}

      <div className="space-y-1.5 px-5 pb-4">
        <div className="flex justify-between text-xs text-ink-muted">
          <span>
            {fmtN(m.processadas)} de {fmtN(m.total)} empresas processadas
            {m.sem_whatsapp > 0 && ` · ${fmtN(m.sem_whatsapp)} sem WhatsApp`}
            {m.com_site > 0 && ` · ${fmtN(m.com_site)} já tinham site`}
            {m.falhas > 0 && ` · ${fmtN(m.falhas)} falhas`}
          </span>
          <span className="tabular-nums">{progresso}%</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-surface" role="progressbar" aria-valuenow={progresso} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso da campanha">
          <div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${progresso}%` }} />
        </div>
      </div>

      <dl className="grid grid-cols-3 border-t border-line sm:grid-cols-6">
        {metricas.map(([label, valor, sub]) => (
          <div key={label} className="border-line p-3.5 not-last:border-r max-sm:nth-[3]:border-r-0 max-sm:nth-[-n+3]:border-b">
            <dt className="text-xs text-ink-muted">{label}</dt>
            <dd className="mt-0.5 text-lg font-semibold text-ink tabular-nums">
              {valor} {sub && <span className="text-xs font-normal text-ink-muted">{sub}</span>}
            </dd>
          </div>
        ))}
      </dl>

      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line bg-surface/50 px-5 py-2.5 text-xs text-ink-muted">
        <span className="flex items-center gap-1.5">
          <CalendarClock className="size-3.5" /> {janelaLabel(c.janela)}
        </span>
        {c.status === "rodando" && m.pendentes > 0 && <span>Lote {lote} · {fmtN(m.pendentes)} na fila</span>}
        {m.followups_agendados > 0 && m.proximo_followup && (
          <span>
            {fmtN(m.followups_agendados)} follow-up(s) agendado(s) · próximo {quando(m.proximo_followup)}
          </span>
        )}
        {m.ultimo_envio && <span>Último envio {quando(m.ultimo_envio)}</span>}
      </p>

      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent className="bg-white sm:max-w-md">
          <DialogTitle className="text-lg font-semibold text-ink">Cancelar &ldquo;{c.nome}&rdquo;?</DialogTitle>
          <DialogDescription className="text-sm text-ink-muted">
            Os envios e follow-ups que ainda estão na fila não serão feitos. As conversas e respostas continuam salvas.
          </DialogDescription>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirm(false)}>
              Voltar
            </Button>
            <Button
              className="bg-danger text-white hover:bg-danger/90"
              onClick={() => {
                setConfirm(false);
                act("cancelar", { status: "cancelada" }, "Campanha cancelada.");
              }}
            >
              Cancelar campanha
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </article>
  );
}
