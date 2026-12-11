/**
 * Import da base de CNPJ da Receita Federal → tabela `companies`.
 *
 *   npm run receita:contar      → baixa (se preciso) e só CONTA o que seria importado + estimativa de espaço
 *   npm run receita:importar    → baixa (se preciso), importa e remove o que saiu da base
 *   npm run receita:atualizar   → igual ao importar, sempre no mês mais recente, e apaga ZIPs de meses antigos
 *
 * O que é importado (import.config.json): estabelecimentos ATIVOS, com telefone válido,
 * das UFs e CNAEs configurados. Tudo por streaming — roda em qualquer Windows com Node.
 *
 * Passos:
 *   1. Estabelecimentos*.zip → filtra e grava num arquivo temporário (.ndjson)
 *   2. Empresas*.zip         → razão social e porte (só dos CNPJs filtrados)
 *   3. Simples.zip           → marca quem é MEI
 *   4. Grava no banco em lotes e remove empresas que não vieram nesta base
 */
import { createReadStream, createWriteStream, readdirSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { once } from "node:events";
import { NICHOS } from "../src/features/companies/nichos";
import { normalizePhone } from "../src/features/companies/phone";
import { getMunicipios, normalizeCityName } from "../src/lib/ibge";
import { loadConfig, type ImportConfig } from "./receita/config";
import { createDestino, type CompanyRow } from "./receita/destino";
import { downloadAll, monthDir, resolveMonth } from "./receita/fonte";
import { readLookup, readRows } from "./receita/leitor";

const args = new Set(process.argv.slice(2));
const MODE: "contar" | "importar" | "atualizar" = args.has("--contar") ? "contar" : args.has("--atualizar") ? "atualizar" : "importar";

const fmtN = (n: number) => n.toLocaleString("pt-BR");
const elapsed = (t0: number) => {
  const s = Math.round((Date.now() - t0) / 1000);
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}min ${s % 60}s`;
};

// ─── Municípios: código da Receita → nome bonito + código IBGE ─────────
/** Nomes que a Receita grafa diferente do IBGE (chave = nome normalizado da Receita). */
const CITY_ALIASES: Record<string, string> = {
  "SAO LUIS DO PARAITINGA": "SAO LUIZ DO PARAITINGA",
  "MOJI MIRIM": "MOGI MIRIM",
  "MOJI DAS CRUZES": "MOGI DAS CRUZES",
  "MOJI GUACU": "MOGI GUACU",
  EMBU: "EMBU DAS ARTES",
  "SAO THOME DAS LETRAS": "SAO TOME DAS LETRAS",
  "BRASOPOLIS": "BRAZOPOLIS",
  "PASSA VINTE": "PASSA VINTE",
  "GRAO MOGOL": "GRAO MOGOL",
  "ITABIRINHA DE MANTENA": "ITABIRINHA",
  "DONA EUSEBIA": "DONA EUZEBIA",
  "SAO JOAO DEL REI": "SAO JOAO DEL REI",
  "BIRITIBA MIRIM": "BIRITIBA MIRIM",
  "FLORINIA": "FLORINEA",
  "SANTA RITA DO IBITIPOCA": "SANTA RITA DE IBITIPOCA",
  "AMPARO DA SERRA": "AMPARO DO SERRA",
};

interface City {
  nome: string;
  ibge: number | null;
  uf: string;
}

async function buildCities(cfg: ImportConfig, municipiosZip: string): Promise<{ resolve: (rfCode: string, uf: string) => City; unmatched: Set<string> }> {
  const byRfCode = await readLookup(municipiosZip);
  const ibge = new Map<string, { id: number; nome: string }>(); // "UF|NOME NORMALIZADO" → município
  for (const uf of cfg.ufs) {
    for (const m of await getMunicipios(uf)) {
      const key = normalizeCityName(m.nome);
      ibge.set(`${uf}|${key}`, m);
      ibge.set(`${uf}|${key.replace(/ /g, "")}`, m);
    }
  }
  const cache = new Map<string, City>();
  const unmatched = new Set<string>();
  const titleCase = (s: string) => s.toLowerCase().replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase());
  const resolve = (rfCode: string, uf: string): City => {
    const ck = `${uf}|${rfCode}`;
    const hit = cache.get(ck);
    if (hit) return hit;
    const rfName = byRfCode.get(rfCode) ?? rfCode;
    const norm = normalizeCityName(rfName);
    const alias = CITY_ALIASES[norm] ?? norm;
    const m = ibge.get(`${uf}|${alias}`) ?? ibge.get(`${uf}|${alias.replace(/ /g, "")}`);
    if (!m) unmatched.add(`${rfName}/${uf}`);
    const city: City = m ? { nome: m.nome, ibge: m.id, uf } : { nome: titleCase(rfName), ibge: null, uf };
    cache.set(ck, city);
    return city;
  };
  return { resolve, unmatched };
}

// ─── Passo 1: Estabelecimentos ─────────────────────────────────────────
type Partial1 = Omit<CompanyRow, "razao_social" | "porte" | "ref_mes">;

const clean = (s: string | undefined) => {
  const v = (s ?? "").trim().replace(/\s+/g, " ");
  return v ? v : null;
};

function toDate(yyyymmdd: string | undefined): string | null {
  const d = (yyyymmdd ?? "").trim();
  if (!/^\d{8}$/.test(d) || d === "00000000") return null;
  const y = Number(d.slice(0, 4));
  if (y < 1800 || y > 2100) return null;
  return `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
}

