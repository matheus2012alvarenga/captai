/**
 * Verificação de site em segundo plano (seção 6 da especificação).
 * Pega CNPJs da fila `site_check_queue` (campanhas "só sem site" têm prioridade),
 * testa os domínios prováveis com limite de concorrência e grava has_website/website_url
 * na empresa (cache de 30 dias). Nada de API paga: só DNS + HTTP.
 */
import { checkCompanySite, comLimite, SITE_CACHE_DIAS, type CompanyForSite, type SiteResult } from "@/features/sites/checker";
import { db } from "./db.ts";
import { env } from "./env.ts";
import { log } from "./log.ts";

export async function salvarSite(cnpj: string, r: SiteResult) {
  const { error } = await db.rpc("worker_save_site_check", { p_cnpj: cnpj, p_has: r.has, p_url: r.url, p_motivo: r.motivo });
  if (error) log.error("Falha ao salvar a verificação de site", error.message);
}

/**
 * Situação do site da empresa, verificando na hora se ainda não tem resultado (ou se venceu).
 * Usado pelo agendador de campanhas antes de mandar a 1ª mensagem.
 */
export async function siteDaEmpresa(cnpj: string): Promise<{ has: boolean | null; url: string | null }> {
  const { data: c } = await db
    .from("companies")
    .select("cnpj, nome_fantasia, razao_social, email, telefone, has_website, website_url, site_verificado_em")
    .eq("cnpj", cnpj)
    .maybeSingle();
  if (!c) return { has: null, url: null };
  const fresco = c.site_verificado_em && Date.now() - new Date(c.site_verificado_em).getTime() < SITE_CACHE_DIAS * 864e5;
  if (fresco) return { has: c.has_website, url: c.website_url };
  const r = await checkCompanySite(c);
  await salvarSite(cnpj, r);
  return { has: r.has, url: r.url };
}

export class SiteChecker {
  private rodando = false;
  private ultimoLog = 0;
  private parcial = { total: 0, com: 0, sem: 0, incertas: 0 };

  /** Chamado a cada 15s: processa a fila em blocos até esvaziar. */
  async tick() {
    if (this.rodando || env.siteConcurrency === 0) return;
    this.rodando = true;
    try {
      for (let bloco = 0; bloco < 50; bloco++) {
        const { data, error } = await db.rpc("worker_claim_site_checks", { p_limit: env.siteConcurrency * 4 });
        if (error) return log.error("Falha ao ler a fila de sites", error.message);
        if (!data?.length) break;
        await comLimite(data, env.siteConcurrency, async (c: CompanyForSite & { cnpj: string }) => {
          const r = await checkCompanySite(c);
          await salvarSite(c.cnpj, r);
          this.parcial.total++;
          if (r.has === true) this.parcial.com++;
          else if (r.has === false) this.parcial.sem++;
          else this.parcial.incertas++;
        });
        this.resumo(false);
      }
      this.resumo(true);
    } finally {
      this.rodando = false;
    }
  }

  /** Um resumo a cada minuto (não polui o terminal com uma linha por empresa). */
  private resumo(fim: boolean) {
    const p = this.parcial;
    if (!p.total || (!fim && Date.now() - this.ultimoLog < 60_000)) return;
    log.info(`🌐 Sites verificados: ${p.total} (${p.com} com site, ${p.sem} sem site${p.incertas ? `, ${p.incertas} sem resposta` : ""})`);
    this.parcial = { total: 0, com: 0, sem: 0, incertas: 0 };
    this.ultimoLog = Date.now();
  }
}
