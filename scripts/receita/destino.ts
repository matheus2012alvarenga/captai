/**
 * Para onde as empresas vão.
 *
 * - Padrão: Supabase (usa NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY do .env.local).
 * - Se DATABASE_URL estiver definido, grava direto num Postgres (ex.: um servidor maior no
 *   futuro), sem mudar nada no código — basta ter rodado as migrations de /supabase/migrations.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import pg from "pg";

export interface CompanyRow {
  cnpj: string;
  nome_fantasia: string | null;
  razao_social: string | null;
  cnae_principal: string;
  porte: "MEI" | "ME" | "EPP" | "DEMAIS" | null;
  matriz: boolean;
  data_abertura: string | null;
  logradouro: string | null;
  numero: string | null;
  bairro: string | null;
  cep: string | null;
  municipio: string;
  municipio_ibge: number | null;
  uf: string;
  ddd1: number | null;
  telefone1: string | null;
  ddd2: number | null;
  telefone2: string | null;
  telefone: string;
  is_celular: boolean;
  email: string | null;
  ref_mes: string;
}

export interface NichoRow {
  slug: string;
  nome: string;
  categoria: string;
  termos: string[];
  cnaes: string[];
}

export interface ImportRun {
  ref_mes: string;
  ufs: string[];
  total: number;
  removidas: number;
  tamanho_mb: number | null;
  iniciado_em: string;
}

export interface Destino {
  nome: string;
  upsertCompanies(rows: CompanyRow[]): Promise<void>;
  upsertNichos(rows: NichoRow[]): Promise<void>;
  deleteStale(ufs: string[], refMes: string): Promise<number>;
  /** Atualiza o resumo de cidades com empresas (usado pelo onboarding e pelo assistente). */
  refreshCidades(): Promise<number>;
  storage(): Promise<{ banco_mb: number; companies_mb: number; companies_linhas: number }>;
  logRun(run: ImportRun): Promise<void>;
  close(): Promise<void>;
}

const COLS: (keyof CompanyRow)[] = [
  "cnpj", "nome_fantasia", "razao_social", "cnae_principal", "porte", "matriz", "data_abertura", "logradouro", "numero",
  "bairro", "cep", "municipio", "municipio_ibge", "uf", "ddd1", "telefone1", "ddd2", "telefone2", "telefone",
  "is_celular", "email", "ref_mes",
];

