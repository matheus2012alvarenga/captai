"use client";

import { useEffect, useMemo, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";

/**
 * Avisa na hora (em qualquer tela do app) quando uma conversa vira "Interessado".
 * Usa o Realtime das conversas; cada conversa avisa uma vez só.
 */
export function InterestNotifier({ userId }: { userId: string }) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  pathRef.current = pathname;
  const conhecidas = useRef<Set<string> | null>(null);

  useEffect(() => {
    let vivo = true;
    void supabase
      .from("conversations")
      .select("id")
      .eq("classificacao", "interessado")
      .limit(5000)
      .then(({ data }) => {
        if (vivo) conhecidas.current = new Set((data ?? []).map((c) => c.id));
      });

    const ch = supabase
      .channel(`interesse-${userId}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "conversations", filter: `user_id=eq.${userId}` }, (p) => {
        const c = p.new as { id: string; classificacao: string | null; contato_nome: string | null; telefone: string; ultima_mensagem: string | null };
        const set = conhecidas.current;
        if (!set || c.classificacao !== "interessado" || set.has(c.id)) return;
        set.add(c.id);
        const abrir = () => router.push(`/app/conversas?c=${c.id}`);
        // Já está olhando as conversas: a própria lista mostra a etiqueta
        if (pathRef.current.startsWith("/app/conversas")) return;
        toast.success(`Novo interessado: ${c.contato_nome ?? `+${c.telefone}`}`, {
          description: c.ultima_mensagem ? `“${c.ultima_mensagem.slice(0, 90)}”` : undefined,
          duration: 12_000,
          action: { label: "Abrir conversa", onClick: abrir },
        });
      })
      .subscribe();
    return () => {
      vivo = false;
      void supabase.removeChannel(ch);
    };
  }, [supabase, userId, router]);

  return null;
}
