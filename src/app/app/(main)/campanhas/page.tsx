import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/features/app-shell/page-header";
import { CampaignsList } from "@/features/campaigns/components/campaigns-list";
import { listCampaigns } from "@/features/campaigns/queries";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Campanhas", robots: { index: false } };

export default async function Page() {
  const supabase = await createClient();
  const campaigns = await listCampaigns(supabase);
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageHeader title="Campanhas" />
        {campaigns.length > 0 && (
          <Link href="/app" className={cn(buttonVariants(), "h-9 bg-brand text-white hover:bg-brand-hover")}>
            <Plus /> Nova campanha
          </Link>
        )}
      </div>
      <CampaignsList initial={campaigns} />
    </div>
  );
}
