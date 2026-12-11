import { existsSync } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  generateMessageIDV2,
  isJidBroadcast,
  isJidGroup,
  isLidUser,
  isPnUser,
  makeCacheableSignalKeyStore,
  normalizeMessageContent,
  proto,
  useMultiFileAuthState,
  type WAMessage,
  type WASocket,
} from "@whiskeysockets/baileys";
import pino from "pino";
import { env } from "./env.ts";
import { log } from "./log.ts";
import { jidUser } from "./phone.ts";
import type { CloseReason, DeliveryStatus, InboundMessage, SessionEvents, WhatsAppProvider, WhatsAppSession } from "./provider.ts";

const logger = pino({ level: env.debug ? "debug" : "silent" });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const rand = (min: number, max: number) => Math.round(min + Math.random() * (max - min));

// Versão do WhatsApp Web: busca uma vez; se falhar, o Baileys usa a embutida
let versionPromise: Promise<[number, number, number] | undefined> | null = null;
const getVersion = () =>
  (versionPromise ??= fetchLatestBaileysVersion()
    .then((v) => v.version as [number, number, number])
    .catch(() => undefined));

const STATUS_MAP: Partial<Record<number, DeliveryStatus>> = {
  [proto.WebMessageInfo.Status.SERVER_ACK]: "enviada",
  [proto.WebMessageInfo.Status.DELIVERY_ACK]: "entregue",
  [proto.WebMessageInfo.Status.READ]: "lida",
  [proto.WebMessageInfo.Status.PLAYED]: "lida",
};

/** Texto legível de qualquer tipo de mensagem */
function messageText(m: WAMessage): string | null {
  const c = normalizeMessageContent(m.message);
  if (!c) return null;
  if (c.protocolMessage || c.reactionMessage || c.senderKeyDistributionMessage) return null;
  return (
    c.conversation ??
    c.extendedTextMessage?.text ??
    c.imageMessage?.caption ??
    c.videoMessage?.caption ??
    c.documentMessage?.caption ??
    (c.imageMessage ? "📷 Foto" : null) ??
    (c.videoMessage ? "🎥 Vídeo" : null) ??
    (c.audioMessage ? "🎤 Áudio" : null) ??
    (c.documentMessage ? `📄 ${c.documentMessage.fileName ?? "Documento"}` : null) ??
    (c.stickerMessage ? "Figurinha" : null) ??
    (c.contactMessage ? "👤 Contato" : null) ??
    (c.locationMessage ? "📍 Localização" : null) ??
    c.buttonsResponseMessage?.selectedDisplayText ??
    c.listResponseMessage?.title ??
    null
  );
}

class BaileysSession implements WhatsAppSession {
  private sock: WASocket | null = null;
  private stopped = false;
  private everOpened = false;

  constructor(
    readonly instanceId: string,
    private readonly dir: string,
    private readonly events: SessionEvents,
  ) {}