class SupabaseDestino implements Destino {
  nome = "Supabase";
  private db: SupabaseClient;
  constructor(url: string, key: string) {
    this.db = createClient(url, key, { auth: { persistSession: false } });
  }
  private async retry<T>(what: string, fn: () => PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
    for (let attempt = 1; ; attempt++) {
      const { data, error } = await fn();
      if (!error) return data;
      if (attempt >= 5) throw new Error(`${what}: ${error.message}`);
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
  async upsertCompanies(rows: CompanyRow[]) {
    const payload = rows.map((r) => ({ ...r, atualizado_em: new Date().toISOString() }));
    await this.retry("upsert companies", () => this.db.from("companies").upsert(payload, { onConflict: "cnpj" }));
  }
  async upsertNichos(rows: NichoRow[]) {
    await this.retry("upsert cnae_aliases", () => this.db.from("cnae_aliases").upsert(rows, { onConflict: "slug" }));
    const slugs = rows.map((r) => r.slug);
    await this.retry("limpar nichos removidos", () =>
      this.db.from("cnae_aliases").delete().not("slug", "in", `(${slugs.map((s) => `"${s}"`).join(",")})`),
    );
  }
  async deleteStale(ufs: string[], refMes: string) {
    return this.retry("remover desatualizadas", () => this.db.rpc("companies_delete_stale", { p_ufs: ufs, p_ref_mes: refMes })) as Promise<number>;
  }
  async refreshCidades() {
    return this.retry("resumo de cidades", () => this.db.rpc("refresh_cidades_disponiveis")) as Promise<number>;
  }
  async storage() {
    const data = await this.retry("tamanho do banco", () => this.db.rpc("receita_storage_stats"));
    const row = (data as { banco_mb: number; companies_mb: number; companies_linhas: number }[])[0];
    return { banco_mb: Number(row.banco_mb), companies_mb: Number(row.companies_mb), companies_linhas: Number(row.companies_linhas) };
  }
  async logRun(run: ImportRun) {
    await this.retry("registrar import", () => this.db.from("receita_imports").insert(run));
  }
  async close() {}
}

class PostgresDestino implements Destino {
  nome = "Postgres (DATABASE_URL)";
  private pool: pg.Pool;
  constructor(url: string) {
    this.pool = new pg.Pool({ connectionString: url, max: 4 });
  }
  async upsertCompanies(rows: CompanyRow[]): Promise<void> {
    // Postgres aceita até 65.535 parâmetros por comando → lotes de no máximo 2.000 linhas
    if (rows.length > 2000) {
      for (let i = 0; i < rows.length; i += 2000) await this.upsertCompanies(rows.slice(i, i + 2000));
      return;
    }
    const values: unknown[] = [];
    const tuples = rows.map((r, i) => {
      COLS.forEach((c) => values.push(r[c]));
      return `(${COLS.map((_, j) => `$${i * COLS.length + j + 1}`).join(",")}, now())`;
    });
    const updates = COLS.filter((c) => c !== "cnpj").map((c) => `${c} = excluded.${c}`).join(", ");
    await this.pool.query(
      `insert into public.companies (${COLS.join(",")}, atualizado_em) values ${tuples.join(",")}
       on conflict (cnpj) do update set ${updates}, atualizado_em = now()`,
      values,
    );
  }
  async upsertNichos(rows: NichoRow[]) {
    const client = await this.pool.connect();
    try {
      await client.query("begin");
      for (const r of rows) {
        await client.query(
          `insert into public.cnae_aliases (slug, nome, categoria, termos, cnaes) values ($1,$2,$3,$4,$5)
           on conflict (slug) do update set nome = excluded.nome, categoria = excluded.categoria, termos = excluded.termos, cnaes = excluded.cnaes`,
          [r.slug, r.nome, r.categoria, r.termos, r.cnaes],
        );
      }
      await client.query("delete from public.cnae_aliases where slug <> all($1)", [rows.map((r) => r.slug)]);
      await client.query("commit");
    } catch (e) {
      await client.query("rollback");
      throw e;
    } finally {
      client.release();
    }
  }
  async deleteStale(ufs: string[], refMes: string) {
    const { rows } = await this.pool.query("select public.companies_delete_stale($1, $2) as n", [ufs, refMes]);
    return Number(rows[0].n);
  }
  async refreshCidades() {
    const { rows } = await this.pool.query("select public.refresh_cidades_disponiveis() as n");
    return Number(rows[0].n);
  }
  async storage() {
    const { rows } = await this.pool.query("select * from public.receita_storage_stats()");
    return { banco_mb: Number(rows[0].banco_mb), companies_mb: Number(rows[0].companies_mb), companies_linhas: Number(rows[0].companies_linhas) };
  }
  async logRun(run: ImportRun) {
    await this.pool.query(
      "insert into public.receita_imports (ref_mes, ufs, total, removidas, tamanho_mb, iniciado_em) values ($1,$2,$3,$4,$5,$6)",
      [run.ref_mes, run.ufs, run.total, run.removidas, run.tamanho_mb, run.iniciado_em],
    );
  }
  async close() {
    await this.pool.end();
  }
}

export function createDestino(): Destino {
  if (process.env.DATABASE_URL) return new PostgresDestino(process.env.DATABASE_URL);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Faltam NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.local (ou DATABASE_URL).");
  return new SupabaseDestino(url, key);
}
