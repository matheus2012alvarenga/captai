import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Inbox } from "@/features/inbox/components/inbox";
import { listConversations, listQuickReplies } from "@/features/inbox/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Conversas", robots: { index: false } };

export default async function Page() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");
  const [conversas, respostas] = await Promise.all([listConversations(supabase), listQuickReplies(supabase)]);
  return (
    <Suspense>
      <Inbox userId={user.id} initial={conversas} quickReplies={respostas} />
    </Suspense>
  );
}
