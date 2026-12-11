import { Building2, MapPin, Filter } from "lucide-react";
import { BrazilMap } from "./brazil-map";

const stats = [
  { icon: Building2, label: "Base pública da Receita Federal", sub: "atualizada todo mês" },
  { icon: MapPin, label: "Estado, cidade e bairro", sub: "você escolhe a região" },
  { icon: Filter, label: "Porte, tempo de abertura e nicho", sub: "só quem faz sentido pra você" },
];

export function MapSection() {
  return (
    <section className="dark bg-dark-lines overflow-hidden text-foreground">
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 py-24 sm:px-6 md:py-32 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <p className="mb-4 text-xs font-medium tracking-[0.14em] text-brand uppercase">Cobertura nacional</p>
          <h2 className="headline text-3xl text-balance sm:text-[2.75rem]">
            Tenho acesso às empresas do Brasil inteiro.{" "}
            <span className="headline-muted">É só me dizer quais você quer.</span>
          </h2>
          <ul className="mt-10 space-y-5">
            {stats.map(({ icon: Icon, label, sub }) => (
              <li key={label} className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.04]">
                  <Icon className="size-4 text-white/80" strokeWidth={1.6} />
                </span>
                <div>
                  <p className="text-sm font-medium">{label}</p>
                  <p className="text-sm text-white/60">{sub}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <BrazilMap />
      </div>
    </section>
  );
}
