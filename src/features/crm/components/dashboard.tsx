"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarClock, Megaphone } from "lucide-react";
import type { CampaignView } from "@/features/campaigns/schemas";
import { cn } from "@/lib/utils";
import type { Dashboard as DashboardData } from "../queries";
import { brl } from "../types";

const fmtN = (n: number) => n.toLocaleString("pt-BR");
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const mesCurto = (ym: string) =>
  new Date(`${ym}-15T12:00:00-03:00`).toLocaleDateString("pt-BR", { month: "short", timeZone: "America/Sao_Paulo" }).replace(".", "");
const mesLongo = (ym: string) =>
  new Date(`${ym}-15T12:00:00-03:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });

export function Dashboard({ d, campanhas }: { d: DashboardData; campanhas: CampaignView[] }) {
  const m = d.mes_atual;
  const f = d.funil;
  const tiles: { label: string; valor: string; sub?: string }[] = [
    { label: "Abordados no mês", valor: fmtN(m.abordados) },
    { label: "Responderam no mês", valor: fmtN(m.responderam), sub: m.abordados ? `${pct(m.responderam, m.abordados)}% de resposta` : undefined },
    { label: "Clientes no mês", valor: fmtN(m.fechados) },
    { label: "Fechado no mês", valor: brl(m.valor_fechado) },
    { label: "Em negociação", valor: brl(d.pipeline_valor), sub: "interessados + reuniões" },
  ];
  const etapas = [
    { label: "Abordados", n: f.abordados },
    { label: "Responderam", n: f.responderam },
    { label: "Interessados", n: f.interessados },
    { label: "Reunião marcada", n: f.reunioes },
    { label: "Fechados", n: f.fechados },
  ];
  const ativas = campanhas.filter((c) => c.status === "rodando" || c.status === "pausada");

  return (
    <div className="space-y-6">
      {d.tarefas_hoje > 0 && (
        <p className="flex items-center gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <CalendarClock className="size-4 shrink-0" />
          Você tem {d.tarefas_hoje} {d.tarefas_hoje === 1 ? "tarefa para hoje ou atrasada" : "tarefas para hoje ou atrasadas"}. Veja no funil.
        </p>
      )}

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {tiles.map((t) => (
          <div key={t.label} className="card-soft p-4">
            <dt className="text-xs text-ink-muted">{t.label}</dt>
            <dd className="mt-1 text-2xl font-bold tracking-tight text-ink tabular-nums">{t.valor}</dd>
            {t.sub && <dd className="mt-0.5 text-xs text-ink-muted">{t.sub}</dd>}
          </div>
        ))}
      </dl>

      <div className="grid gap-4 lg:grid-cols-2">
        <MonthChart title="Leads abordados por mês" serie={d.meses.map((x) => ({ mes: x.mes, v: x.abordados }))} cor="var(--color-brand)" unidade="leads" />
        <MonthChart title="Clientes fechados por mês" serie={d.meses.map((x) => ({ mes: x.mes, v: x.clientes }))} cor="var(--color-success)" unidade="clientes" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <section className="card-soft p-5">
          <h2 className="text-sm font-semibold text-ink">Funil de conversão</h2>
          <p className="text-xs text-ink-muted">Desde o início · % em relação à etapa anterior</p>
          <ol className="mt-4 space-y-3">
            {etapas.map((e, i) => {
              const anterior = i > 0 ? etapas[i - 1]!.n : e.n;
              const largura = f.abordados ? Math.max(e.n > 0 ? 2 : 0, (e.n / f.abordados) * 100) : 0;
              return (
                <li key={e.label} className="grid grid-cols-[120px_1fr_auto] items-center gap-3 text-sm max-sm:grid-cols-[96px_1fr_auto]">
                  <span className="truncate text-ink-muted">{e.label}</span>
                  <span className="h-6 overflow-hidden rounded-r-[4px] bg-surface" aria-hidden>
                    <span className="block h-full rounded-r-[4px] bg-brand" style={{ width: `${largura}%`, opacity: 1 - i * 0.14 }} />
                  </span>
                  <span className="w-24 text-right tabular-nums">
                    <strong className="font-semibold text-ink">{fmtN(e.n)}</strong>
                    {i > 0 && <span className="ml-1.5 text-xs text-ink-muted">{pct(e.n, anterior)}%</span>}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>

        <section className="card-soft p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">Campanhas ativas</h2>
            <Link href="/app/campanhas" className="text-xs font-medium text-brand hover:underline">
              Ver todas
            </Link>
          </div>
          {ativas.length === 0 ? (
            <div className="mt-6 flex flex-col items-center gap-2 text-center text-sm text-ink-muted">
              <Megaphone className="size-5" />
              Nenhuma campanha rodando agora.
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {ativas.slice(0, 6).map((c) => {
                const p = pct(c.m.processadas, c.m.total);
                return (
                  <li key={c.id} className="py-2.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate font-medium text-ink">{c.nome}</span>
                      <span className={cn("shrink-0 text-xs", c.status === "rodando" ? "text-success" : "text-amber-700")}>{c.status === "rodando" ? "Rodando" : "Pausada"}</span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2 text-xs text-ink-muted">
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface">
                        <span className="block h-full rounded-full bg-brand" style={{ width: `${p}%` }} />
                      </span>
                      <span className="tabular-nums">
                        {fmtN(c.m.enviadas)} env. · {fmtN(c.m.respondidas)} resp.
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

/** Barras verticais finas, um eixo, rótulo direto só no mês atual, tooltip ao passar o mouse e tabela para leitores de tela. */
function MonthChart({ title, serie, cor, unidade }: { title: string; serie: { mes: string; v: number }[]; cor: string; unidade: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...serie.map((s) => s.v));
  const topo = niceMax(max);
  const W = 520,
    H = 180,
    padL = 34,
    padB = 22,
    padT = 10;
  const bw = (W - padL) / serie.length;
  const barW = Math.min(36, bw * 0.5);
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / topo);
  const ticks = [0, topo / 2, topo];
  const ultimo = serie.length - 1;

  return (
    <section className="card-soft p-5">
      <h2 className="text-sm font-semibold text-ink">{title}</h2>
      <p className="text-xs text-ink-muted">Últimos 6 meses</p>
      <div className="relative mt-3">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${title}: ${serie.map((s) => `${mesLongo(s.mes)} ${s.v}`).join(", ")}`}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={padL} x2={W} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeDasharray={t === 0 ? undefined : "2 4"} />
              <text x={padL - 6} y={y(t)} dy="0.32em" textAnchor="end" className="fill-[var(--color-ink-muted)] text-[10px] tabular-nums">
                {fmtN(t)}
              </text>
            </g>
          ))}
          {serie.map((s, i) => {
            const x = padL + bw * i + (bw - barW) / 2;
            const h = Math.max(0, y(0) - y(s.v));
            return (
              <g key={s.mes} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                {/* área de hover maior que a barra */}
                <rect x={padL + bw * i} y={padT} width={bw} height={H - padT - padB} fill="transparent" />
                {s.v > 0 && <path d={roundedTop(x, y(s.v), barW, h, 4)} fill={cor} opacity={hover === null || hover === i ? 1 : 0.45} />}
                <text x={x + barW / 2} y={H - 6} textAnchor="middle" className="fill-[var(--color-ink-muted)] text-[10px]">
                  {mesCurto(s.mes)}
                </text>
                {i === ultimo && s.v > 0 && hover === null && (
                  <text x={x + barW / 2} y={y(s.v) - 5} textAnchor="middle" className="fill-[var(--color-ink)] text-[11px] font-semibold tabular-nums">
                    {fmtN(s.v)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        {hover !== null && serie[hover] && (
          <div
            className="pointer-events-none absolute top-0 rounded-lg bg-ink px-2.5 py-1.5 text-xs text-white shadow-lg"
            style={{ left: `${((padL + bw * hover + bw / 2) / W) * 100}%`, transform: "translateX(-50%)" }}
            role="tooltip"
          >
            <span className="block text-white/70 first-letter:uppercase">{mesLongo(serie[hover].mes)}</span>
            <span className="font-semibold tabular-nums">
              {fmtN(serie[hover].v)} {unidade}
            </span>
          </div>
        )}
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th>Mês</th>
            <th>{unidade}</th>
          </tr>
        </thead>
        <tbody>
          {serie.map((s) => (
            <tr key={s.mes}>
              <td>{mesLongo(s.mes)}</td>
              <td>{s.v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function niceMax(v: number) {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

/** Barra com cantos arredondados só no topo (ancorada na linha de base) */
function roundedTop(x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, h, w / 2);
  return `M${x},${y + h} V${y + rr} Q${x},${y} ${x + rr},${y} H${x + w - rr} Q${x + w},${y} ${x + w},${y + rr} V${y + h} Z`;
}
