import QRCode from "qrcode";
import { db, updateInstance, type Instance } from "./db.ts";
import { handleInbound, handleStatus } from "./inbound.ts";
import { log, rotulo } from "./log.ts";
import { canonicalBR, mask } from "./phone.ts";
import type { CloseReason, WhatsAppProvider, WhatsAppSession } from "./provider.ts";

type Info = Pick<Instance, "id" | "user_id" | "nome">;

interface Running {
  session: WhatsAppSession;
  inst: Info;
  connected: boolean;
  /** updated_at do pedido de QR que originou esta sessão (evita reiniciar duas vezes) */
  requestKey: string | null;
  qrCount: number;
}

const MSG = {
  loggedOut: "Desconectado pelo celular. Gere um novo QR Code para conectar de novo.",
  replaced: "Este número foi aberto em outro computador/aba. Gere um novo QR Code para usar aqui.",
  forbidden: "O WhatsApp bloqueou este número. Verifique o aplicativo no celular.",
  noSession: "Sessão não encontrada neste computador. Gere um novo QR Code.",
  network: "Sem conexão com o WhatsApp. Tentando reconectar…",
};

/** Cuida de todas as instâncias: o banco diz o que fazer, as sessões avisam o que aconteceu. */
export class InstanceManager {
  private running = new Map<string, Running>();
  private locks = new Map<string, Promise<unknown>>();
  private retries = new Map<string, number>();
  private timers = new Map<string, NodeJS.Timeout>();

  constructor(private readonly provider: WhatsAppProvider) {}

  get activeCount() {
    return [...this.running.values()].filter((r) => r.connected).length;
  }

  connectedSessions(): { id: string; session: WhatsAppSession; inst: Info }[] {
    return [...this.running.entries()].filter(([, r]) => r.connected).map(([id, r]) => ({ id, session: r.session, inst: r.inst }));
  }

  isRunning(id: string) {
    return this.running.has(id);
  }

  /** Serializa as ações por instância (nunca duas ao mesmo tempo para o mesmo número). */
  private withLock<T>(id: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.locks.get(id) ?? Promise.resolve();
    const next = prev.then(fn, fn);
    this.locks.set(
      id,
      next.catch(() => undefined),
    );
    return next;
  }

  /** Lê a instância no banco e reage ao status atual. */
  async refresh(id: string) {
    const { data } = await db.from("whatsapp_instances").select("*").eq("id", id).maybeSingle();
    if (data) await this.reconcile(data);
    else await this.forget(id);
  }

  reconcile(row: Instance): Promise<void> {
    return this.withLock(row.id, async () => {
      const run = this.running.get(row.id);
      switch (row.status) {
        case "pending": {
          if (run && run.requestKey === row.updated_at) return; // já atendido
          if (run) await this.stopSession(row.id);
          log.info(`🆕 ${rotulo(row)}: gerando QR Code…`);
          await this.startSession(row, row.updated_at);
          return;
        }
        case "qr":
        case "connecting":
        case "connected": {
          if (run || this.timers.has(row.id)) return;
          if (row.status !== "qr" && !this.provider.hasCredentials(row.id)) {
            await updateInstance(row.id, { status: "disconnected", qr_code: null, ultimo_erro: MSG.noSession }, ["connecting", "connected"]);
            log.warn(`${rotulo(row)}: sem credenciais salvas — marcada como desconectada`);
            return;
          }
          log.info(`🔁 ${rotulo(row)}: restaurando sessão…`);
          await this.startSession(row, null);
          return;
        }
        case "logout":
        case "removing": {
          this.clearTimer(row.id);
          if (run) {
            this.running.delete(row.id);
            await run.session.logout();
          } else await this.provider.deleteCredentials(row.id);
          if (row.status === "removing") {
            await db.from("whatsapp_instances").delete().eq("id", row.id);
            log.info(`🗑  ${rotulo(row)}: removida`);
          } else {
            await updateInstance(row.id, { status: "disconnected", qr_code: null, ultimo_erro: null }, ["logout"]);
            log.info(`🔌 ${rotulo(row)}: desconectada pelo usuário`);
          }
          return;
        }
        default: {
          // disconnected | expired | error → não deve haver sessão aberta
          this.clearTimer(row.id);
          if (run) await this.stopSession(row.id);
        }
      }
    });
  }

  /** Linha apagada no banco: fecha a sessão e apaga as credenciais. */
  forget(id: string) {
    return this.withLock(id, async () => {
      this.clearTimer(id);
      const run = this.running.get(id);
      this.running.delete(id);
      if (run) await run.session.logout();
      else await this.provider.deleteCredentials(id);
    });
  }

  async stopAll() {
    for (const id of this.timers.keys()) this.clearTimer(id);
    await Promise.all([...this.running.keys()].map((id) => this.stopSession(id)));
  }

  private clearTimer(id: string) {
    const t = this.timers.get(id);
    if (t) clearTimeout(t);
    this.timers.delete(id);
  }

  private async stopSession(id: string) {
    const run = this.running.get(id);
    this.running.delete(id);
    await run?.session.stop();
  }

