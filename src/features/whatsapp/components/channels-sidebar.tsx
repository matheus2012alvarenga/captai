"use client";

import Link from "next/link";
import { Plus, Smartphone } from "lucide-react";
import { PLANS } from "@/config/plans";
import { cn } from "@/lib/utils";
import { STATUS_INFO, TONE_DOT, formatNumero } from "../types";
import { useChannels } from "./channels-provider";

/** Bloco "Seus canais" da sidebar, com o status de cada número em tempo real. */
export function ChannelsSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { instances, workerOnline, openConnect } = useChannels();
  const visiveis = instances.filter((i) => i.status !== "removing");
  const podeMais = visiveis.length < PLANS.pro.limits.whatsappInstances;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between px-2.5">
        <Link href="/app/canais" onClick={onNavigate} className="text-[11px] font-medium tracking-wide text-ink-muted uppercase hover:text-ink">
          Seus canais
        </Link>
        {visiveis.length > 0 && podeMais && (
          <button
            type="button"
            onClick={() => openConnect()}
            aria-label="Conectar outro WhatsApp"
            className="grid size-6 place-items-center rounded-md text-ink-muted transition-colors hover:bg-surface hover:text-ink"
          >
            <Plus className="size-3.5" />
          </button>
        )}
      </div>

      {visiveis.length === 0 ? (
        <button
          type="button"
          onClick={() => openConnect()}
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-surface"
        >
          <ChannelIcon tone="neutral" />
          <span className="min-w-0">
            <span className="block truncate text-ink">WhatsApp</span>
            <span className="block truncate text-xs font-medium text-brand">Conectar número</span>
          </span>
        </button>
      ) : (
        visiveis.map((i) => {
          const info = STATUS_INFO[i.status];
          const offline = workerOnline === false && i.status === "connected";
          return (
            <Link
              key={i.id}
              href="/app/canais"
              onClick={onNavigate}
              className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors hover:bg-surface"
            >
              <ChannelIcon tone={offline ? "warning" : info.tone} />
              <span className="min-w-0">
                <span className="block truncate text-ink">{i.nome}</span>
                <span className="block truncate text-xs text-ink-muted">
                  {offline ? "Conector desligado" : i.status === "connected" ? formatNumero(i.numero) || info.label : info.label}
                </span>
              </span>
            </Link>
          );
        })
      )}
    </div>
  );
}

function ChannelIcon({ tone }: { tone: keyof typeof TONE_DOT }) {
  return (
    <span className="relative grid size-7 shrink-0 place-items-center rounded-md bg-surface">
      <Smartphone className="size-3.5 text-ink-muted" />
      <span className={cn("absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full border-2 border-white", TONE_DOT[tone])} aria-hidden />
    </span>
  );
}
