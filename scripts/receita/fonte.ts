/**
 * Fonte dos dados: compartilhamento público (Nextcloud/WebDAV) da Receita Federal.
 * Lista os meses publicados e baixa os ZIPs com retomada (HTTP Range) — se cair,
 * é só rodar de novo que continua de onde parou.
 */
import { createWriteStream, existsSync, mkdirSync, statSync } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as WebReadableStream } from "node:stream/web";
import type { ImportConfig } from "./config";

export interface RemoteFile {
  name: string;
  size: number;
}

function authHeader(cfg: ImportConfig) {
  return "Basic " + Buffer.from(`${cfg.fonte.shareToken}:`).toString("base64");
}

async function propfind(cfg: ImportConfig, subpath: string): Promise<{ name: string; size: number | null }[]> {
  const url = `${cfg.fonte.webdavUrl}/${cfg.fonte.pasta}/${subpath}`;
  const res = await fetch(url, { method: "PROPFIND", headers: { Depth: "1", Authorization: authHeader(cfg) } });
  if (!res.ok) {
    throw new Error(`Não consegui listar ${url} (HTTP ${res.status}). A Receita pode ter mudado o endereço — veja import.config.json > fonte.`);
  }
  const xml = await res.text();
  return xml
    .split(/<d:response>/)
    .slice(1)
    .map((block) => {
      const href = block.match(/<d:href>([^<]*)<\/d:href>/)?.[1] ?? "";
      const size = block.match(/<d:getcontentlength>(\d+)</)?.[1];
      const name = decodeURIComponent(href.replace(/\/$/, "").split("/").pop() ?? "");
      return { name, size: size ? Number(size) : null };
    });
}

/** Mês mais recente publicado (AAAA-MM) ou o fixado na config. */
export async function resolveMonth(cfg: ImportConfig): Promise<string> {
  if (cfg.mes !== "auto") return cfg.mes;
  const items = await propfind(cfg, "");
  const months = items.map((i) => i.name).filter((n) => /^\d{4}-\d{2}$/.test(n)).sort();
  if (!months.length) throw new Error("Nenhum mês encontrado no servidor da Receita.");
  return months[months.length - 1];
}

export async function listMonthFiles(cfg: ImportConfig, month: string): Promise<RemoteFile[]> {
  const items = await propfind(cfg, `${month}/`);
  return items.filter((i): i is RemoteFile => i.size !== null && i.name.endsWith(".zip"));
}

export function monthDir(cfg: ImportConfig, month: string) {
  const dir = path.resolve(cfg.pastaDados, month);
  mkdirSync(dir, { recursive: true });
  return dir;
}

export const fmtMB = (b: number) => `${(b / 1048576).toFixed(0)} MB`;

/** Baixa um arquivo com retomada. Pula se já estiver completo. */
export async function downloadFile(cfg: ImportConfig, month: string, file: RemoteFile, attempt = 1): Promise<string> {
  const dest = path.join(monthDir(cfg, month), file.name);
  const have = existsSync(dest) ? statSync(dest).size : 0;
  if (have === file.size) return dest;

  const url = `${cfg.fonte.baseUrl}/${cfg.fonte.shareToken}/${cfg.fonte.pasta}/${month}/${encodeURIComponent(file.name)}`;
  const start = have < file.size ? have : 0;
  try {
    const res = await fetch(url, { headers: start ? { Range: `bytes=${start}-` } : {} });
    if (!(res.status === 200 || res.status === 206) || !res.body) throw new Error(`HTTP ${res.status}`);
    const append = res.status === 206 && start > 0;
    let done = append ? start : 0;
    let lastLog = Date.now();
    const t0 = Date.now();
    const body = Readable.fromWeb(res.body as unknown as WebReadableStream);
    body.on("data", (chunk: Buffer) => {
      done += chunk.length;
      if (Date.now() - lastLog > 15000) {
        lastLog = Date.now();
        const speed = (done - (append ? start : 0)) / ((Date.now() - t0) / 1000);
        console.log(`   ⬇ ${file.name}: ${fmtMB(done)} de ${fmtMB(file.size)} (${(speed / 1048576).toFixed(1)} MB/s)`);
      }
    });
    await pipeline(body, createWriteStream(dest, { flags: append ? "a" : "w" }));
    if (statSync(dest).size !== file.size) throw new Error("tamanho final diferente do esperado");
    console.log(`   ✓ ${file.name} (${fmtMB(file.size)})`);
    return dest;
  } catch (err) {
    if (attempt >= 8) throw new Error(`Falha ao baixar ${file.name}: ${(err as Error).message}`);
    const wait = 3000 * attempt;
    console.log(`   ⚠ ${file.name}: ${(err as Error).message} — tentando de novo em ${wait / 1000}s`);
    await new Promise((r) => setTimeout(r, wait));
    return downloadFile(cfg, month, file, attempt + 1);
  }
}

/** Arquivos que o import usa (Sócios, Países etc. não são necessários). */
export const NEEDED = /^(Estabelecimentos\d|Empresas\d|Simples|Municipios|Cnaes)\.zip$/;

export async function downloadAll(cfg: ImportConfig, month: string, concurrency = 4) {
  const files = (await listMonthFiles(cfg, month)).filter((f) => NEEDED.test(f.name));
  const total = files.reduce((s, f) => s + f.size, 0);
  console.log(`▸ Download dos dados de ${month}: ${files.length} arquivos, ${fmtMB(total)} no total (pula o que já foi baixado)`);
  const queue = [...files].sort((a, b) => a.size - b.size);
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      for (let f = queue.shift(); f; f = queue.shift()) await downloadFile(cfg, month, f);
    }),
  );
  return files;
}
