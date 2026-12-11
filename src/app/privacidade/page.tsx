import type { Metadata } from "next";
import Link from "next/link";
import { operadorLegal, siteConfig } from "@/config/site";
import { LegalPage, type Secao } from "@/features/legal/legal-page";

export const metadata: Metadata = {
  title: "Política de Privacidade",
  description: `Como o ${siteConfig.name} coleta, usa e protege dados pessoais, de acordo com a LGPD.`,
  alternates: { canonical: "/privacidade" },
};

const L = siteConfig.legal;

const secoes: Secao[] = [
  { id: "controlador", titulo: "Quem é o controlador" },
  { id: "dados-usuario", titulo: "Dados de quem usa o serviço" },
  { id: "dados-empresas", titulo: "Dados das empresas prospectadas" },
  { id: "whatsapp", titulo: "Mensagens do WhatsApp" },
  { id: "finalidades", titulo: "Para que usamos e bases legais" },
  { id: "compartilhamento", titulo: "Com quem compartilhamos" },
  { id: "transferencia", titulo: "Transferência internacional" },
  { id: "retencao", titulo: "Por quanto tempo guardamos" },
  { id: "seguranca", titulo: "Segurança" },
  { id: "cookies", titulo: "Cookies" },
  { id: "direitos", titulo: "Seus direitos (LGPD)" },
  { id: "saida", titulo: "Pedido de saída de empresas" },
  { id: "mudancas", titulo: "Mudanças nesta política" },
  { id: "contato", titulo: "Encarregado e contato" },
];

