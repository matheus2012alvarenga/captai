import { Suspense } from "react";
import type { Metadata } from "next";
import { ContactsView } from "@/features/crm/components/contacts-view";
import { PAGE_SIZE, listContacts, listFilterOptions } from "@/features/crm/queries";
import { contactsFilterSchema } from "@/features/crm/schemas";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Contatos", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const filtro = contactsFilterSchema.parse(Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])));
  const supabase = await createClient();
  const [lista, opcoes] = await Promise.all([listContacts(supabase, filtro), listFilterOptions(supabase)]);
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <Suspense>
        <ContactsView rows={lista.rows} total={lista.total} pageSize={PAGE_SIZE} filtro={filtro} opcoes={opcoes} />
      </Suspense>
    </div>
  );
}