  private async startSession(inst: Info, requestKey: string | null) {
    const id = inst.id;
    const run: Running = { inst, connected: false, requestKey, qrCount: 0, session: null as unknown as WhatsAppSession };
    run.session = this.provider.createSession(id, {
      onQr: async (qr) => {
        if (this.running.get(id) !== run) return;
        run.qrCount++;
        const dataUrl = await QRCode.toDataURL(qr, { margin: 1, width: 320, errorCorrectionLevel: "M" });
        await updateInstance(id, { status: "qr", qr_code: dataUrl, qr_atualizado_em: new Date().toISOString(), ultimo_erro: null }, ["pending", "qr", "connecting"]);
        if (run.qrCount === 1) log.info(`📱 ${rotulo(inst)}: QR Code pronto — escaneie pelo app`);
      },
      onConnecting: async () => {
        if (this.running.get(id) !== run) return;
        await updateInstance(id, { status: "connecting" }, ["pending", "qr", "connecting"]);
      },
      onConnected: async ({ phone }) => {
        if (this.running.get(id) !== run) return;
        run.connected = true;
        this.retries.delete(id);
        const numero = phone ? canonicalBR(phone) : null;
        const { data: cur } = await db.from("whatsapp_instances").select("conectado_em, status").eq("id", id).maybeSingle();
        await updateInstance(
          id,
          { status: "connected", numero, qr_code: null, ultimo_erro: null, conectado_em: cur?.conectado_em ?? new Date().toISOString() },
          ["pending", "qr", "connecting", "connected"],
        );
        log.info(`✅ ${rotulo(inst)} conectada${numero ? ` (${mask(numero)})` : ""}`);
        // Se o usuário pediu para desconectar/remover enquanto conectava, atende agora
        if (cur && (cur.status === "logout" || cur.status === "removing")) void this.refresh(id);
      },
      onClosed: async ({ reason, detail }) => {
        if (this.running.get(id) !== run) return; // fechamento pedido por nós
        this.running.delete(id);
        await this.handleClose(inst, run, reason, detail);
      },
      onMessages: (msgs) => handleInbound(inst, msgs),
      onStatus: (updates) => handleStatus(id, updates),
    });
    this.running.set(id, run);
    try {
      await run.session.start();
    } catch (e) {
      this.running.delete(id);
      log.error(`${rotulo(inst)}: não foi possível iniciar`, e);
      await updateInstance(id, { status: "error", ultimo_erro: "Falha ao iniciar a conexão. Tente gerar um novo QR Code." });
    }
  }

  private async handleClose(inst: Info, run: Running, reason: CloseReason, detail: string) {
    const id = inst.id;
    switch (reason) {
      case "restart":
        // Normal logo após escanear o QR: reabre na hora com as credenciais novas
        log.info(`🔄 ${rotulo(inst)}: reiniciando conexão…`);
        await this.withLock(id, () => this.startSession(inst, run.requestKey));
        return;
      case "qr_expired":
        await this.provider.deleteCredentials(id);
        await updateInstance(id, { status: "expired", qr_code: null }, ["pending", "qr", "connecting"]);
        log.info(`⌛ ${rotulo(inst)}: QR Code expirou sem leitura`);
        return;
      case "logged_out":
        await this.provider.deleteCredentials(id);
        await updateInstance(id, { status: "disconnected", qr_code: null, ultimo_erro: MSG.loggedOut }, ["pending", "qr", "connecting", "connected"]);
        log.warn(`${rotulo(inst)}: desconectada pelo celular`);
        return;
      case "replaced":
        await updateInstance(id, { status: "error", qr_code: null, ultimo_erro: MSG.replaced }, ["pending", "qr", "connecting", "connected"]);
        log.warn(`${rotulo(inst)}: sessão aberta em outro lugar`);
        return;
      case "forbidden":
        await updateInstance(id, { status: "error", qr_code: null, ultimo_erro: MSG.forbidden }, ["pending", "qr", "connecting", "connected"]);
        log.error(`${rotulo(inst)}: número bloqueado pelo WhatsApp (${detail})`);
        return;
      case "network": {
        // Reconexão com backoff exponencial: 2s, 4s, 8s… até 60s (+ variação aleatória)
        const n = (this.retries.get(id) ?? 0) + 1;
        this.retries.set(id, n);
        const delay = Math.min(60_000, 2_000 * 2 ** (n - 1)) + Math.round(Math.random() * 1_000);
        if (run.connected || n > 1) {
          await updateInstance(id, { status: "connecting", ultimo_erro: n >= 4 ? MSG.network : null }, ["connected", "connecting"]);
        }
        log.warn(`${rotulo(inst)}: conexão caiu (${detail}). Reconectando em ${Math.round(delay / 1000)}s (tentativa ${n})`);
        this.clearTimer(id);
        this.timers.set(
          id,
          setTimeout(() => {
            this.timers.delete(id);
            void this.withLock(id, async () => {
              const { data } = await db.from("whatsapp_instances").select("status").eq("id", id).maybeSingle();
              if (!data || !["pending", "qr", "connecting", "connected"].includes(data.status) || this.running.has(id)) return;
              await this.startSession(inst, run.requestKey);
            });
          }, delay),
        );
      }
    }
  }
}
