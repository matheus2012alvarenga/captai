import {
  BellRing,
  Globe,
  Kanban,
  MapPin,
  PenLine,
  Repeat,
  ShieldCheck,
  Tags,
  Timer,
} from "lucide-react";
import { SectionHeading } from "./section-heading";

const features = [
  { icon: MapPin, title: "Busca por bairro e nicho", text: "Mais de 100 nichos mapeados para CNAE. Escolha cidade, bairros, porte e tempo de abertura." },
  { icon: Globe, title: "Empresas sem site", text: "Verifico quem ainda não tem site. Perfeito para quem vende presença digital." },
  { icon: PenLine, title: "Mensagens que não parecem spam", text: "Templates curtos com variações automáticas: cada empresa recebe um texto diferente." },
  { icon: Timer, title: "Envio anti-bloqueio", text: "Lotes, intervalos aleatórios, horário comercial e aquecimento de número novo." },
  { icon: Repeat, title: "Follow-up automático", text: "Sem resposta em 2 dias? Eu volto no assunto. Respondeu? Eu paro na hora." },
  { icon: Tags, title: "Respostas classificadas", text: "Interessado, pediu info, sem interesse ou opt-out, separados para você." },
  { icon: Kanban, title: "CRM em kanban", text: "Do primeiro contato ao fechamento, com histórico da conversa e próximas tarefas." },
  { icon: BellRing, title: "Aviso de lead quente", text: "Quando alguém pergunta o preço, você fica sabendo na hora." },
  { icon: ShieldCheck, title: "Opt-out respeitado", text: "Pediu para sair? O número é bloqueado para sempre. Simples assim." },
];

export function FeaturesGrid() {
  return (
    <section id="o-que-eu-faco" className="bg-dot-grid scroll-mt-24">
      <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6 md:py-32">
        <SectionHeading
          eyebrow="O que eu faço"
          title="Um time de prospecção inteiro."
          muted="Dentro do seu WhatsApp."
        />
        <div className="mt-16 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, text }) => (
            <div key={title} className="bg-white p-6 transition-colors duration-200 hover:bg-[#FCFCFC] sm:p-7">
              <Icon className="size-5 text-ink" strokeWidth={1.5} />
              <h3 className="mt-5 text-base tracking-tight">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
