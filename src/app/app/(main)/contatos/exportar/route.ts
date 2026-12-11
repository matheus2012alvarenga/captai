import { NextResponse, type NextRequest } from "next/server";
import { toCsv } from "@/features/crm/csv";
import { iterateContacts } from "@/features/crm/queries";
import { contactsFilterSchema } from "@/features/crm/schemas";
import { ETAPA_INFO } from "@/features/crm/types";
import { formatNumero } from "@/features/whatsapp/types";
import { createClient } from "@/lib/supabase/server";

/** Exporta os contatos (com os filtros da tela) em CSV para o Excel. RLS: só os do usuário. */
export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Entre na sua conta de novo." }, { status: 401 });

  const f = contactsFilterSchema.parse(Object.fromEntries(req.nextUrl.searchParams));
  const data = (iso: string | null) => (iso ? new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "");
  const rows: (string | number | null)[][] = [
    ["Nome", "Telefone", "E-mail", "CNPJ", "Bairro", "Cidade", "Etapa", "Pontuação", "Tags", "Valor estimado", "Próxima tarefa", "Data da tarefa", "Campanha", "Origem", "Abordado em", "Respondeu em", "Notas"],
  ];
  for await (const bloco of iterateContacts(supabase, f)) {
    for (const l of bloco) {
      rows.push([
        l.nome_empresa,
        formatNumero(l.telefone), // texto legível no Excel (sem notação científica) e reimportável
        l.email,
        l.company_cnpj,
        l.bairro,
        l.cidade,
        ETAPA_INFO[l.etapa_crm].label,
        l.score,
        l.tags.join(", "),
        l.valor_estimado !== null ? l.valor_estimado.toLocaleString("pt-BR", { minimumFractionDigits: 2 }) : "",
        l.proxima_tarefa,
        data(l.proxima_tarefa_em),
        l.campanha,
        l.origem === "importado" ? "Importado" : "Campanha",
        data(l.abordado_em),
        data(l.respondeu_em),
        l.notas,
      ]);
    }
  }
  const hoje = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  return new NextResponse(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="contatos-${hoje}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
