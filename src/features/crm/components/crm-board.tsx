"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { CalendarClock, Loader2, MessageSquare, Search } from "lucide-react";
import { toast } from "sonner";
import { titleCase } from "@/features/companies/format";
import { cn } from "@/lib/utils";
import { fetchKanban, fetchStage, updateLead } from "../actions";
import type { KanbanData } from "../queries";
import { ETAPAS, ETAPA_INFO, brl, leadName, scoreTone, tarefaAtrasada, type Etapa, type LeadView } from "../types";
import { LeadSheet } from "./lead-sheet";

const fmtN = (n: number) => n.toLocaleString("pt-BR");
const quando = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "short" });

export function CrmBoard({ initial, campanhas }: { initial: KanbanData; campanhas: { id: string; nome: string }[] }) {
  const [data, setData] = useState(initial);
  const [busca, setBusca] = useState("");
  const [campanha, setCampanha] = useState("");
  const [aberto, setAberto] = useState<string | null>(null);
  const [arrastando, setArrastando] = useState<LeadView | null>(null);
  const [carregando, start] = useTransition();
  const primeira = useRef(true);
  const filtros = useMemo(() => ({ q: busca.trim() || undefined, campanha: campanha || undefined }), [busca, campanha]);

  // Filtros → recarrega (busca com pequeno atraso)
  useEffect(() => {
    if (primeira.current) {
      primeira.current = false;
      return;
    }
    const t = setTimeout(
      () =>
        start(async () => {
          const r = await fetchKanban(filtros);
          if (r.ok) setData(r.data);
          else toast.error(r.error);
        }),
      300,
    );
    return () => clearTimeout(t);
  }, [filtros]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    // Teclado: espaço pega/solta o card (Enter abre os detalhes)
    useSensor(KeyboardSensor, { keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] } }),
  );

  const acharLead = (id: string) => {
    for (const e of ETAPAS) {
      const l = data[e].leads.find((x) => x.id === id);
      if (l) return l;
    }
    return null;
  };

  /** Coloca o lead na etapa (atualiza contagem e soma de valores) */
  const mover = (d: KanbanData, lead: LeadView, para: Etapa): KanbanData => {
    const de = lead.etapa_crm;
    const v = lead.valor_estimado ?? 0;
    const next = { ...d };
    next[de] = { leads: d[de].leads.filter((x) => x.id !== lead.id), total: d[de].total - 1, valor: d[de].valor - v };
    const atualizado = { ...lead, etapa_crm: para };
    next[para] = { leads: [atualizado, ...d[para].leads.filter((x) => x.id !== lead.id)], total: d[para].total + 1, valor: d[para].valor + v };
    return next;
  };

  const onDragStart = (e: DragStartEvent) => setArrastando(acharLead(String(e.active.id)));
  const onDragEnd = async (e: DragEndEvent) => {
    setArrastando(null);
    const lead = acharLead(String(e.active.id));
    const para = e.over?.id as Etapa | undefined;
    if (!lead || !para || para === lead.etapa_crm) return;
    const antes = data;
    setData((d) => mover(d, lead, para));
    const r = await updateLead(lead.id, { etapa_crm: para });
    if (!r.ok) {
      setData(antes);
      toast.error(r.error);
      return;
    }
    // Pontuação recalculada no banco
    setData((d) => ({ ...d, [para]: { ...d[para], leads: d[para].leads.map((x) => (x.id === r.data.id ? r.data : x)) } }));
    toast.success(`${leadName(lead)} → ${ETAPA_INFO[para].label}`);
  };

  const salvo = (l: LeadView) =>
    setData((d) => {
      const atual = acharLead(l.id);
      if (atual && atual.etapa_crm !== l.etapa_crm) {
        const movido = mover(d, atual, l.etapa_crm);
        return { ...movido, [l.etapa_crm]: { ...movido[l.etapa_crm], leads: movido[l.etapa_crm].leads.map((x) => (x.id === l.id ? l : x)) } };
      }
      const e = l.etapa_crm;
      const old = d[e].leads.find((x) => x.id === l.id);
      const dv = (l.valor_estimado ?? 0) - (old?.valor_estimado ?? 0);
      return { ...d, [e]: { ...d[e], valor: d[e].valor + dv, leads: d[e].leads.map((x) => (x.id === l.id ? l : x)) } };
    });

  const maisDe = async (e: Etapa) => {
    const r = await fetchStage(e, data[e].leads.length, filtros);
    if (!r.ok) return void toast.error(r.error);
    setData((d) => ({ ...d, [e]: { ...d[e], leads: [...d[e].leads, ...r.data.filter((x) => !d[e].leads.some((y) => y.id === x.id))] } }));
  };

  const totalGeral = ETAPAS.reduce((s, e) => s + data[e].total, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar empresa ou telefone…"
            aria-label="Buscar no CRM"
            className="h-9 w-full rounded-lg border border-line bg-white pr-3 pl-9 text-sm text-ink outline-none focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20"
          />
        </label>
        <select
          value={campanha}
          onChange={(e) => setCampanha(e.target.value)}
          aria-label="Filtrar por campanha"
          className="h-9 max-w-[220px] rounded-lg border border-line bg-white px-2.5 text-sm text-ink outline-none focus-visible:border-brand"
        >
          <option value="">Todas as campanhas</option>
          <option value="importados">Contatos importados</option>
          {campanhas.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
        {carregando && <Loader2 className="size-4 animate-spin text-ink-muted" aria-label="Carregando" />}
        <span className="ml-auto text-xs text-ink-muted max-sm:hidden">Arraste os cards entre as colunas · {fmtN(totalGeral)} leads</span>
      </div>

      <DndContext
        sensors={sensors}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragCancel={() => setArrastando(null)}
        // Rolagem automática perto das bordas. Obs.: não usar scroll-snap no quadro — ele “puxa” a rolagem automática até o fim
        autoScroll={{ threshold: { x: 0.1, y: 0.15 }, acceleration: 8 }}
        accessibility={{
          screenReaderInstructions: { draggable: "Para mover, pressione espaço, use as setas e espaço de novo para soltar." },
          announcements: {
            onDragStart: () => "Card selecionado.",
            onDragOver: ({ over }) => (over ? `Sobre a coluna ${ETAPA_INFO[over.id as Etapa].label}.` : "Fora das colunas."),
            onDragEnd: ({ over }) => (over ? `Movido para ${ETAPA_INFO[over.id as Etapa].label}.` : "Movimento cancelado."),
            onDragCancel: () => "Movimento cancelado.",
          },
        }}
      >
        <div
          role="region"
          aria-label="Etapas do funil (role para os lados)"
          tabIndex={0}
          className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-4 outline-none focus-visible:ring-3 focus-visible:ring-brand/30 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
        >
          {ETAPAS.map((e) => (
            <Column key={e} etapa={e} col={data[e]} onOpen={setAberto} onMore={() => maisDe(e)} />
          ))}
        </div>
        <DragOverlay dropAnimation={null}>{arrastando ? <Card lead={arrastando} overlay /> : null}</DragOverlay>
      </DndContext>

      <LeadSheet leadId={aberto} onOpenChange={(o) => !o && setAberto(null)} onSaved={salvo} />
    </div>
  );
}

