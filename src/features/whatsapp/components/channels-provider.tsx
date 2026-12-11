"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { INSTANCE_COLUMNS, type InstanceView } from "../types";

interface ChannelsCtx {
  instances: InstanceView[];
  /** null = ainda verificando */
  workerOnline: boolean | null;
  refresh: () => Promise<void>;
  /** Atualização otimista local (ex.: logo após uma ação) */
  patch: (id: string, p: Partial<InstanceView>) => void;
  /** Modal de conexão aberto para este id (ou "novo") */
  connectingId: string | null;
  openConnect: (id?: string) => void;
  closeConnect: () => void;
}

const Ctx = createContext<ChannelsCtx | null>(null);

/**
 * Números do usuário com atualização em tempo real (Supabase Realtime).
 * Um único canal por página, compartilhado pela sidebar, pela tela de canais e pelo modal do QR.
 */
export function ChannelsProvider({ userId, initial, children }: { userId: string; initial: InstanceView[]; children: React.ReactNode }) {
  const [instances, setInstances] = useState(initial);
  const [workerOnline, setWorkerOnline] = useState<boolean | null>(null);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const supabase = useMemo(() => createClient(), []);
  const alive = useRef(true);

  const refresh = useCallback(async () => {
    const { data } = await supabase.from("whatsapp_instances").select(INSTANCE_COLUMNS).order("created_at");
    if (data && alive.current) setInstances(data as InstanceView[]);
  }, [supabase]);

  const checkWorker = useCallback(async () => {
    const { data } = await supabase.from("worker_status").select("visto_em").order("visto_em", { ascending: false }).limit(1).maybeSingle();
    if (alive.current) setWorkerOnline(!!data && Date.now() - new Date(data.visto_em).getTime() < 60_000);
  }, [supabase]);

  useEffect(() => {
    alive.current = true;
    const channel = supabase
      .channel(`whatsapp-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "whatsapp_instances", filter: `user_id=eq.${userId}` }, (p) => {
        if (p.eventType === "INSERT") {
          const row = p.new as InstanceView;
          setInstances((list) => (list.some((i) => i.id === row.id) ? list : [...list, row]));
        } else if (p.eventType === "UPDATE") {
          const row = p.new as InstanceView;
          setInstances((list) => list.map((i) => (i.id === row.id ? { ...i, ...row } : i)));
        } else {
          const id = (p.old as { id?: string }).id;
          if (id) setInstances((list) => list.filter((i) => i.id !== id));
        }
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void refresh(); // pega o que mudou antes de assinar
      });
    void checkWorker();
    // Reserva: confere a cada 20s (Realtime pode cair; remoções não chegam com filtro)
    const t = setInterval(() => {
      void checkWorker();
      void refresh();
    }, 20_000);
    return () => {
      alive.current = false;
      clearInterval(t);
      void supabase.removeChannel(channel);
    };
  }, [supabase, userId, refresh, checkWorker]);

  // Enquanto algo está "removendo", confere mais rápido
  const removing = instances.some((i) => i.status === "removing");
  useEffect(() => {
    if (!removing) return;
    const t = setInterval(() => void refresh(), 2_000);
    return () => clearInterval(t);
  }, [removing, refresh]);

  const value: ChannelsCtx = {
    instances,
    workerOnline,
    refresh,
    patch: (id, p) => setInstances((list) => list.map((i) => (i.id === id ? { ...i, ...p } : i))),
    connectingId,
    openConnect: (id) => setConnectingId(id ?? "novo"),
    closeConnect: () => setConnectingId(null),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useChannels() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useChannels precisa estar dentro de <ChannelsProvider>");
  return ctx;
}
