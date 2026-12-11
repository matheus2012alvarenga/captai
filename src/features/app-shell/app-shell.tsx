"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CreditCard, LogOut, Settings } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { siteConfig } from "@/config/site";
import { signOut } from "@/features/auth/actions";
import { openCustomerPortal } from "@/features/billing/actions";
import { Logo } from "@/features/landing/components/logo";
import { ChannelsSidebar } from "@/features/whatsapp/components/channels-sidebar";
import { cn } from "@/lib/utils";
import { NAV_ITEMS, isActive } from "./nav";

export interface ShellUser {
  nome: string;
  email: string;
  initials: string;
  planLabel: string;
  /** "3 dias de teste restantes" / "Assinatura ativa" / … */
  statusLabel: string;
  statusTone: "neutral" | "warning" | "danger";
  /** Acesso cortesia (sem Stripe): esconde "Gerenciar assinatura" */
  cortesia?: boolean;
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Principal" className="space-y-0.5">
      {NAV_ITEMS.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium transition-colors duration-150",
              active ? "bg-surface text-ink" : "text-ink-muted hover:bg-surface/70 hover:text-ink",
            )}
          >
            <item.icon className={cn("size-4 shrink-0", active && "text-brand")} />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function Account({ user }: { user: ShellUser }) {
  return (
    <div className="space-y-2 border-t border-line pt-3">
      <div className="flex items-center gap-2.5 px-1">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-white">{user.initials}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-ink">{user.nome}</span>
          <span className="block truncate text-xs text-ink-muted">{user.planLabel}</span>
        </span>
      </div>
      <p
        className={cn(
          "rounded-md px-2 py-1 text-xs",
          user.statusTone === "danger" ? "bg-danger-soft text-danger" : user.statusTone === "warning" ? "bg-amber-50 text-amber-800" : "bg-surface text-ink-muted",
        )}
      >
        {user.statusLabel}
      </p>
      {!user.cortesia && (
        <form action={openCustomerPortal}>
          <button type="submit" className="flex h-8 w-full items-center gap-2 rounded-lg px-2 text-sm text-ink-muted transition-colors hover:bg-surface hover:text-ink">
            <CreditCard className="size-4" /> Gerenciar assinatura
          </button>
        </form>
      )}
      <div className="flex gap-1">
        <Link href="/app/conta" className="flex h-8 flex-1 items-center gap-2 rounded-lg px-2 text-sm text-ink-muted transition-colors hover:bg-surface hover:text-ink">
          <Settings className="size-4" /> Conta
        </Link>
        <form action={signOut} className="flex-1">
          <button type="submit" className="flex h-8 w-full items-center gap-2 rounded-lg px-2 text-sm text-ink-muted transition-colors hover:bg-surface hover:text-ink">
            <LogOut className="size-4" /> Sair
          </button>
        </form>
      </div>
    </div>
  );
}

export function AppShell({ user, children }: { user: ShellUser; children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="min-h-dvh bg-surface">
      {/* Sidebar fixa (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col gap-6 border-r border-line bg-white p-3 lg:flex">
        <Link href="/app" className="flex items-center gap-2 px-2.5 pt-1.5 text-sm font-semibold text-ink">
          <Logo /> <span className="truncate">{siteConfig.name}</span>
        </Link>
        <NavLinks />
        <ChannelsSidebar />
        <div className="mt-auto">
          <Account user={user} />
        </div>
      </aside>

      {/* Topo (mobile) */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-white/90 px-4 backdrop-blur lg:hidden">
        <Link href="/app" className="flex min-w-0 items-center gap-2 text-sm font-semibold text-ink">
          <Logo /> <span className="max-w-[12rem] truncate">{siteConfig.name}</span>
        </Link>
        <Sheet>
          {/* As iniciais ficam visíveis, mas o nome acessível é o texto do sr-only (sem aria-label, que esconderia o texto visível) */}
          <SheetTrigger className="grid size-9 place-items-center rounded-full bg-ink text-xs font-semibold text-white outline-none focus-visible:ring-3 focus-visible:ring-brand/30">
            <span aria-hidden>{user.initials}</span>
            <span className="sr-only">Conta e canais</span>
          </SheetTrigger>
          <SheetContent side="right" className="w-[300px] gap-6 bg-white p-4">
            <SheetTitle className="sr-only">Conta e canais</SheetTitle>
            <ChannelsSidebar />
            <div className="mt-auto">
              <Account user={user} />
            </div>
          </SheetContent>
        </Sheet>
      </header>

      <main className="pb-24 lg:pb-0 lg:pl-64">{children}</main>

      {/* Bottom nav (mobile) */}
      <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {NAV_ITEMS.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn("flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium", active ? "text-brand" : "text-ink-muted")}
            >
              <item.icon className="size-5" />
              {item.short}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
