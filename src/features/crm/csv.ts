import { normalizePhone } from "@/features/companies/phone";

/** Lê CSV (separador ; ou , detectado sozinho, aspas e quebras de linha dentro de aspas). */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const primeira = src.slice(0, src.indexOf("\n") >>> 0 || src.length);
  const sep = (primeira.match(/;/g)?.length ?? 0) >= (primeira.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let aspas = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (aspas) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else aspas = false;
      } else cell += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}

/** Escreve CSV para o Excel brasileiro (;) e neutraliza fórmulas (=, +, -, @) */
export function toCsv(rows: (string | number | null | undefined)[][]): string {
  const esc = (v: string | number | null | undefined) => {
    let s = v === null || v === undefined ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + rows.map((r) => r.map(esc).join(";")).join("\r\n");
}

const sem = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export interface ColumnMap {
  telefone: number;
  nome: number | null;
  email: number | null;
  tags: number | null;
}

/** Descobre as colunas pelo cabeçalho (ou pelo conteúdo, se não houver cabeçalho). */
export function detectColumns(rows: string[][]): { map: ColumnMap | null; temCabecalho: boolean } {
  const head = (rows[0] ?? []).map(sem);
  const achar = (re: RegExp) => {
    const i = head.findIndex((h) => re.test(h));
    return i >= 0 ? i : null;
  };
  const tel = achar(/(telefone|celular|whatsapp|whats|fone|phone|numero|contato)/);
  if (tel !== null) {
    return {
      temCabecalho: true,
      map: { telefone: tel, nome: achar(/(nome|empresa|razao|fantasia|cliente|name)/), email: achar(/(e-?mail)/), tags: achar(/(tag|etiqueta|grupo|segmento)/) },
    };
  }
  // Sem cabeçalho: a coluna com mais "cara de telefone"
  const amostra = rows.slice(0, 20);
  const n = Math.max(0, ...amostra.map((r) => r.length));
  let melhor = -1,
    pontos = 0;
  for (let c = 0; c < n; c++) {
    const p = amostra.filter((r) => phoneFromCell(r[c] ?? "")).length;
    if (p > pontos) {
      pontos = p;
      melhor = c;
    }
  }
  if (melhor < 0) return { map: null, temCabecalho: false };
  const nome = Array.from({ length: n }, (_, i) => i).find((i) => i !== melhor && amostra.some((r) => /[a-z]{3,}/i.test(r[i] ?? "") && !(r[i] ?? "").includes("@")));
  return { temCabecalho: false, map: { telefone: melhor, nome: nome ?? null, email: null, tags: null } };
}

/** "(31) 98765-4321", "+55 31 98765 4321", "31987654321"… → "5531987654321" (ou null) */
export function phoneFromCell(raw: string): string | null {
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("55") && (d.length === 12 || d.length === 13)) d = d.slice(2);
  if (d.startsWith("0") && (d.length === 11 || d.length === 12)) d = d.slice(1);
  if (d.length !== 10 && d.length !== 11) return null;
  const n = normalizePhone(d.slice(0, 2), d.slice(2));
  return n ? n.e164.slice(1) : null;
}

export interface ImportPreview {
  validos: { telefone: string; nome?: string; email?: string; tags?: string[] }[];
  invalidos: number;
  repetidos: number;
}

export function buildImport(rows: string[][], map: ColumnMap, temCabecalho: boolean): ImportPreview {
  const vistos = new Set<string>();
  const validos: ImportPreview["validos"] = [];
  let invalidos = 0,
    repetidos = 0;
  for (const r of temCabecalho ? rows.slice(1) : rows) {
    const tel = phoneFromCell(r[map.telefone] ?? "");
    if (!tel) {
      invalidos++;
      continue;
    }
    if (vistos.has(tel)) {
      repetidos++;
      continue;
    }
    vistos.add(tel);
    const email = map.email !== null ? (r[map.email] ?? "").trim() : "";
    const tags =
      map.tags !== null
        ? (r[map.tags] ?? "")
            .split(/[,|/]/)
            .map((t) => t.trim().toLowerCase().slice(0, 24))
            .filter(Boolean)
            .slice(0, 10)
        : [];
    validos.push({
      telefone: tel,
      ...(map.nome !== null && r[map.nome]?.trim() ? { nome: r[map.nome]!.trim().slice(0, 120) } : {}),
      ...(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? { email: email.slice(0, 120) } : {}),
      ...(tags.length ? { tags } : {}),
    });
  }
  return { validos, invalidos, repetidos };
}