async function passEstabelecimentos(cfg: ImportConfig, dir: string, cities: Awaited<ReturnType<typeof buildCities>>, outFile: string) {
  const files = readdirSync(dir).filter((f) => /^Estabelecimentos\d\.zip$/.test(f)).sort();
  const out = createWriteStream(outFile);
  const basicos = new Set<string>();
  const ufs = new Set(cfg.ufs);
  const munFilter = new Set(cfg.municipiosIbge);
  let lidas = 0;
  let aceitas = 0;
  const descartes = { semTelefone: 0 };
  const t0 = Date.now();

  for (const f of files) {
    console.log(`   📄 ${f}`);
    for await (const r of readRows(path.join(dir, f), 30)) {
      lidas++;
      if (lidas % 5_000_000 === 0) console.log(`      … ${fmtN(lidas)} linhas lidas, ${fmtN(aceitas)} selecionadas (${elapsed(t0)})`);
      // filtros baratos primeiro
      if (r[5] !== "02") continue; // situação cadastral: 02 = ativa
      if (!ufs.has(r[19])) continue;
      if (!cfg.cnaeSet.has(r[11])) continue;

      const city = cities.resolve(r[20], r[19]);
      if (munFilter.size && (city.ibge === null || !munFilter.has(city.ibge))) continue;

      const p1 = normalizePhone(r[21], r[22]);
      const p2 = normalizePhone(r[23], r[24]);
      const p2dedup = p2 && p2.e164 !== p1?.e164 ? p2 : null;
      const principal = p1?.celular ? p1 : p2dedup?.celular ? p2dedup : (p1 ?? p2dedup);
      if (!principal || (cfg.somenteCelular && !principal.celular)) {
        descartes.semTelefone++;
        continue;
      }

      const email = clean(r[27])?.toLowerCase() ?? null;
      const tipo = clean(r[13]);
      const logr = clean(r[14]);
      const cep = (r[18] ?? "").replace(/\D/g, "");
      const row: Partial1 = {
        cnpj: `${r[0]}${r[1]}${r[2]}`.toUpperCase(),
        nome_fantasia: clean(r[4]),
        cnae_principal: r[11],
        matriz: r[3] === "1",
        data_abertura: toDate(r[10]),
        logradouro: logr ? (tipo && !logr.startsWith(tipo) ? `${tipo} ${logr}` : logr) : null,
        numero: clean(r[15]),
        bairro: clean(r[17])?.toUpperCase() ?? null,
        cep: cep.length === 8 ? cep : null,
        municipio: city.nome,
        municipio_ibge: city.ibge,
        uf: r[19],
        ddd1: p1?.ddd ?? null,
        telefone1: p1?.e164 ?? null,
        ddd2: p2dedup?.ddd ?? null,
        telefone2: p2dedup?.e164 ?? null,
        telefone: principal.e164,
        is_celular: principal.celular,
        email: email && /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(email) ? email : null,
      };
      if (!/^[0-9A-Z]{12}[0-9]{2}$/.test(row.cnpj)) continue;
      basicos.add(r[0]);
      aceitas++;
      if (!out.write(JSON.stringify(row) + "\n")) await once(out, "drain");
    }
  }
  out.end();
  await once(out, "finish");
  console.log(`   ✓ ${fmtN(lidas)} estabelecimentos lidos → ${fmtN(aceitas)} selecionados (${fmtN(descartes.semTelefone)} sem telefone válido ou sem celular) em ${elapsed(t0)}`);
  return { basicos, aceitas };
}

// ─── Passo 2 e 3: Empresas e Simples ───────────────────────────────────
const PORTE: Record<string, CompanyRow["porte"]> = { "01": "ME", "03": "EPP", "05": "DEMAIS" };

