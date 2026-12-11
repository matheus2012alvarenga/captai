import { MessageSquareText, Search, Inbox } from "lucide-react";
import { SectionHeading } from "./section-heading";

const steps = [
  {
    n: "01",
    icon: MessageSquareText,
    title: "Diga o que vende e onde",
    text: "“Vendo sites para clínicas odontológicas em BH, no Savassi.” Uma frase basta: eu entendo o nicho, a cidade e os bairros.",
  },
  {
    n: "02",
    icon: Search,
    title: "Eu encontro e escrevo",
    text: "Busco as empresas na base pública da Receita, filtro só quem tem celular e preparo mensagens personalizadas para cada uma.",
  },
  {
    n: "03",
    icon: Inbox,
    title: "Você só responde os interessados",
    text: "Envio em lotes pelo seu WhatsApp, faço follow-up sozinho e separo no CRM quem perguntou preço ou pediu para conversar.",
  },
];

export function HowItWorks() {
  return (
    <section id="como-funciona" className="scroll-mt-24 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6 md:py-32">
        <SectionHeading
          eyebrow="Como funciona"
          title="Três passos."
          muted="O trabalho chato fica comigo."
        />
        <ol className="mt-16 grid gap-4 md:grid-cols-3">
          {steps.map(({ n, icon: Icon, title, text }) => (
            <li key={n} className="card-soft group relative p-6 transition-shadow duration-200 hover:shadow-float">
              <div className="flex items-center justify-between">
                <span className="grid size-10 place-items-center rounded-lg border border-line bg-surface">
                  <Icon className="size-5 text-ink" strokeWidth={1.6} />
                </span>
                <span className="font-mono text-xs text-ink-muted">{n}</span>
              </div>
              <h3 className="mt-6 text-lg">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
