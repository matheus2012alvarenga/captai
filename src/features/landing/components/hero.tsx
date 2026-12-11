import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";
import { DotField } from "./dot-field";

export function Hero() {
  return (
    <section className="dark bg-dark-lines relative overflow-hidden text-foreground">
      <div className="relative z-10 mx-auto max-w-4xl px-4 pt-36 text-center sm:px-6 sm:pt-44">
        <p className="mx-auto mb-7 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs text-white/70">
          <span className="size-1.5 animate-blink rounded-full bg-brand" />
          Prospecção automática pelo seu WhatsApp
        </p>

        <h1 className="headline text-[2.6rem] text-balance sm:text-6xl md:text-7xl">
          Seus próximos clientes já existem.
          <br className="hidden sm:block" />{" "}
          <span className="headline-muted">Em 5 minutos eu começo a captar.</span>
        </h1>

        <p className="mx-auto mt-7 max-w-xl text-base text-pretty text-white/60 sm:text-lg">
          Diga o que você vende e onde quer clientes. Eu encontro as empresas, escrevo as mensagens,
          envio pelo seu WhatsApp e separo quem respondeu interessado.
        </p>

        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="#planos"
            className={cn(buttonVariants(), "h-11 bg-brand px-5 text-white hover:bg-brand-hover")}
          >
            Começar {siteConfig.trialDays} dias grátis <ArrowRight />
          </Link>
          <Link
            href="#como-funciona"
            className={cn(
              buttonVariants({ variant: "ghost" }),
              "h-11 px-5 text-white/80 hover:bg-white/10 hover:text-white",
            )}
          >
            Ver como funciona
          </Link>
        </div>
        <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-white/60">
          <ShieldCheck className="size-3.5" /> Cancele quando quiser durante o teste, sem cobrança.
        </p>
      </div>

      {/* Campo de pontos em perspectiva */}
      <div className="relative -mt-4 h-[300px] sm:h-[380px]">
        <DotField className="absolute inset-0 size-full [mask-image:linear-gradient(to_bottom,transparent,black_30%,black_70%,transparent)]" />
      </div>
    </section>
  );
}
