/** Tipos e rótulos do WhatsApp compartilhados entre servidor e navegador. */

export type InstanceStatus = "pending" | "qr" | "connecting" | "connected" | "disconnected" | "expired" | "logout" | "removing" | "error";

export interface InstanceView {
  id: string;
  nome: string;
  numero: string | null;
  status: InstanceStatus;
  qr_code: string | null;
  qr_atualizado_em: string | null;
  ultimo_erro: string | null;
  limite_diario: number;
  enviados_hoje: number;
  enviados_dia: string | null;
  aquecimento_dia: number;
  conectado_em: string | null;
  ultimo_envio_em: string | null;
  created_at: string;
}

export const INSTANCE_COLUMNS =
  "id, nome, numero, status, qr_code, qr_atualizado_em, ultimo_erro, limite_diario, enviados_hoje, enviados_dia, aquecimento_dia, conectado_em, ultimo_envio_em, created_at";

export type Tone = "success" | "warning" | "danger" | "neutral";

export const STATUS_INFO: Record<InstanceStatus, { label: string; tone: Tone }> = {
  pending: { label: "Gerando QR Code…", tone: "warning" },
  qr: { label: "Aguardando leitura do QR", tone: "warning" },
  connecting: { label: "Conectando…", tone: "warning" },
  connected: { label: "Conectado", tone: "success" },
  disconnected: { label: "Desconectado", tone: "neutral" },
  expired: { label: "QR Code expirou", tone: "neutral" },
  logout: { label: "Desconectando…", tone: "neutral" },
  removing: { label: "Removendo…", tone: "neutral" },
  error: { label: "Precisa de atenção", tone: "danger" },
};

export const TONE_DOT: Record<Tone, string> = {
  success: "bg-success",
  warning: "bg-amber-400",
  danger: "bg-danger",
  neutral: "bg-[#C9C9CE]",
};

/** Pode pedir um QR novo nesse status? */
export const canRequestQr = (s: InstanceStatus) => s === "disconnected" || s === "expired" || s === "error";

/** "5531999998888" → "(31) 99999-8888" */
export function formatNumero(n: string | null): string {
  if (!n) return "";
  const m = n.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : `+${n}`;
}

/** Enviados hoje (zera quando muda o dia em São Paulo) */
export function sentToday(i: Pick<InstanceView, "enviados_hoje" | "enviados_dia">): number {
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  return i.enviados_dia === hoje ? i.enviados_hoje : 0;
}
