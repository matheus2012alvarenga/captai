import type { Metadata } from "next";
import Link from "next/link";
import { PLANS, formatBRL } from "@/config/plans";
import { operadorLegal, siteConfig } from "@/config/site";
import { LegalPage, type Secao } from "@/features/legal/legal-page";

export const metadata: Metadata = {
  title: "Termos de Uso",
  description: `Regras de uso do ${siteConfig.name}: assinatura, teste grátis, uso do WhatsApp, prospecção responsável e cancelamento.`,
  alternates: { canonical: "/termos" },
};

const L = siteConfig.legal;

const secoes: Secao[] = [
  { id: "aceite", titulo: "Aceite e quem somos" },
  { id: "servico", titulo: "O que o serviço faz" },
  { id: "conta", titulo: "Conta e acesso" },
  { id: "assinatura", titulo: "Plano, teste grátis e pagamento" },
  { id: "cancelamento", titulo: "Cancelamento e reembolso" },
  { id: "whatsapp", titulo: "Conexão com o WhatsApp" },
  { id: "uso-responsavel", titulo: "Prospecção responsável" },
  { id: "proibido", titulo: "Usos proibidos" },
  { id: "dados-empresas", titulo: "Dados das empresas" },
  { id: "responsabilidade", titulo: "Limites de responsabilidade" },
  { id: "suspensao", titulo: "Suspensão e encerramento" },
  { id: "mudancas", titulo: "Mudanças nos termos" },
  { id: "foro", titulo: "Lei aplicável e foro" },
  { id: "contato", titulo: "Contato" },
];

