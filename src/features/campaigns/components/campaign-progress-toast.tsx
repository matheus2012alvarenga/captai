"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Loader2, Minus, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { fetchCampaigns } from "../actions";
import type { CampaignView } from "../schemas";

const diaSemana = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long" }).replace("-feira", "");

/**
 * Toast flutuante de progresso (canto inferior direito), como na referência:
 * "Campanha · Clínicas BH  ✓ Lote 1 enviado · 40 de 40  ✓ Follow-up agendado · quarta"
 */
export function CampaignProgressToast({ userId }: { userId: string }) {
  const reduce = useReducedMotion();
  const pathname = usePathname();
  const [list, setList] = useState<CampaignView[]>([]);
  const [min, setMin] = useState(false);
  const supabase = useMemo(() => createClient(), []);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let alive = true;
    const refresh = () => fetchCampaigns().then((l) => alive && setList(l.filter((c) => c.status === "rodando")));
    void refresh();
    // A cada envio a fila muda → atualiza (com um pequeno atraso para agrupar)
    const ch = supabase
      .channel(`progresso-${userId}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "send_queue", filter: `user_id=eq.${userId}` }, () => {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => void refresh(), 1500);
      })
      .subscribe();
    const t = setInterval(refresh, 30_000);
    return () => {
      alive = false;
      clearInterval(t);
      if (timer.current) clearTimeout(timer.current);
      void supabase.removeChannel(ch);
    };
  }, [supabase, userId]);

  // A mais recente com algo enviado ou na fila
  const c = list.find((x) => x.m.enviadas > 0 || x.m.pendentes > 0);
  // Na tela de campanhas é redundante; nas conversas cobriria o campo de mensagem
  if (!c || pathname.startsWith("/app/campanhas") || pathname.startsWith("/app/conversas")) return null;

  const m = c.m;
  const loteAtual = Math.max(1, Math.ceil(m.enviadas / c.lote_tamanho));
  const noLote = m.enviadas - (loteAtual - 1) * c.lote_tamanho;
  const loteCompleto = noLote >= c.lote_tamanho || (m.pendentes === 0 && m.enviadas > 0);

  return (
    <AnimatePresence>
      <motion.div
        role="status"
        aria-live="polite"
        initial={reduce ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 16 }}
        className="fixed right-4 bottom-20 z-40 w-[min(340px,calc(100vw-2rem))] rounded-2xl bg-ink p-4 text-sm text-white shadow-float lg:bottom-6"
      >
        <div className="flex items-center justify-between gap-2">
          <Link href="/app/campanhas" className="min-w-0 truncate font-medium hover:underline">
            <span className="text-white/60">Campanha · </span>
            {c.nome}
          </Link>
          <button type="button" onClick={() => setMin((v) => !v)} aria-label={min ? "Expandir" : "Minimizar"} className="grid size-6 shrink-0 place-items-center rounded-md text-white/60 hover:bg-white/10 hover:text-white">
            {min ? <Plus className="size-3.5" /> : <Minus className="size-3.5" />}
          </button>
        </div>
        {!min && (
          <ul className="mt-2.5 space-y-1.5 text-[13px]">
            <li className="flex items-center gap-2">
              {loteCompleto ? <Check className="size-3.5 text-success" /> : <Loader2 className="size-3.5 animate-spin text-white/70" />}
              {m.enviadas === 0 ? (
                <span className="text-white/80">Aguardando o horário de envio…</span>
              ) : (
                <span>
                  Lote {loteAtual} {loteCompleto ? "enviado" : "enviando"} · <span className="tabular-nums">{Math.min(noLote, c.lote_tamanho)} de {c.lote_tamanho}</span>
                </span>
              )}
            </li>
            {m.followups_agendados > 0 && m.proximo_followup && (
              <li className="flex items-center gap-2">
                <Check className="size-3.5 text-success" /> Follow-up agendado · {diaSemana(m.proximo_followup)}
              </li>
            )}
            {m.respondidas > 0 && (
              <li className="flex items-center gap-2">
                <Check className="size-3.5 text-success" /> {m.respondidas} {m.respondidas === 1 ? "resposta" : "respostas"}
              </li>
            )}
          </ul>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
