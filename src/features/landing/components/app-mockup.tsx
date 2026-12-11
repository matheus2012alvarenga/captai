import {
  CheckCheck,
  Kanban,
  MessageCircle,
  MessagesSquare,
  Megaphone,
  MousePointer2,
  Send,
  Sparkles,
  Users,
} from "lucide-react";
import { siteConfig, talkToAssistantLabel } from "@/config/site";
import { cn } from "@/lib/utils";

const companies = [
  { name: "OdontoSavassi", bairro: "Savassi", color: "bg-brand-soft text-brand" },
  { name: "Sorriso Pleno", bairro: "Funcionários", color: "bg-success-soft text-success" },
  { name: "Clínica Dente Feliz", bairro: "Savassi", color: "bg-amber-50 text-amber-700" },
  { name: "Odonto Lourdes", bairro: "Lourdes", color: "bg-violet-50 text-violet-700" },
];

const messages = [
  "Bom dia! Vi a OdontoSavassi aqui no Savassi e notei que vocês ainda não têm site. Posso te mostrar uma ideia rápida?",
  "Oi, tudo bem? Trabalho com sites para clínicas em BH. Faz sentido conversarmos 5 min essa semana?",
  "Opa! Montei um exemplo de site pra clínicas do Savassi. Quer que eu te mande?",
];

const nav = [
  { icon: Sparkles, label: talkToAssistantLabel, active: true },
  { icon: Megaphone, label: "Campanhas" },
  { icon: MessagesSquare, label: "Conversas" },
  { icon: Users, label: "Contatos" },
  { icon: Kanban, label: "CRM" },
];

function initials(name: string) {
  const words = name.split(" ").filter(Boolean);
  const letters = words.length > 1 ? words[0][0] + words[1][0] : name.slice(0, 2);
  return letters.toUpperCase();
}

/**
 * Mockup do app em janela, com elementos flutuantes.
 * Componente de servidor: as animações são CSS (globals.css) e param com prefers-reduced-motion.
 */
