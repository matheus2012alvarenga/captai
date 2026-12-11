/** Logs claros em português, com horário de São Paulo. */
const hora = () =>
  new Date().toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour12: false });

export const log = {
  info: (msg: string) => console.log(`[${hora()}] ${msg}`),
  warn: (msg: string) => console.warn(`[${hora()}] ⚠️  ${msg}`),
  error: (msg: string, err?: unknown) =>
    console.error(`[${hora()}] ❌ ${msg}${err ? ` — ${err instanceof Error ? err.message : String(err)}` : ""}`),
};

/** "Meu WhatsApp (a1b2c3)" — nome amigável da instância nos logs */
export const rotulo = (inst: { id: string; nome?: string | null }) => `${inst.nome ?? "Instância"} (${inst.id.slice(0, 6)})`;