async function passEmpresas(dir: string, basicos: Set<string>) {
  const files = readdirSync(dir).filter((f) => /^Empresas\d\.zip$/.test(f)).sort();
  const map = new Map<string, [string | null, CompanyRow["porte"]]>();
  const t0 = Date.now();
  for (const f of files) {
    for await (const r of readRows(path.join(dir, f), 7)) {
      if (basicos.has(r[0])) map.set(r[0], [clean(r[1]), PORTE[r[5]] ?? null]);
    }
  }
  console.log(`   ✓ razão social/porte de ${fmtN(map.size)} empresas (${elapsed(t0)})`);
  return map;
}

async function passSimples(dir: string, basicos: Set<string>) {
  const mei = new Set<string>();
  const t0 = Date.now();
  for await (const r of readRows(path.join(dir, "Simples.zip"), 7)) {
    if (r[4] === "S" && basicos.has(r[0])) mei.add(r[0]);
  }
  console.log(`   ✓ ${fmtN(mei.size)} MEIs identificados (${elapsed(t0)})`);
  return mei;
}

async function* enriched(file: string, empresas: Map<string, [string | null, CompanyRow["porte"]]>, mei: Set<string>, cfg: ImportConfig, month: string) {
  const rl = readline.createInterface({ input: createReadStream(file, "utf8"), crlfDelay: Infinity });
  for await (const line of rl) {
    if (!line) continue;
    const p = JSON.parse(line) as Partial1;
    const basico = p.cnpj.slice(0, 8);
    const isMei = mei.has(basico);
    if (isMei && !cfg.incluirMei) continue;
    const emp = empresas.get(basico);
    const row: CompanyRow = { ...p, razao_social: emp?.[0] ?? null, porte: isMei ? "MEI" : (emp?.[1] ?? null), ref_mes: month };
    yield row;
  }
}

