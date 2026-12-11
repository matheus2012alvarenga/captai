/**
 * Lê os CSVs da Receita direto de dentro do ZIP, por streaming (nada é extraído
 * para o disco e o arquivo nunca é carregado inteiro na memória).
 *
 * Formato da Receita: latin1, separador ";", todos os campos entre aspas, sem cabeçalho.
 * Um parser próprio por linha é bem mais rápido que um parser CSV genérico e tolera
 * as aspas "soltas" que às vezes aparecem dentro dos nomes.
 */
import readline from "node:readline";
import type { Readable } from "node:stream";
import yauzl from "yauzl";

function openFirstEntry(zipPath: string): Promise<Readable> {
  return new Promise((resolve, reject) => {
    yauzl.open(zipPath, { lazyEntries: true, autoClose: true }, (err, zip) => {
      if (err || !zip) return reject(err ?? new Error(`Não abri ${zipPath}`));
      zip.once("entry", (entry: yauzl.Entry) => {
        zip.openReadStream(entry, (e, stream) => (e || !stream ? reject(e ?? new Error("stream vazio")) : resolve(stream)));
      });
      zip.once("error", reject);
      zip.readEntry();
    });
  });
}

/** Divide uma linha "a";"b";"c" em campos. */
function splitLine(line: string): string[] {
  let s = line.endsWith("\r") ? line.slice(0, -1) : line;
  if (s.startsWith('"')) s = s.slice(1);
  if (s.endsWith('"')) s = s.slice(0, -1);
  return s.split('";"');
}

/**
 * Gera as linhas (arrays de campos) de um ZIP da Receita.
 * `expected` = número de colunas; linhas quebradas no meio (quebra de linha dentro
 * de um campo) são juntadas com a próxima.
 */
export async function* readRows(zipPath: string, expected: number): AsyncGenerator<string[]> {
  const stream = await openFirstEntry(zipPath);
  stream.setEncoding("latin1");
  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });
  let pending = "";
  for await (const line of rl) {
    const full = pending ? `${pending} ${line}` : line;
    const fields = splitLine(full);
    if (fields.length < expected && pending.length < 2000) {
      pending = full;
      continue;
    }
    pending = "";
    yield fields;
  }
  if (pending) yield splitLine(pending);
}

/** Lê uma tabela pequena código → descrição (Municipios, Cnaes). */
export async function readLookup(zipPath: string): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  for await (const [code, desc] of readRows(zipPath, 2)) if (code) map.set(code, (desc ?? "").trim());
  return map;
}