function Column({ etapa, col, onOpen, onMore }: { etapa: Etapa; col: KanbanData[Etapa]; onOpen: (id: string) => void; onMore: () => Promise<void> }) {
  const { setNodeRef, isOver } = useDroppable({ id: etapa });
  const [buscando, setBuscando] = useState(false);
  const info = ETAPA_INFO[etapa];
  return (
    <section
      ref={setNodeRef}
      aria-label={`${info.label}: ${col.total} leads`}
      className={cn("flex w-[272px] shrink-0 flex-col rounded-2xl border border-line bg-surface/70 transition-colors", isOver && "border-brand bg-brand-soft/40")}
    >
      <header className="flex items-center gap-2 px-3 pt-3 pb-2">
        <span className={cn("size-2 rounded-full", info.dot)} />
        <h2 className="text-sm font-semibold text-ink">{info.label}</h2>
        <span className="text-xs text-ink-muted tabular-nums">{fmtN(col.total)}</span>
        {col.valor > 0 && <span className="ml-auto text-xs font-medium text-ink-muted tabular-nums">{brl(col.valor)}</span>}
      </header>
      <ul className="flex max-h-[calc(100dvh-17rem)] min-h-24 flex-col gap-2 overflow-y-auto px-2 pb-2">
        {col.leads.map((l) => (
          <li key={l.id}>
            <DraggableCard lead={l} onOpen={() => onOpen(l.id)} />
          </li>
        ))}
        {col.leads.length === 0 && <li className="grid h-20 place-items-center rounded-xl border border-dashed border-line text-xs text-ink-muted">Solte aqui</li>}
        {col.leads.length < col.total && (
          <li>
            <button
              type="button"
              disabled={buscando}
              onClick={async () => {
                setBuscando(true);
                await onMore();
                setBuscando(false);
              }}
              className="h-8 w-full rounded-lg text-xs font-medium text-ink-muted hover:bg-white hover:text-ink"
            >
              {buscando ? "Carregando…" : `Ver mais (${fmtN(col.total - col.leads.length)})`}
            </button>
          </li>
        )}
      </ul>
    </section>
  );
}