export function AppMockup() {

  return (
    <section
      aria-label="Prévia do aplicativo"
      className="relative bg-[linear-gradient(to_bottom,var(--ink)_0,var(--ink)_32%,var(--surface)_32%)] px-4 pb-32 sm:px-6"
    >
      <div className="relative mx-auto -mt-44 max-w-5xl sm:-mt-56">
        {/* Glow atrás da janela */}
        <div aria-hidden className="absolute inset-x-10 -top-6 h-40 rounded-full bg-brand/30 blur-3xl" />

        <div
          className="relative animate-rise overflow-hidden motion-reduce:animate-none rounded-2xl border border-line bg-white shadow-[0_30px_80px_-20px_rgb(14_15_18/0.35)]"
        >
          {/* Barra da janela */}
          <div className="flex items-center gap-2 border-b border-line bg-[#FAFAFA] px-4 py-3">
            <span className="size-2.5 rounded-full bg-[#FF5F57]" />
            <span className="size-2.5 rounded-full bg-[#FEBC2E]" />
            <span className="size-2.5 rounded-full bg-[#28C840]" />
            <span className="mx-auto hidden rounded-md bg-white px-3 py-0.5 font-mono text-[11px] text-ink-muted ring-1 ring-line sm:block">
              app/assistente
            </span>
          </div>

          <div className="grid min-h-[460px] md:grid-cols-[210px_1fr]">
            {/* Sidebar */}
            <aside className="hidden flex-col gap-1 border-r border-line bg-[#FAFAFA] p-3 text-[13px] md:flex">
              {nav.map(({ icon: Icon, label, active }) => (
                <span
                  key={label}
                  className={cn(
                    "flex items-center gap-2 rounded-md px-2.5 py-1.5 text-ink-muted",
                    active && "bg-white font-medium text-ink shadow-card ring-1 ring-line",
                  )}
                >
                  <Icon className="size-4" /> <span className="truncate">{label}</span>
                </span>
              ))}
              <p className="mt-5 px-2.5 text-[11px] font-medium tracking-wide text-ink-muted uppercase">Seus canais</p>
              <span className="flex items-center gap-2 px-2.5 py-1.5 text-ink">
                <MessageCircle className="size-4 text-success" /> WhatsApp
                <span className="ml-auto size-1.5 rounded-full bg-success" />
              </span>
              <div className="mt-auto rounded-lg border border-line bg-white p-2.5 text-[11px] text-ink-muted">
                <p className="font-medium text-ink">Plano Pro</p>5 dias de teste restantes
              </div>
            </aside>

            {/* Conteúdo: tela do assistente */}
            <div className="flex flex-col gap-4 p-4 sm:p-6">
              <div className="ml-auto max-w-md rounded-2xl rounded-br-md bg-ink px-4 py-2.5 text-sm text-white">
                Vendo sites para clínicas odontológicas em BH, no Savassi e Funcionários
              </div>

              <div className="flex gap-3">
                <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-brand text-white">
                  <Sparkles className="size-3.5" />
                </span>
                <div className="min-w-0 flex-1 space-y-3">
                  <p className="text-sm text-ink">
                    Encontrei <strong>184 clínicas</strong> em Belo Horizonte e preparei 3 mensagens.
                  </p>

                  <div className="grid gap-3 lg:grid-cols-[1fr_1.15fr]">
                    <div className="rounded-xl border border-line">
                      {companies.map((c) => (
                        <div key={c.name} className="flex items-center gap-2.5 border-b border-line px-3 py-2 last:border-0">
                          <span className={cn("grid size-7 place-items-center rounded-full text-[10px] font-semibold", c.color)}>
                            {initials(c.name)}
                          </span>
                          <div className="min-w-0 text-[13px] leading-tight">
                            <p className="truncate font-medium text-ink">{c.name}</p>
                            <p className="text-[11px] text-ink-muted">{c.bairro}</p>
                          </div>
                        </div>
                      ))}
                      <p className="px-3 py-2 text-[11px] text-ink-muted">+ 180 empresas</p>
                    </div>

                    <div className="space-y-2">
                      {messages.map((m, i) => (
                        <div key={i} className="rounded-xl border border-line bg-[#FAFAFA] px-3 py-2 text-[12px] leading-snug text-ink">
                          <span className="mb-0.5 block text-[10px] font-medium text-ink-muted">Variação {i + 1}</span>
                          <span className="line-clamp-2">{m}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <span className="relative inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-4 text-sm font-medium text-white">
                      <Send className="size-3.5" /> Iniciar campanha
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-auto rounded-lg border border-line px-3 py-2.5 text-sm text-ink-muted">
                Peça qualquer coisa…
              </div>
            </div>
          </div>

          {/* Cursor animado indo até "Iniciar campanha" */}
          <div
            aria-hidden
            className="pointer-events-none absolute top-0 left-0 hidden w-full animate-cursor will-change-transform motion-reduce:hidden sm:block"
          >
            <MousePointer2 className="size-5 fill-ink text-white drop-shadow" />
          </div>
        </div>

        {/* Card de conversa do WhatsApp */}
        <div className="absolute -right-2 -bottom-28 z-10 hidden w-64 sm:block lg:-right-20">
          <div className="animate-float overflow-hidden motion-reduce:animate-none rounded-xl border border-line bg-[#EFEAE2] shadow-float">
            <div className="flex items-center gap-2 bg-[#075E54] px-3 py-2 text-white">
              <span className="grid size-7 place-items-center rounded-full bg-white/20 text-[10px] font-semibold">OS</span>
              <div className="leading-tight">
                <p className="text-[13px] font-medium">OdontoSavassi</p>
                <p className="text-[10px] text-white/70">online</p>
              </div>
            </div>
            <div className="p-3">
              <div className="ml-auto max-w-[90%] rounded-lg rounded-tr-sm bg-[#D9FDD3] px-2.5 py-1.5 text-[12px] text-ink shadow-sm">
                Bom dia! Vi a OdontoSavassi aqui no Savassi e notei que vocês ainda não têm site. Posso te mostrar uma ideia?
                <span className="mt-0.5 flex items-center justify-end gap-1 text-[10px] text-ink-muted">
                  09:02 <CheckCheck className="size-3.5 text-[#53BDEB]" />
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Toast escuro de campanha */}
        <div className="absolute -bottom-24 left-4 z-10 w-[min(20rem,calc(100%-2rem))] sm:-bottom-8 sm:left-auto sm:right-24 lg:-left-10 lg:right-auto"
        >
          <div
            className="dark animate-float rounded-xl [animation-delay:1.2s] motion-reduce:animate-none border border-white/10 bg-ink p-4 text-[13px] text-white shadow-float"
          >
            <p className="flex items-center gap-2 font-medium">
              <span className="size-1.5 animate-blink rounded-full bg-brand" />
              Campanha · Clínicas BH
            </p>
            <p className="mt-2 text-white/65">
              <span className="text-emerald-400" aria-hidden>✓</span> Lote 1 enviado · 40 de 40
            </p>
            <p className="mt-1 text-white/65">
              <span className="text-emerald-400" aria-hidden>✓</span> Follow-up agendado · quarta
            </p>
          </div>
        </div>
      </div>
      <p className="sr-only">
        Exemplo da tela do {siteConfig.assistantName}: o usuário pede clínicas odontológicas em Belo Horizonte e recebe
        184 empresas e 3 mensagens prontas.
      </p>
    </section>
  );
}
