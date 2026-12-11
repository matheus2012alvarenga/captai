"use client";

import { useId, useMemo, useState } from "react";
import { Switch } from "@/components/ui/switch";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";
import { SectionHeading } from "./section-heading";

/**
 * Gráfico ilustrativo "Clientes novos por mês".
 * Desligado: só a linha preta (como você capta hoje), que cai na faixa rosa (verba pausada).
 * Ligado: anima a linha azul em degraus, sempre crescente, e os pontos do fundo ficam azuis.
 */

const MONTHS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const TODAY = [6, 7, 5, 8, 7, 1, 0, 1, 4, 6, 5, 7];
const ASSISTANT = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 23, 26];

const W = 720;
const H = 330;
const PAD = { top: 20, right: 112, bottom: 36, left: 34 };
const Y_MAX = 28;
const plotW = W - PAD.left - PAD.right;
const plotH = H - PAD.top - PAD.bottom;

const xAt = (i: number) => PAD.left + (i / (MONTHS.length - 1)) * plotW;
const yAt = (v: number) => PAD.top + plotH - (v / Y_MAX) * plotH;

function linePath(values: number[]) {
  return values.map((v, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(" ");
}

/** Linha em degraus (step-after) */
function stepPath(values: number[]) {
  let d = `M${xAt(0)},${yAt(values[0])}`;
  for (let i = 1; i < values.length; i++) {
    d += ` H${xAt(i).toFixed(1)} V${yAt(values[i]).toFixed(1)}`;
  }
  return d;
}

export function GrowthChart() {
  const [on, setOn] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const switchId = useId();

  const bgDots = useMemo(() => {
    const dots: { x: number; y: number }[] = [];
    for (let x = PAD.left; x <= W - PAD.right; x += 16) {
      for (let y = PAD.top; y <= H - PAD.bottom; y += 16) dots.push({ x, y });
    }
    return dots;
  }, []);

  const pausedX0 = xAt(4.5);
  const pausedX1 = xAt(7.5);

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const svg = e.currentTarget.ownerSVGElement;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const i = Math.round(((x - PAD.left) / plotW) * (MONTHS.length - 1));
    setHover(Math.max(0, Math.min(MONTHS.length - 1, i)));
  };

  return (
    <section className="bg-white">
      <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6 md:py-32">
        <SectionHeading
          eyebrow="Resultado"
          title="Prospecção que não para."
          muted="Nem quando a verba de anúncio acaba."
        />

        <div className="card-soft mx-auto mt-14 max-w-4xl p-5 sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base tracking-tight">Clientes novos por mês</h3>
              <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Legenda">
                <li className="flex items-center gap-1.5">
                  <span className="h-0.5 w-4 rounded-full bg-ink" /> Como você capta hoje
                </li>
                <li className="flex items-center gap-1.5">
                  <span className={cn("h-0.5 w-4 rounded-full bg-brand transition-opacity duration-200", !on && "opacity-30")} /> Com o {siteConfig.assistantName}
                  {!on && <span className="sr-only">(desligado)</span>}
                </li>
              </ul>
            </div>
            <label
              htmlFor={switchId}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-full border px-4 py-2 text-sm font-medium transition-colors duration-200",
                on ? "border-brand/30 bg-brand-soft text-brand" : "border-line bg-white text-ink",
              )}
            >
              Ligar o {siteConfig.assistantName}
              <Switch
                id={switchId}
                checked={on}
                onCheckedChange={(v) => setOn(Boolean(v))}
                className="data-checked:bg-brand"
              />
            </label>
          </div>

          <div className="relative mt-6">
            <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full touch-pan-y" aria-hidden>
              {/* Pontos de fundo */}
              {bgDots.map((d, i) => (
                <circle
                  key={i}
                  cx={d.x}
                  cy={d.y}
                  r={1.2}
                  fill={on ? "#1570EF" : "#C9C9CE"}
                  fillOpacity={on ? 0.35 : 0.6}
                  style={{ transition: `fill 400ms ${(i % 13) * 15}ms, fill-opacity 400ms` }}
                />
              ))}

              {/* Faixa rosa: verba pausada */}
              <rect x={pausedX0} y={PAD.top} width={pausedX1 - pausedX0} height={plotH} fill="#FEECEC" fillOpacity={0.85} rx={6} />
              <text x={(pausedX0 + pausedX1) / 2} y={PAD.top + 16} textAnchor="middle" className="fill-danger text-[11px] font-medium">
                verba pausada
              </text>

              {/* Eixo X */}
              <line x1={PAD.left} x2={W - PAD.right} y1={H - PAD.bottom} y2={H - PAD.bottom} stroke="#E8E8EA" />
              {MONTHS.map((m, i) => (
                <text key={m} x={xAt(i)} y={H - 12} textAnchor="middle" className="fill-ink-muted text-[11px]">
                  {m}
                </text>
              ))}

              {/* Linha preta: hoje */}
              <path d={linePath(TODAY)} fill="none" stroke="#0E0F12" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              <text x={xAt(11) + 10} y={yAt(TODAY[11]) + 4} className="fill-ink text-[11px] font-medium">
                Hoje
              </text>

              {/* Linha azul em degraus */}
              {/* Animações em CSS (globals.css): a linha se desenha ao ligar e some suavemente ao desligar */}
              <g className={cn("transition-opacity duration-200", on ? "opacity-100" : "opacity-0")}>
                <path
                  key={on ? "on" : "off"}
                  d={stepPath(ASSISTANT)}
                  pathLength={1}
                  strokeDasharray="1"
                  fill="none"
                  stroke="#1570EF"
                  strokeWidth={2}
                  strokeLinejoin="round"
                  className={on ? "animate-draw" : undefined}
                />
                <text
                  key={on ? "t-on" : "t-off"}
                  x={xAt(11) + 10}
                  y={yAt(ASSISTANT[11]) + 4}
                  className={cn("fill-ink text-[11px] font-medium", on && "animate-fade-late")}
                >
                  Com o {siteConfig.assistantName.length > 14 ? "assistente" : siteConfig.assistantName}
                </text>
              </g>

              {/* Camada de hover: crosshair */}
              {hover !== null && (
                <g pointerEvents="none">
                  <line x1={xAt(hover)} x2={xAt(hover)} y1={PAD.top} y2={H - PAD.bottom} stroke="#0E0F12" strokeOpacity={0.15} />
                  <circle cx={xAt(hover)} cy={yAt(TODAY[hover])} r={4.5} fill="#0E0F12" stroke="#fff" strokeWidth={2} />
                  {on && <circle cx={xAt(hover)} cy={yAt(ASSISTANT[hover])} r={4.5} fill="#1570EF" stroke="#fff" strokeWidth={2} />}
                </g>
              )}
              <rect
                x={PAD.left - 12}
                y={0}
                width={plotW + 24}
                height={H}
                fill="transparent"
                onPointerMove={onMove}
                onPointerLeave={() => setHover(null)}
              />
            </svg>

            {hover !== null && (
              <div
                className="pointer-events-none absolute top-2 z-10 min-w-36 -translate-x-1/2 rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-float"
                style={{ left: `${(xAt(hover) / W) * 100}%` }}
              >
                <p className="font-medium text-ink">{MONTHS[hover]}</p>
                <p className="mt-1 flex items-center justify-between gap-3 text-muted-foreground">
                  <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-ink" />Hoje</span>
                  <span className="font-medium text-ink tabular-nums">{TODAY[hover]}</span>
                </p>
                {on && (
                  <p className="mt-0.5 flex items-center justify-between gap-3 text-muted-foreground">
                    <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-brand" />Com o assistente</span>
                    <span className="font-medium text-ink tabular-nums">{ASSISTANT[hover]}</span>
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Visão em tabela para leitores de tela */}
          <table className="sr-only">
            <caption>Clientes novos por mês (ilustração)</caption>
            <thead>
              <tr>
                <th scope="col">Mês</th>
                <th scope="col">Como você capta hoje</th>
                {on && <th scope="col">Com o {siteConfig.assistantName}</th>}
              </tr>
            </thead>
            <tbody>
              {MONTHS.map((m, i) => (
                <tr key={m}>
                  <th scope="row">{m}</th>
                  <td>{TODAY[i]}</td>
                  {on && <td>{ASSISTANT[i]}</td>}
                </tr>
              ))}
            </tbody>
          </table>

          <p className="mt-4 text-center text-xs text-ink-muted">
            Ilustração do padrão de cada canal. Não é promessa de resultado.
          </p>
        </div>
      </div>
    </section>
  );
}