export default function TermosPage() {
  const pro = PLANS.pro;
  return (
    <LegalPage
      title="Termos de Uso"
      secoes={secoes}
      resumo={`Em resumo: o ${siteConfig.name} ajuda você a encontrar empresas e conversar com elas pelo seu próprio WhatsApp. Você tem ${siteConfig.trialDays} dias grátis, pode cancelar quando quiser direto no app e é responsável pelo que envia. Spam, golpes e desrespeito a quem pede para sair não são permitidos.`}
    >
      <h2 id="aceite">1. Aceite e quem somos</h2>
      <p>
        Estes Termos regem o uso do {siteConfig.name} (o “Serviço”), oferecido {operadorLegal()} (“nós”), com contato pelo
        e-mail <a href={`mailto:${L.email}`}>{L.email}</a>. Ao criar uma conta você declara ter lido e concordado com estes Termos e
        com a <Link href="/privacidade">Política de Privacidade</Link>. Se usar o Serviço em nome de uma empresa, você confirma
        que tem poderes para aceitá-los por ela.
      </p>

      <h2 id="servico">2. O que o serviço faz</h2>
      <ul>
        <li>Busca empresas na base pública de CNPJ da Receita Federal, com filtros por atividade, cidade e bairro;</li>
        <li>Sugere e personaliza mensagens com um assistente que roda no próprio servidor (sem IA paga de terceiros);</li>
        <li>Envia as mensagens pelo <strong>seu</strong> número de WhatsApp, em lotes e horários controlados;</li>
        <li>Organiza conversas e contatos num CRM, com follow-ups e verificação se a empresa já tem site.</li>
      </ul>
      <p>
        Não garantimos quantidade de respostas, vendas ou resultados. Os números exibidos no site são exemplos ilustrativos.
      </p>

      <h2 id="conta">3. Conta e acesso</h2>
      <p>
        Você precisa ter 18 anos ou mais e informar dados verdadeiros. Guarde sua senha: ações feitas com o seu login são de
        sua responsabilidade. Avise-nos em {L.email} se suspeitar de acesso indevido.
      </p>

      <h2 id="assinatura">4. Plano, teste grátis e pagamento</h2>
      <ul>
        <li>
          Oferecemos um único plano, o <strong>{pro.name}</strong>: {formatBRL(pro.monthlyPrice)} por mês, ou{" "}
          {formatBRL(pro.yearlyPriceTotal)} por ano ({formatBRL(pro.yearlyPricePerMonth)}/mês). Os limites do plano (como{" "}
          {pro.limits.companiesPerMonth.toLocaleString("pt-BR")} empresas por mês) aparecem na página de preços e no app.
        </li>
        <li>
          Os primeiros <strong>{siteConfig.trialDays} dias são grátis</strong>. O cartão é pedido no cadastro, mas só é cobrado ao
          fim do teste se você não cancelar antes.
        </li>
        <li>
          Os pagamentos são processados pela <strong>Stripe</strong>. Não armazenamos os dados do seu cartão. A renovação é
          automática no fim de cada período.
        </li>
        <li>Se o pagamento falhar, o acesso às funções pagas pode ser pausado até a regularização.</li>
        <li>Mudanças de preço serão avisadas com pelo menos 30 dias de antecedência e valem a partir da renovação seguinte.</li>
      </ul>

      <h2 id="cancelamento">5. Cancelamento e reembolso</h2>
      <p>
        Você cancela a qualquer momento em <strong>Minha conta → Assinatura</strong>, sem falar com ninguém. Cancelando
        durante o teste, nada é cobrado. Depois disso, o acesso continua até o fim do período já pago e não há cobrança
        seguinte. Por ser uma contratação a distância, você também pode desistir em até 7 dias após a primeira cobrança e
        pedir o reembolso integral (art. 49 do Código de Defesa do Consumidor), escrevendo para {L.email}.
      </p>

      <h2 id="whatsapp">6. Conexão com o WhatsApp</h2>
      <p>
        A conexão é feita lendo um QR Code, como no WhatsApp Web, por meio de uma integração <strong>não oficial</strong>. O{" "}
        {siteConfig.name} não é afiliado, patrocinado nem aprovado pelo WhatsApp ou pela Meta. Isso significa que:
      </p>
      <ul>
        <li>
          o WhatsApp pode limitar, banir ou desconectar números que enviam muitas mensagens, a critério dele. Reduzimos esse
          risco (lotes pequenos, intervalos aleatórios, horário comercial, aquecimento, pausa automática), mas{" "}
          <strong>não conseguimos eliminá-lo</strong>;
        </li>
        <li>recomendamos usar um número dedicado à prospecção, e não o seu número pessoal ou principal;</li>
        <li>mudanças feitas pelo WhatsApp podem interromper o envio temporariamente, sem que isso seja falha nossa;</li>
        <li>você pode desconectar o número a qualquer momento no app ou no próprio celular (Aparelhos conectados).</li>
      </ul>

      <h2 id="uso-responsavel">7. Prospecção responsável</h2>
      <p>Você é o remetente das mensagens e responde pelo conteúdo delas. Ao usar o Serviço, você se compromete a:</p>
      <ul>
        <li>contatar apenas empresas, com uma oferta ligada à atividade delas (prospecção B2B);</li>
        <li>identificar-se com clareza e não se passar por outra pessoa ou empresa;</li>
        <li>
          respeitar quem pede para sair. Quem responde “sair”, “parar” ou parecido é bloqueado automaticamente e para sempre,
          em todas as contas, e você não deve tentar contornar esse bloqueio;
        </li>
        <li>cumprir a LGPD, o Código de Defesa do Consumidor e demais leis aplicáveis.</li>
      </ul>

      <h2 id="proibido">8. Usos proibidos</h2>
      <ul>
        <li>golpes, phishing, cobranças falsas, correntes, pirâmides ou qualquer fraude;</li>
        <li>conteúdo ilegal, ofensivo, discriminatório, adulto, ou que promova armas, drogas ou jogos de azar ilegais;</li>
        <li>contatar pessoas físicas como consumidores finais, ou números que você não obteve pelo Serviço sem base legal;</li>
        <li>revender, copiar em massa ou extrair a base de dados do Serviço;</li>
        <li>burlar limites do plano, testar a segurança sem autorização ou sobrecarregar a infraestrutura.</li>
      </ul>

      <h2 id="dados-empresas">9. Dados das empresas</h2>
      <p>
        As informações de empresas vêm dos Dados Abertos do CNPJ, publicados pela Receita Federal. Podem estar
        desatualizadas ou incompletas (por exemplo, telefone antigo). A verificação de site é automática e pode errar. Use os
        dados apenas para prospecção dentro do Serviço.
      </p>

      <h2 id="responsabilidade">10. Limites de responsabilidade</h2>
      <p>
        O Serviço é oferecido “no estado em que se encontra”. Trabalhamos para mantê-lo no ar, mas pode haver interrupções
        para manutenção ou por falhas de terceiros (hospedagem, Stripe, WhatsApp). Na extensão permitida pela lei, não
        respondemos por lucros cessantes, bloqueio do seu número pelo WhatsApp ou danos causados pelo conteúdo que você enviou.
        Nossa responsabilidade total fica limitada ao valor pago por você nos 12 meses anteriores ao fato. Nada aqui afasta
        direitos que o Código de Defesa do Consumidor garante quando ele se aplica.
      </p>

      <h2 id="suspensao">11. Suspensão e encerramento</h2>
      <p>
        Podemos pausar campanhas ou suspender contas que violem estes Termos, recebam muitas denúncias ou coloquem o Serviço em
        risco, avisando o motivo sempre que possível. Você pode encerrar sua conta a qualquer momento; os dados são tratados
        conforme a <Link href="/privacidade">Política de Privacidade</Link>.
      </p>

      <h2 id="mudancas">12. Mudanças nos termos</h2>
      <p>
        Podemos atualizar estes Termos. Mudanças relevantes serão avisadas por e-mail ou no app com antecedência razoável.
        Continuar usando o Serviço depois disso significa concordar com a nova versão.
      </p>

      <h2 id="foro">13. Lei aplicável e foro</h2>
      <p>
        Estes Termos seguem as leis do Brasil. Fica eleito o foro de {L.foro}, salvo quando a lei garantir a você, como
        consumidor, o foro do seu domicílio.
      </p>

      <h2 id="contato">14. Contato</h2>
      <p>
        Dúvidas sobre estes Termos: <a href={`mailto:${L.email}`}>{L.email}</a>.
      </p>
    </LegalPage>
  );
}
