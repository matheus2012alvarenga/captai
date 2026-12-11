import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";

const links = [
  { href: "#como-funciona", label: "Como funciona" },
  { href: "#o-que-eu-faco", label: "O que eu faço" },
  { href: "#planos", label: "Planos" },
  { href: "#duvidas", label: "Dúvidas" },
];

/** Navbar flutuante em pílula, escura, centralizada, com blur. */
export function Navbar() {
  return (
    <header className="dark fixed inset-x-0 top-3 z-50 px-4 sm:top-4">
      <nav
        aria-label="Navegação principal"
        className="glass-pill mx-auto flex max-w-[52rem] items-center justify-between gap-3 py-1.5 pr-1.5 pl-3 text-foreground sm:pl-4 shadow-float"
      >
        <Link href="/" className="flex items-center gap-2 rounded-md text-sm font-semibold tracking-tight">
          <Logo />
          <span className="max-w-[6.5rem] truncate sm:max-w-none">{siteConfig.name}</span>
        </Link>

        <ul className="hidden items-center gap-6 text-sm whitespace-nowrap text-white/60 lg:flex">
          {links.map((l) => (
            <li key={l.href}>
              <a href={l.href} className="rounded-sm transition-colors duration-150 hover:text-white">
                {l.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="flex shrink-0 items-center gap-1">
          <Link
            href="/entrar"
            className={cn(buttonVariants({ variant: "ghost" }), "h-9 px-2.5 text-white/80 hover:bg-white/10 hover:text-white sm:px-3")}
          >
            Entrar
          </Link>
          <Link
            href="#planos"
            className={cn(buttonVariants(), "h-9 rounded-full bg-white px-3.5 text-ink hover:bg-white/90 sm:px-4")}
          >
            Começar grátis
          </Link>
        </div>
      </nav>
    </header>
  );
}