// ─── Principal ─────────────────────────────────────────────────────────
async function main() {
  const t0 = Date.now();
  const iniciadoEm = new Date().toISOString();
  const cfg = loadConfig();
  if (MODE === "atualizar") cfg.mes = "auto";
  const month = await resolveMonth(cfg);
  console.log(`\n🏛  Import da Receita Federal — base ${month} · modo ${MODE}`);
  console.log(`   UFs: ${cfg.ufs.join(", ")} · ${cfg.cnaeSet.size} CNAEs · MEI ${cfg.incluirMei ? "incluído" : "excluído"} · ${cfg.somenteCelular ? "só celular" : "celular e fixo"}${cfg.municipiosIbge.length ? ` · ${cfg.municipiosIbge.length} cidades` : ""}\n`);

  await downloadAll(cfg, month);
  const dir = monthDir(cfg, month);

  // Confere os CNAEs configurados com a tabela oficial
  const cnaes = await readLookup(path.join(dir, "Cnaes.zip"));
  const desconhecidos = [...cfg.cnaeSet].filter((c) => !cnaes.has(c));
  if (desconhecidos.length) console.log(`   ⚠ CNAEs que não existem na tabela da Receita (ignorados): ${desconhecidos.join(", ")}`);

  console.log("\n▸ 1/4 Estabelecimentos");
  const cities = await buildCities(cfg, path.join(dir, "Municipios.zip"));
  const tmp = path.join(dir, "_selecionados.ndjson");
  const { basicos } = await passEstabelecimentos(cfg, dir, cities, tmp);
  const { unmatched } = cities;
  if (unmatched.size) console.log(`   ⚠ ${unmatched.size} cidade(s) sem correspondência no IBGE (ficam fora da busca por cidade): ${[...unmatched].slice(0, 15).join(", ")}`);

  console.log("\n▸ 2/4 Empresas (razão social e porte)");
  const empresas = await passEmpresas(dir, basicos);
  console.log("\n▸ 3/4 Simples Nacional (MEI)");
  const mei = await passSimples(dir, basicos);
  basicos.clear();

  if (MODE === "contar") {
    const porUf = new Map<string, number>();
    const porPorte = new Map<string, number>();
    const porNicho = new Map<string, number>();
    const cnaeToNicho = new Map<string, string>();
    for (const n of NICHOS) for (const c of n.cnaes) if (!cnaeToNicho.has(c)) cnaeToNicho.set(c, n.nome);
    let total = 0;
    let celular = 0;
    let bytes = 0;
    for await (const r of enriched(tmp, empresas, mei, cfg, month)) {
      total++;
      if (r.is_celular) celular++;
      bytes += JSON.stringify(r).length;
      porUf.set(r.uf, (porUf.get(r.uf) ?? 0) + 1);
      porPorte.set(r.porte ?? "Não informado", (porPorte.get(r.porte ?? "Não informado") ?? 0) + 1);
      const nicho = cnaeToNicho.get(r.cnae_principal) ?? r.cnae_principal;
      porNicho.set(nicho, (porNicho.get(nicho) ?? 0) + 1);
    }
    // Estimativa medida no import real (nov/2026): ~0,72 byte por byte de JSON, já com os 4 índices
    const estimMB = (bytes * 0.72) / 1048576;
    console.log(`\n📊 Seriam importadas ${fmtN(total)} empresas (${fmtN(celular)} com celular)`);
    console.log(`   Por UF: ${[...porUf].map(([k, v]) => `${k} ${fmtN(v)}`).join(" · ")}`);
    console.log(`   Por porte: ${[...porPorte].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${fmtN(v)}`).join(" · ")}`);
    console.log(`   Maiores nichos: ${[...porNicho].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => `${k} ${fmtN(v)}`).join(" · ")}`);
    console.log(`   Espaço estimado no banco: ~${Math.round(estimMB)} MB ${estimMB > cfg.limiteAvisoMB ? `⚠ acima do limite de ${cfg.limiteAvisoMB} MB` : "✓"}`);
    console.log(`\n(nada foi gravado — modo contar · ${elapsed(t0)})\n`);
    return;
  }

  console.log("\n▸ 4/4 Gravando no banco");
  const destino = createDestino();
  console.log(`   destino: ${destino.nome}`);
  await destino.upsertNichos(NICHOS.map(({ slug, nome, categoria, termos, cnaes: c }) => ({ slug, nome, categoria, termos, cnaes: c })));
  console.log(`   ✓ ${NICHOS.length} nichos em cnae_aliases`);

  let total = 0;
  let batch: CompanyRow[] = [];
  const inflight = new Set<Promise<void>>();
  const t1 = Date.now();
  let lastLog = Date.now();
  const flush = async (rows: CompanyRow[]) => {
    const p = destino.upsertCompanies(rows).then(() => {
      inflight.delete(p);
    });
    inflight.add(p);
    if (inflight.size >= 4) await Promise.race(inflight);
  };
  for await (const r of enriched(tmp, empresas, mei, cfg, month)) {
    batch.push(r);
    if (batch.length >= cfg.tamanhoLote) {
      await flush(batch);
      total += batch.length;
      batch = [];
      if (Date.now() - lastLog > 10000) {
        lastLog = Date.now();
        const rate = total / ((Date.now() - t1) / 1000);
        console.log(`   … ${fmtN(total)} gravadas (${fmtN(Math.round(rate))}/s)`);
      }
    }
  }
  if (batch.length) {
    await flush(batch);
    total += batch.length;
  }
  await Promise.all(inflight);
  console.log(`   ✓ ${fmtN(total)} empresas gravadas em ${elapsed(t1)}`);

  const removidas = await destino.deleteStale(cfg.ufs, month);
  if (removidas) console.log(`   🧹 ${fmtN(removidas)} empresas removidas (fecharam, perderam telefone ou saíram do filtro)`);

  const nCidades = await destino.refreshCidades();
  console.log(`   ✓ ${nCidades} cidade(s) disponíveis para busca`);

  const st = await destino.storage();
  await destino.logRun({ ref_mes: month, ufs: cfg.ufs, total, removidas, tamanho_mb: st.banco_mb, iniciado_em: iniciadoEm });
  await destino.close();
  rmSync(tmp, { force: true });

  if (MODE === "atualizar") {
    for (const old of readdirSync(path.resolve(cfg.pastaDados))) {
      const full = path.resolve(cfg.pastaDados, old);
      if (/^\d{4}-\d{2}$/.test(old) && old !== month && statSync(full).isDirectory()) {
        rmSync(full, { recursive: true, force: true });
        console.log(`   🗑  ZIPs de ${old} apagados`);
      }
    }
  }

  console.log(`\n✅ Pronto em ${elapsed(t0)}. companies: ${fmtN(st.companies_linhas)} linhas, ${st.companies_mb} MB · banco inteiro: ${st.banco_mb} MB`);
  if (st.banco_mb > cfg.limiteAvisoMB) {
    console.log(`\n⚠️  O banco passou de ${cfg.limiteAvisoMB} MB (o plano grátis do Supabase vai até 500 MB).`);
    console.log(`    Reduza em import.config.json: menos UFs/CNAEs, "incluirMei": false ou "municipiosIbge".\n`);
  }
}

main().catch((err: unknown) => {
  console.error(`\n❌ ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});