  async start() {
    this.stopped = false;
    await mkdir(this.dir, { recursive: true });
    const { state, saveCreds } = await useMultiFileAuthState(this.dir);
    const version = await getVersion();
    const hadCreds = Boolean(state.creds.registered || state.creds.me);

    const sock = makeWASocket({
      ...(version ? { version } : {}),
      auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, logger) },
      logger,
      browser: Browsers.windows("Desktop"),
      markOnlineOnConnect: false, // o celular continua recebendo notificações normalmente
      syncFullHistory: false,
      shouldSyncHistoryMessage: () => false,
      generateHighQualityLinkPreview: false,
      getMessage: async () => undefined,
    });
    this.sock = sock;

    sock.ev.on("creds.update", saveCreds);

    sock.ev.on("connection.update", async (u) => {
      if (this.sock !== sock) return; // evento de um socket antigo
      try {
        if (u.qr) await this.events.onQr(u.qr);
        if (u.connection === "connecting" && hadCreds) await this.events.onConnecting();
        if (u.connection === "open") {
          this.everOpened = true;
          const me = sock.user;
          await this.events.onConnected({ phone: me?.id ? jidUser(me.id) : "", name: me?.name ?? me?.notify ?? null });
        }
        if (u.connection === "close") {
          this.sock = null;
          if (this.stopped) return;
          const err = u.lastDisconnect?.error as { output?: { statusCode?: number }; message?: string } | undefined;
          const code = err?.output?.statusCode;
          const detail = `${code ?? "?"} ${err?.message ?? ""}`.trim();
          let reason: CloseReason;
          if (code === DisconnectReason.loggedOut || code === DisconnectReason.badSession) reason = "logged_out";
          else if (code === DisconnectReason.connectionReplaced) reason = "replaced";
          else if (code === DisconnectReason.forbidden) reason = "forbidden";
          else if (code === DisconnectReason.restartRequired) reason = "restart";
          else if (code === DisconnectReason.timedOut && !hadCreds && !this.everOpened && !state.creds.registered) reason = "qr_expired";
          else reason = "network";
          await this.events.onClosed({ reason, detail });
        }
      } catch (e) {
        log.error(`Erro ao tratar a conexão ${this.instanceId.slice(0, 6)}`, e);
      }
    });

    sock.ev.on("messages.upsert", async ({ messages, type }) => {
      if (type !== "notify") return;
      const out: InboundMessage[] = [];
      for (const m of messages) {
        const jid = m.key.remoteJid;
        if (!jid || !m.key.id || isJidGroup(jid) || isJidBroadcast(jid) || jid.endsWith("@newsletter")) continue;
        const text = messageText(m);
        if (text === null) continue;
        // Com o novo endereçamento (@lid), o telefone vem em remoteJidAlt
        const alt = m.key.remoteJidAlt;
        const pnJid = isPnUser(jid) ? jid : alt && isPnUser(alt) ? alt : null;
        out.push({
          waMessageId: m.key.id,
          jid,
          phone: pnJid ? jidUser(pnJid) : await this.phoneForJid(jid),
          fromMe: Boolean(m.key.fromMe),
          pushName: m.pushName ?? null,
          text,
          timestamp: new Date(Number(m.messageTimestamp ?? Date.now() / 1000) * 1000),
        });
      }
      if (out.length) await Promise.resolve(this.events.onMessages(out)).catch((e) => log.error("Erro ao gravar mensagens recebidas", e));
    });

    sock.ev.on("messages.update", async (updates) => {
      const out: { waMessageId: string; status: DeliveryStatus }[] = [];
      for (const { key, update } of updates) {
        if (!key.fromMe || !key.id || update.status == null) continue;
        const st = STATUS_MAP[update.status];
        if (st) out.push({ waMessageId: key.id, status: st });
      }
      if (out.length) await Promise.resolve(this.events.onStatus(out)).catch((e) => log.error("Erro ao gravar confirmações", e));
    });
  }

  async stop() {
    this.stopped = true;
    const s = this.sock;
    this.sock = null;
    try {
      s?.end(undefined);
    } catch {
      /* já fechado */
    }
  }

  async logout() {
    this.stopped = true;
    const s = this.sock;
    this.sock = null;
    try {
      await s?.logout("Desconectado pelo usuário");
    } catch {
      /* sem conexão: só apagamos as credenciais */
    }
    try {
      s?.end(undefined);
    } catch {
      /* ok */
    }
    await rm(this.dir, { recursive: true, force: true });
  }

  private requireSock() {
    if (!this.sock) throw new Error("WhatsApp desconectado");
    return this.sock;
  }

  async checkNumber(phone: string) {
    const res = await this.requireSock().onWhatsApp(phone);
    const hit = res?.find((r) => r.exists);
    return { exists: Boolean(hit), jid: hit?.jid ?? null };
  }

  newMessageId() {
    return generateMessageIDV2(this.sock?.user?.id);
  }

  async sendText(jid: string, text: string, messageId?: string) {
    const sock = this.requireSock();
    // "digitando…" proporcional ao tamanho do texto (2–7s), como uma pessoa
    try {
      await sock.presenceSubscribe(jid);
      await sock.sendPresenceUpdate("composing", jid);
      await sleep(Math.min(7000, 1500 + text.length * 35 + rand(0, 1200)));
      await sock.sendPresenceUpdate("paused", jid);
    } catch {
      /* presença é opcional */
    }
    const sent = await sock.sendMessage(jid, { text }, messageId ? { messageId } : undefined);
    if (!sent?.key.id) throw new Error("O WhatsApp não confirmou o envio");
    return { waMessageId: sent.key.id };
  }

  async phoneForJid(jid: string) {
    if (isPnUser(jid)) return jidUser(jid);
    if (!isLidUser(jid) || !this.sock) return null;
    try {
      const pn = await this.sock.signalRepository.lidMapping.getPNForLID(jid);
      return pn ? jidUser(pn) : null;
    } catch {
      return null;
    }
  }
}

export class BaileysProvider implements WhatsAppProvider {
  readonly name = "baileys";
  private dirFor = (id: string) => path.join(env.sessionsDir, id);

  createSession(instanceId: string, events: SessionEvents): WhatsAppSession {
    return new BaileysSession(instanceId, this.dirFor(instanceId), events);
  }

  async deleteCredentials(instanceId: string) {
    await rm(this.dirFor(instanceId), { recursive: true, force: true });
  }

  hasCredentials(instanceId: string) {
    return existsSync(path.join(this.dirFor(instanceId), "creds.json"));
  }
}
