/**
 * Interface de provedor de WhatsApp. Hoje só existe a implementação com Baileys
 * (baileys-provider.ts); trocar de provedor no futuro = implementar estas interfaces.
 */

export type CloseReason =
  | "logged_out" //        desconectado pelo celular (ou sessão inválida) → precisa de QR novo
  | "qr_expired" //        ninguém escaneou o QR a tempo
  | "replaced" //          a mesma sessão foi aberta em outro lugar
  | "forbidden" //         número bloqueado/banido pelo WhatsApp
  | "restart" //           o WhatsApp pediu para reiniciar (normal logo após escanear)
  | "network"; //          queda de conexão → reconectar com backoff

export interface InboundMessage {
  waMessageId: string;
  /** JID de onde veio (pode ser @lid) */
  jid: string;
  /** Telefone (E.164 sem "+"), quando o WhatsApp informa */
  phone: string | null;
  fromMe: boolean;
  pushName: string | null;
  text: string;
  timestamp: Date;
}

export type DeliveryStatus = "enviada" | "entregue" | "lida";

export interface SessionEvents {
  onQr(qr: string): void | Promise<void>;
  onConnecting(): void | Promise<void>;
  onConnected(info: { phone: string; name: string | null }): void | Promise<void>;
  onClosed(info: { reason: CloseReason; detail: string }): void | Promise<void>;
  onMessages(msgs: InboundMessage[]): void | Promise<void>;
  onStatus(updates: { waMessageId: string; status: DeliveryStatus }[]): void | Promise<void>;
}

export interface WhatsAppSession {
  readonly instanceId: string;
  /** Abre a conexão (gera QR se não houver credenciais salvas). */
  start(): Promise<void>;
  /** Fecha a conexão SEM deslogar (credenciais continuam salvas). */
  stop(): Promise<void>;
  /** Desloga do WhatsApp e apaga as credenciais. */
  logout(): Promise<void>;
  /** Verifica se o número tem WhatsApp; devolve o JID real. */
  checkNumber(phone: string): Promise<{ exists: boolean; jid: string | null }>;
  /** Gera o ID da mensagem ANTES do envio (para gravar no banco e evitar duplicata do "eco"). */
  newMessageId(): string;
  /** Envia texto, mostrando "digitando…" antes. */
  sendText(jid: string, text: string, messageId?: string): Promise<{ waMessageId: string }>;
  /** Telefone de um JID @lid (quando o WhatsApp já informou o mapeamento). */
  phoneForJid(jid: string): Promise<string | null>;
}

export interface WhatsAppProvider {
  readonly name: string;
  createSession(instanceId: string, events: SessionEvents): WhatsAppSession;
  /** Apaga as credenciais salvas de uma instância. */
  deleteCredentials(instanceId: string): Promise<void>;
  hasCredentials(instanceId: string): boolean;
}