function DraggableCard({ lead, onOpen }: { lead: LeadView; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: lead.id });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      aria-roledescription="card arrastável"
      aria-label={`${leadName(lead)}, ${lead.score} pontos`}
      onClick={onOpen}
      onKeyDown={(e) => {
        listeners?.onKeyDown?.(e);
        if (e.key === "Enter") onOpen();
      }}
      className={cn("cursor-grab touch-manipulation rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-brand/30 active:cursor-grabbing", isDragging && "opacity-40")}
    >
      <Card lead={lead} />
    </div>
  );
}

function Card({ lead, overlay }: { lead: LeadView; overlay?: boolean }) {
  const atrasada = tarefaAtrasada(lead.proxima_tarefa_em);
  return (
    <article className={cn("space-y-2 rounded-xl border border-line bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)]", overlay && "rotate-2 shadow-lg")}>
      <div className="flex items-start justify-between gap-2">
        <p className="line-clamp-2 text-sm font-medium text-ink">{leadName(lead)}</p>
        <span className={cn("shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums", scoreTone(lead.score))}>{lead.score}</span>
      </div>
      {(lead.bairro || lead.campanha) && (
        <p className="truncate text-xs text-ink-muted">{[lead.bairro && titleCase(lead.bairro), lead.campanha ?? (lead.origem === "importado" ? "Importado" : null)].filter(Boolean).join(" · ")}</p>
      )}
      {(lead.valor_estimado || lead.proxima_tarefa || lead.conversation_id) && (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
          {!!lead.valor_estimado && <span className="font-medium text-ink tabular-nums">{brl(lead.valor_estimado)}</span>}
          {lead.proxima_tarefa && (
            <span className={cn("flex min-w-0 items-center gap-1", atrasada ? "font-medium text-danger" : "text-ink-muted")} title={lead.proxima_tarefa}>
              <CalendarClock className="size-3 shrink-0" />
              <span className="truncate">{lead.proxima_tarefa_em ? quando(lead.proxima_tarefa_em) : lead.proxima_tarefa}</span>
            </span>
          )}
          {lead.conversation_id && <MessageSquare className="ml-auto size-3 text-ink-muted" aria-label="Tem conversa" />}
        </div>
      )}
      {lead.tags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {lead.tags.slice(0, 3).map((t) => (
            <span key={t} className="rounded bg-surface px-1.5 py-px text-[11px] text-ink-muted">
              {t}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}
