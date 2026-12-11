/**
 * Lê e valida o import.config.json (raiz do projeto).
 *
 * - ufs: estados a importar (ex.: ["MG", "SP"])
 * - cnaes: "nichos" = todos os CNAEs da tabela de nichos (src/features/companies/nichos.ts),
 *          ou uma lista explícita de CNAEs com 7 dígitos (ex.: ["8630504", "9313100"])
 * - municipiosIbge: [] = todas as cidades das UFs; ou códigos IBGE para limitar (ex.: [3106200])
 * - incluirMei: false descarta MEIs (economiza espaço no banco)
 * - somenteCelular: true guarda só empresas com celular (as que podem ter WhatsApp)
 * - mes: "auto" = mês mais recente publicado pela Receita; ou "AAAA-MM"
 * - pastaDados: onde os ZIPs e arquivos temporários ficam (fora do git)
 * - limiteAvisoMB: avisa no final se o banco passar desse tamanho
 * - tamanhoLote: linhas por upsert
 * - fonte: endereço público (WebDAV/Nextcloud) dos dados abertos do CNPJ
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { NICHOS } from "../../src/features/companies/nichos";

const schema = z.object({
  ufs: z.array(z.string().regex(/^[A-Z]{2}$/, "UF deve ter 2 letras maiúsculas")).min(1),
  cnaes: z.union([z.literal("nichos"), z.array(z.string().regex(/^\d{7}$/, "CNAE deve ter 7 dígitos")).min(1)]),
  municipiosIbge: z.array(z.number().int()).default([]),
  incluirMei: z.boolean().default(true),
  somenteCelular: z.boolean().default(false),
  mes: z.union([z.literal("auto"), z.string().regex(/^\d{4}-\d{2}$/)]).default("auto"),
  pastaDados: z.string().default("data/receita"),
  limiteAvisoMB: z.number().positive().default(400),
  tamanhoLote: z.number().int().min(100).max(5000).default(1000),
  fonte: z.object({
    baseUrl: z.string().url(),
    webdavUrl: z.string().url(),
    shareToken: z.string().min(5),
    pasta: z.string(),
  }),
});

export type ImportConfig = z.infer<typeof schema> & { cnaeSet: Set<string> };

export function loadConfig(file = "import.config.json"): ImportConfig {
  const raw = JSON.parse(readFileSync(path.resolve(file), "utf8"));
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `  • ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`import.config.json inválido:\n${msg}`);
  }
  const cfg = parsed.data;
  const cnaes = cfg.cnaes === "nichos" ? NICHOS.flatMap((n) => n.cnaes) : cfg.cnaes;
  return { ...cfg, cnaeSet: new Set(cnaes) };
}
