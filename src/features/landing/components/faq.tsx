import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { siteConfig } from "@/config/site";
import { SectionHeading } from "./section-heading";

export const faqs = [
  {
    q: "Preciso de cartão para testar?",
    a: `Sim. O cartão é pedido no cadastro para ativar os ${siteConfig.trialDays} dias grátis, mas nada é cobrado durante o teste. Se cancelar antes do fim, você não paga nada.`,
  },
  {
    q: "Meu número pode ser bloqueado?",
    a: "Todo envio em massa tem algum risco, e eu trabalho para reduzi-lo ao máximo: envio em lotes pequenos, com intervalos aleatórios, só em horário comercial, simulo a digitação e começo devagar com números novos (aquecimento). Se muitas mensagens falharem, eu pauso a campanha sozinho. Recomendamos usar um número dedicado à prospecção.",
  },
  {
    q: "De onde vêm os dados das empresas?",
    a: "Dos Dados Abertos do CNPJ da Receita Federal, uma base pública e oficial, atualizada todo mês. Uso apenas informações de empresas (nome, endereço, atividade e telefone comercial cadastrado).",
  },
  {
    q: "Posso cancelar quando quiser?",
    a: "Pode. Você gerencia a assinatura direto no app, sem falar com ninguém. O acesso continua até o fim do período já pago.",
  },
  {
    q: "E a LGPD?",
    a: "A prospecção é feita entre empresas (B2B), usando dados públicos de pessoas jurídicas com base no legítimo interesse. Toda mensagem respeita o pedido de saída: quem responder “sair” ou “parar” é bloqueado para sempre, em todas as contas. Você continua responsável pelo conteúdo que envia.",
  },
  {
    q: "Funciona com o WhatsApp que eu já uso?",
    a: "Funciona. Você conecta lendo um QR Code, igual ao WhatsApp Web. Para mais segurança e organização, sugerimos um número exclusivo para prospecção.",
  },
];

export function Faq() {
  return (
    <section id="duvidas" className="scroll-mt-24 bg-white">
      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-24 sm:px-6 md:py-32 lg:grid-cols-[1fr_1.4fr]">
        <SectionHeading align="left" eyebrow="Dúvidas" title="Perguntas frequentes." muted="Sem letra miúda." />
        <Accordion className="border-t border-line">
          {faqs.map((f) => (
            <AccordionItem key={f.q} value={f.q} className="border-b border-line">
              <AccordionTrigger className="py-5 text-base hover:no-underline">{f.q}</AccordionTrigger>
              <AccordionContent className="pb-5 text-[15px] leading-relaxed text-muted-foreground">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
