"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileUp, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { importContacts } from "../actions";
import { buildImport, detectColumns, parseCsv, type ColumnMap, type ImportPreview } from "../csv";

const fmtN = (n: number) => n.toLocaleString("pt-BR");

export function ImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const file = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<string[][] | null>(null);
  const [map, setMap] = useState<ColumnMap | null>(null);
  const [cab, setCab] = useState(true);
  const [nomeArq, setNomeArq] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const reset = () => {
    setRows(null);
    setMap(null);
    setErro(null);
    setNomeArq("");
  };

  const ler = async (f: File) => {
    reset();
    if (f.size > 5 * 1024 * 1024) return setErro("Arquivo muito grande (máximo 5 MB).");
    if (!/\.(csv|txt)$/i.test(f.name)) return setErro("Envie um arquivo .csv (no Excel: Salvar como → CSV).");
    let texto = await f.text();
    // Excel antigo salva em Windows-1252: se vierem caracteres quebrados, relê
    if (texto.includes("�")) texto = new TextDecoder("windows-1252").decode(await f.arrayBuffer());
    const r = parseCsv(texto);
    if (r.length === 0) return setErro("O arquivo está vazio.");
    const d = detectColumns(r);
    if (!d.map) return setErro("Não encontramos uma coluna de telefone. Inclua um cabeçalho “Telefone”.");
    setNomeArq(f.name);
    setRows(r);
    setMap(d.map);
    setCab(d.temCabecalho);
  };

  const preview: ImportPreview | null = rows && map ? buildImport(rows, map, cab) : null;
  const colunas = rows ? Math.max(...rows.slice(0, 20).map((r) => r.length)) : 0;
  const titulo = (i: number) => (cab ? rows?.[0]?.[i]?.trim() || `Coluna ${i + 1}` : `Coluna ${i + 1}`);

  const importar = () =>
    start(async () => {
      if (!preview) return;
      if (preview.validos.length > 5000) return void toast.error("Importe até 5.000 contatos por vez. Divida o arquivo.");
      const r = await importContacts(preview.validos);
      if (!r.ok) return void toast.error(r.error);
      const { inseridos, repetidos, bloqueados } = r.data;
      toast.success(`${fmtN(inseridos)} contatos importados`, {
        description: [repetidos ? `${fmtN(repetidos)} já existiam` : "", bloqueados ? `${fmtN(bloqueados)} pediram para não receber mensagens` : ""].filter(Boolean).join(" · ") || undefined,
      });
      reset();
      onOpenChange(false);
      router.push("/app/contatos?campanha=importados");
      router.refresh();
    });

  const Sel = ({ label, k, opcional }: { label: string; k: keyof ColumnMap; opcional?: boolean }) => (
    <label className="block space-y-1">
      <span className="text-xs text-ink-muted">{label}</span>
      <select
        value={map?.[k] ?? ""}
        onChange={(e) => setMap((m) => (m ? { ...m, [k]: e.target.value === "" ? null : Number(e.target.value) } : m))}
        className="h-9 w-full rounded-lg border border-line bg-white px-2 text-sm text-ink outline-none focus-visible:border-brand"
      >
        {opcional && <option value="">— nenhuma —</option>}
        {Array.from({ length: colunas }, (_, i) => (
          <option key={i} value={i}>
            {titulo(i)}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto bg-white sm:max-w-lg">
        <DialogTitle className="text-lg font-semibold text-ink">Importar contatos</DialogTitle>
        <DialogDescription className="text-sm text-ink-muted">
          Arquivo CSV com pelo menos uma coluna de telefone. Também aceitamos nome, e-mail e tags (separadas por vírgula).
        </DialogDescription>

        <button
          type="button"
          onClick={() => file.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files[0];
            if (f) void ler(f);
          }}
          className={cn(
            "flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed p-6 text-center text-sm transition-colors",
            nomeArq ? "border-brand/40 bg-brand-soft/30" : "border-line hover:border-[#C9C9CE]",
          )}
        >
          <FileUp className="size-5 text-ink-muted" />
          {nomeArq ? <span className="font-medium text-ink">{nomeArq}</span> : <span className="text-ink-muted">Clique ou arraste o arquivo .csv aqui</span>}
        </button>
        <input
          ref={file}
          type="file"
          accept=".csv,text/csv,.txt"
          className="sr-only"
          aria-label="Arquivo CSV"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void ler(f);
            e.target.value = "";
          }}
        />
        {erro && <p className="text-sm text-danger">{erro}</p>}

        {preview && map && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <Sel label="Telefone" k="telefone" />
              <Sel label="Nome" k="nome" opcional />
              <Sel label="E-mail" k="email" opcional />
              <Sel label="Tags" k="tags" opcional />
            </div>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" checked={cab} onChange={(e) => setCab(e.target.checked)} className="size-4 accent-[var(--color-brand)]" />A primeira linha é o cabeçalho
            </label>
            <p className="rounded-lg bg-surface/70 p-3 text-sm text-ink">
              <strong className="tabular-nums">{fmtN(preview.validos.length)}</strong> contatos válidos
              {preview.invalidos > 0 && <span className="text-ink-muted"> · {fmtN(preview.invalidos)} telefones inválidos ignorados</span>}
              {preview.repetidos > 0 && <span className="text-ink-muted"> · {fmtN(preview.repetidos)} repetidos</span>}
            </p>
            {preview.validos.length > 0 && (
              <ul className="divide-y divide-line rounded-lg border border-line text-sm">
                {preview.validos.slice(0, 4).map((v) => (
                  <li key={v.telefone} className="flex justify-between gap-3 px-3 py-2">
                    <span className="truncate text-ink">{v.nome ?? "—"}</span>
                    <span className="shrink-0 text-ink-muted tabular-nums">+{v.telefone}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <p className="text-xs text-ink-muted">
          Importe só contatos que você tem permissão de abordar (LGPD). Telefones que pediram para não receber mensagens continuam bloqueados.
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={importar} disabled={pending || !preview?.validos.length} className="bg-brand text-white hover:bg-brand-hover">
            {pending ? <Loader2 className="animate-spin" /> : <FileUp />} Importar {preview?.validos.length ? fmtN(preview.validos.length) : ""}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