export default function PrivacidadePage() {
  return (
    <LegalPage
      title="Política de Privacidade"
      secoes={secoes}
      resumo={`Em resumo: coletamos só o necessário para o ${siteConfig.name} funcionar, não vendemos dados, não usamos IA paga de terceiros para ler suas conversas e o pagamento fica com a Stripe. Os dados das empresas vêm da base pública da Receita Federal, e quem pede para sair nunca mais recebe mensagens.`}
    >
      <h2 id="controlador">1. Quem é o controlador</h2>
      <p>
        Os dados pessoais tratados no {siteConfig.name} são controlados {operadorLegal()}, nos termos da Lei nº 13.709/2018
        (LGPD), com contato pelo e-mail <a href={`mailto:${L.emailPrivacidade}`}>{L.emailPrivacidade}</a>. Quanto às mensagens e contatos que você gerencia no
        app, você também é controlador e nós atuamos como operadores, seguindo suas instruções.
      </p>

      <h2 id="dados-usuario">2. Dados de quem usa o serviço</h2>
      <ul>
        <li>
          <strong>Cadastro:</strong> nome, e-mail e senha (guardada só como hash criptográfico);
        </li>
        <li>
          <strong>Preferências:</strong> o que você vende, cidades e segmentos de interesse, textos e modelos de mensagem;
        </li>
        <li>
          <strong>Assinatura:</strong> plano, status e histórico de cobranças. Os dados do cartão ficam com a Stripe; nós
          recebemos só a bandeira e os 4 últimos dígitos;
        </li>
        <li>
          <strong>Uso e técnica:</strong> registros de acesso (IP, data e hora, navegador), uso de limites do plano e erros, para
          segurança e suporte.
        </li>
      </ul>

      <h2 id="dados-empresas">3. Dados das empresas prospectadas</h2>
      <p>
        Usamos os Dados Abertos do CNPJ publicados pela Receita Federal: razão social, nome fantasia, atividade (CNAE),
        endereço, telefone e e-mail comerciais cadastrados. Excluímos microempreendedores individuais (MEI), cujos dados se
        confundem com os de uma pessoa física. Também verificamos automaticamente se a empresa tem site, acessando apenas
        endereços públicos. A base legal é o <strong>legítimo interesse</strong> (art. 7º, IX, da LGPD) para a prospecção entre
        empresas, com direito de oposição garantido a qualquer momento (seção 12).
      </p>

      <h2 id="whatsapp">4. Mensagens do WhatsApp</h2>
      <p>
        Ao conectar seu número, guardamos a sessão de conexão em servidor próprio (como o WhatsApp Web faz no navegador) e as
        mensagens das conversas iniciadas pelas suas campanhas, para mostrá-las no app e no CRM. O assistente que classifica
        respostas (interesse, pedido de saída etc.) roda no nosso servidor, <strong>sem enviar o texto a serviços de IA de
        terceiros</strong>. Você pode desconectar o número a qualquer momento, e a sessão é apagada.
      </p>

      <h2 id="finalidades">5. Para que usamos e bases legais</h2>
      <ul>
        <li>prestar o serviço contratado: busca, campanhas, CRM, cobrança e suporte (execução de contrato);</li>
        <li>prevenir fraude, abuso e spam, e manter a segurança (legítimo interesse);</li>
        <li>cumprir obrigações legais e fiscais, como guardar registros de acesso e notas (obrigação legal);</li>
        <li>enviar avisos sobre a conta e a assinatura. Mensagens de marketing só com seu consentimento, que pode ser retirado.</li>
      </ul>
      <p>Não vendemos dados pessoais e não os usamos para publicidade de terceiros.</p>

      <h2 id="compartilhamento">6. Com quem compartilhamos</h2>
      <ul>
        <li>
          <strong>Supabase</strong>: banco de dados e autenticação;
        </li>
        <li>
          <strong>Stripe</strong>: processamento de pagamentos e emissão de cobranças;
        </li>
        <li>
          <strong>Provedores de hospedagem</strong> do site e do serviço de envio do WhatsApp;
        </li>
        <li>
          <strong>WhatsApp/Meta</strong>: as mensagens que você envia passam pela rede do WhatsApp, sob as regras dele;
        </li>
        <li>autoridades públicas, quando houver obrigação legal ou ordem judicial.</li>
      </ul>

      <h2 id="transferencia">7. Transferência internacional</h2>
      <p>
        Alguns desses fornecedores podem guardar dados fora do Brasil. Nesses casos, adotamos as garantias previstas no art.
        33 da LGPD, como cláusulas contratuais de proteção de dados.
      </p>

      <h2 id="retencao">8. Por quanto tempo guardamos</h2>
      <ul>
        <li>dados da conta, conversas e CRM: enquanto a conta estiver ativa, e até 90 dias depois do encerramento;</li>
        <li>registros de acesso: 6 meses (Marco Civil da Internet, art. 15);</li>
        <li>dados de cobrança e fiscais: pelo prazo exigido pela legislação tributária (em geral, 5 anos);</li>
        <li>lista de quem pediu para sair: guardada sem prazo, só com o número, justamente para nunca mais contatá-lo.</li>
      </ul>

      <h2 id="seguranca">9. Segurança</h2>
      <p>
        Usamos conexão criptografada (HTTPS), controle de acesso por linha no banco de dados (cada conta só enxerga os próprios
        dados), chaves secretas apenas no servidor e senhas com hash. Nenhum sistema é 100% invulnerável; se ocorrer um
        incidente relevante, avisaremos você e a ANPD conforme a lei.
      </p>

      <h2 id="cookies">10. Cookies</h2>
      <p>
        Usamos apenas cookies <strong>essenciais</strong>: o de sessão, que mantém você conectado, e os do checkout da Stripe
        durante o pagamento. Não usamos cookies de publicidade nem de rastreamento de terceiros. Bloquear os cookies essenciais
        impede o login.
      </p>

      <h2 id="direitos">11. Seus direitos (LGPD)</h2>
      <p>Você pode pedir, a qualquer momento e sem custo:</p>
      <ul>
        <li>confirmação de que tratamos seus dados e acesso a eles;</li>
        <li>correção de dados incompletos ou desatualizados;</li>
        <li>anonimização, bloqueio ou eliminação de dados desnecessários;</li>
        <li>portabilidade (você já pode exportar seus contatos em CSV pelo app);</li>
        <li>informações sobre com quem compartilhamos;</li>
        <li>revogação do consentimento e oposição a tratamentos baseados em legítimo interesse.</li>
      </ul>
      <p>
        Responderemos em até 15 dias. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).
      </p>

      <h2 id="saida">12. Pedido de saída de empresas</h2>
      <p>
        Se a sua empresa recebeu uma mensagem enviada pelo {siteConfig.name} e não quer mais ser contatada, basta responder
        “sair” ou “parar” na própria conversa: o número é bloqueado na hora, em todas as contas, para sempre. Você também pode
        escrever para <a href={`mailto:${L.emailPrivacidade}`}>{L.emailPrivacidade}</a> pedindo a remoção.
      </p>

      <h2 id="mudancas">13. Mudanças nesta política</h2>
      <p>
        Podemos atualizar esta política. A data no topo mostra a versão em vigor, e mudanças relevantes serão avisadas por
        e-mail ou no app. Veja também os <Link href="/termos">Termos de Uso</Link>.
      </p>

      <h2 id="contato">14. Encarregado e contato</h2>
      <p>
        Encarregado pelo tratamento de dados (DPO): <a href={`mailto:${L.emailPrivacidade}`}>{L.emailPrivacidade}</a>. Para outros
        assuntos: <a href={`mailto:${L.email}`}>{L.email}</a>.
      </p>
    </LegalPage>
  );
}
