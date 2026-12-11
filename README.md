# Captaí

SaaS de **prospecção automática pelo WhatsApp**, 100% em português: o usuário pede ao assistente
(“clínicas odontológicas no Savassi sem site”), recebe as empresas da base pública da Receita Federal,
dispara mensagens personalizadas pelo próprio WhatsApp em lotes seguros e organiza as respostas num CRM.

- **Sem APIs pagas**: nada de Google Maps, OpenAI, Twilio, Z-API etc. O assistente roda no servidor.
- **Roda direto no Windows** com Node.js: sem Docker, sem WSL, sem Linux.
- Stack: Next.js 15 (App Router) · Supabase (Postgres + Auth + RLS) · Stripe (assinaturas) ·
  Baileys (conexão WhatsApp) · Tailwind v4 + shadcn/ui.

---

## Sumário

1. [Como o projeto está organizado](#1-como-o-projeto-está-organizado)
2. [Pré-requisitos (Windows)](#2-pré-requisitos-windows)
3. [Instalação passo a passo](#3-instalação-passo-a-passo)
4. [Rodando no dia a dia](#4-rodando-no-dia-a-dia)
5. [Variáveis de ambiente](#5-variáveis-de-ambiente)
6. [Base de empresas (Receita Federal)](#6-base-de-empresas-receita-federal)
7. [Testando pagamentos](#7-testando-pagamentos)
8. [Colocando em produção](#8-colocando-em-produção)
9. [Hospedagem do worker 24h](#9-hospedagem-do-worker-24h)
10. [Antes de lançar (checklist)](#10-antes-de-lançar-checklist)
11. [Problemas comuns](#11-problemas-comuns)
12. [Comandos úteis](#12-comandos-úteis)

---

## 1. Como o projeto está organizado

São **três peças** que conversam pelo banco de dados (Supabase):

| Peça | O que faz | Onde roda |
|---|---|---|
| **Site** (`/src`) | Landing, cadastro, app (assistente, busca, campanhas, conversas, CRM), webhooks do Stripe | Vercel (ou qualquer host Node) |
| **Worker** (`/whatsapp-worker`) | Mantém os WhatsApps conectados, envia campanhas, recebe respostas, verifica sites | Uma máquina **ligada 24h** (não roda na Vercel) |
| **Scripts** (`/scripts`) | Configuração do Stripe e import mensal da base de CNPJ | No seu PC, quando precisar |

```
src/
  app/                 rotas (landing, /app, /api/webhooks/stripe, termos, privacidade…)
  features/            código por funcionalidade (assistant, campaigns, crm, sites, whatsapp…)
  components/ui/       componentes shadcn
  config/              site.ts (nome, dados legais), plans.ts (plano Pro)
  lib/                 clientes Supabase, utilidades
whatsapp-worker/src/   worker (Baileys) — reaproveita src/features via alias "@/"
supabase/migrations/   SQL do banco, em ordem
scripts/               stripe-setup.ts, import-receita.ts, receita/*
import.config.json     o que importar da Receita (UFs, cidades, CNAEs…)
```

**Segurança**: a chave `SUPABASE_SERVICE_ROLE_KEY` e as chaves secretas do Stripe ficam **só** no servidor e no
worker (nunca no navegador). Todas as tabelas têm RLS. `.env.local` e `whatsapp-worker/sessions/` estão no `.gitignore`.

Camadas de proteção já configuradas:
- **Banco**: RLS em todas as tabelas; visitante sem login não acessa nenhuma tabela; o usuário só edita os
  campos permitidos (ex.: não muda a própria assinatura nem a pontuação do lead); funções conferem login,
  assinatura ativa, dono do registro e limites de uso.
- **Site**: Content-Security-Policy, HSTS, bloqueio de iframe, isolamento de janela (COOP), cabeçalhos sem cache
  na área logada, ações do servidor só aceitas do próprio domínio, redirecionamentos validados, webhook do Stripe
  com assinatura conferida, CSV exportado protegido contra fórmulas do Excel.
- **Dependências**: `npm audit` zerado e scripts de instalação de terceiros bloqueados (`allowScripts`).
- Falhas podem ser reportadas pelo e-mail em `/.well-known/security.txt`.

---

## 2. Pré-requisitos (Windows)

1. **Node.js 22 LTS ou mais novo**: baixe o instalador em <https://nodejs.org> (botão “LTS”) e instale com as
   opções padrão. Confira no PowerShell:
   ```powershell
   node -v   # v22.x ou maior
   npm -v
   ```
2. **Conta no Supabase** (grátis): <https://supabase.com>.
3. **Conta no Stripe** (grátis, modo teste): <https://dashboard.stripe.com/register>.
4. **Stripe CLI** (para receber webhooks no seu PC):
   - baixe `stripe_X.X.X_windows_x86_64.zip` em <https://github.com/stripe/stripe-cli/releases/latest>;
   - extraia o `stripe.exe` numa pasta, por exemplo `C:\stripe`, e (opcional) adicione essa pasta ao PATH
     (Iniciar → “variáveis de ambiente” → Path → Novo);
   - faça login uma vez: `stripe login`.
5. Um **celular com WhatsApp** (de preferência um número só para prospecção).
6. ~2 GB livres em disco para os arquivos da Receita (podem ser apagados depois).

> Dica: rode tudo no **PowerShell** ou no **Terminal do Windows**. Não precisa de privilégios de administrador.

---

## 3. Instalação passo a passo

### 3.1 Baixar as dependências

Na pasta do projeto:

```powershell
npm install
```

Isso instala o site **e** o worker (o `postinstall` roda `npm install` dentro de `whatsapp-worker`).

### 3.2 Criar o `.env.local`

```powershell
Copy-Item .env.example .env.local
notepad .env.local
```

Preencha conforme os próximos passos (a tabela completa está na [seção 5](#5-variáveis-de-ambiente)).

### 3.3 Supabase

1. Crie um projeto em <https://supabase.com/dashboard> (região **South America (São Paulo)**).
2. Em **Project Settings → API**, copie para o `.env.local`:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` → `SUPABASE_SERVICE_ROLE_KEY` (⚠️ secreta)
3. **Crie as tabelas**: abra **SQL Editor** e rode, **um por vez e na ordem do nome**, cada arquivo de
   `supabase/migrations/` (copie o conteúdo, cole e clique em *Run*):
   ```
   20261118120000_base_auth_tables.sql
   20261118150000_billing.sql
   20261118170000_single_plan_pro.sql
   20261118180000_companies.sql
   20261119100000_onboarding_assistant.sql
   20261120100000_whatsapp.sql
   20261121100000_campaigns.sql
   20261122100000_inbox.sql
   20261123100000_crm.sql
   20261124100000_sites.sql
   ```
   (Alternativa por linha de comando, sem instalar nada: `npx supabase login`, `npx supabase link --project-ref SEU_REF`
   e `npx supabase db push`.)
4. Em **Authentication → URL Configuration**:
   - **Site URL**: `http://localhost:3000` (em produção, o seu domínio);
   - **Redirect URLs**: adicione `http://localhost:3000/auth/callback` (e depois `https://seudominio.com.br/auth/callback`).
5. (Opcional) **Login com Google**: em **Authentication → Providers → Google**, ative e cole o Client ID/Secret
   criados no Google Cloud Console (gratuito). O botão aparece na tela de login.

### 3.4 Stripe (modo teste)

1. No Dashboard do Stripe, deixe o seletor em **modo de teste**.
2. Em **Developers → API keys**, copie:
   - `Secret key` (`sk_test_…`) → `STRIPE_SECRET_KEY`
   - `Publishable key` (`pk_test_…`) → `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`
3. Crie o produto, os preços e o portal do cliente automaticamente:
   ```powershell
   npm run stripe:setup
   ```
   O script cria o plano **Pro** (mensal e anual, em BRL) e escreve no `.env.local` os valores de
   `STRIPE_PRICE_PRO_MONTHLY`, `STRIPE_PRICE_PRO_YEARLY` e `STRIPE_PORTAL_CONFIGURATION_ID`. Pode rodar de novo
   sem medo: ele reaproveita o que já existe.
4. O `STRIPE_WEBHOOK_SECRET` vem do Stripe CLI (próximo item).

### 3.5 Webhook local com o Stripe CLI

Num terminal separado, deixe rodando:

```powershell
stripe listen --forward-to localhost:3000/api/webhooks/stripe
# se não pôs no PATH:  C:\stripe\stripe.exe listen --forward-to localhost:3000/api/webhooks/stripe
```

Ele mostra `Your webhook signing secret is whsec_…`. Copie para `STRIPE_WEBHOOK_SECRET` no `.env.local` e
reinicie o `npm run dev`. (O segredo do CLI não muda entre execuções na mesma máquina.)

### 3.6 Base de empresas

Veja a [seção 6](#6-base-de-empresas-receita-federal). Para começar rápido:

```powershell
npm run receita:importar
```

### 3.7 Pronto para rodar 🎉

Vá para a [seção 4](#4-rodando-no-dia-a-dia).

---

## 4. Rodando no dia a dia

Abra **três terminais** na pasta do projeto:

| Terminal | Comando | Para quê |
|---|---|---|
| 1 | `npm run dev` | Site em <http://localhost:3000> |
| 2 | `npm run worker` | Worker do WhatsApp (conexão, envios, respostas, sites) |
| 3 | `stripe listen --forward-to localhost:3000/api/webhooks/stripe` | Webhooks do Stripe |

Fluxo para testar de ponta a ponta:

1. Crie uma conta em <http://localhost:3000/cadastro> e assine com o cartão de teste `4242 4242 4242 4242`
   (qualquer validade futura, qualquer CVC).
2. Faça o onboarding (o que você vende, cidades, nichos).
3. Em **WhatsApp**, clique em conectar e leia o QR Code no celular: *WhatsApp → Aparelhos conectados →
   Conectar aparelho*. O terminal do worker mostra o status da conexão.
4. Peça ao assistente algo como “dentistas em BH sem site” e crie uma campanha.
5. As respostas aparecem em **Conversas**; quem demonstra interesse vai para o **CRM**.

> O worker só envia dentro da janela da campanha (padrão: seg a sex, 9h–18h, horário de Brasília) e começa devagar com números
> novos (aquecimento). Isso é proposital, para reduzir o risco de bloqueio.

Para testar como em produção (mais rápido):

```powershell
npm run build
npm run start
```

---

## 5. Variáveis de ambiente

Todas ficam no `.env.local` (site, scripts e worker leem o mesmo arquivo).

| Variável | Obrigatória | Onde usa | De onde vem |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | site, worker, scripts | Supabase → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅ | site | Supabase → Settings → API (`anon`) |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | **só** servidor, worker, scripts | Supabase → Settings → API (`service_role`) ⚠️ |
| `STRIPE_SECRET_KEY` | ✅ | servidor, `stripe:setup` | Stripe → Developers → API keys ⚠️ |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | ✅ | site | Stripe → Developers → API keys |
| `STRIPE_WEBHOOK_SECRET` | ✅ | webhook | `stripe listen` (local) ou Stripe → Webhooks (produção) ⚠️ |
| `STRIPE_PRICE_PRO_MONTHLY` | ✅ | checkout | `npm run stripe:setup` |
| `STRIPE_PRICE_PRO_YEARLY` | ✅ | checkout | `npm run stripe:setup` |
| `STRIPE_PORTAL_CONFIGURATION_ID` | ✅ | portal do cliente | `npm run stripe:setup` |
| `NEXT_PUBLIC_APP_URL` | ✅ | links, SEO, e-mails | `http://localhost:3000` ou seu domínio |
| `DATABASE_URL` | – | import da Receita | Postgres próprio, se não quiser gravar no Supabase |
| `WHATSAPP_SESSIONS_DIR` | – | worker | Pasta das sessões (padrão `whatsapp-worker/sessions`) |
| `WHATSAPP_DEBUG` | – | worker | `1` mostra os logs internos do Baileys |
| `SITE_CHECK_CONCURRENCY` | – | worker | Verificações de site simultâneas (padrão 6; `0` desliga) |

⚠️ = segredo. Nunca coloque em variáveis `NEXT_PUBLIC_*`, em código de componente cliente ou no `.env.example`.

---

## 6. Base de empresas (Receita Federal)

Os dados vêm dos **Dados Abertos do CNPJ** (públicos e gratuitos), publicados todo mês pela Receita.
O que entra no banco é definido em **`import.config.json`**:

| Campo | Padrão | Significado |
|---|---|---|
| `ufs` | `["MG","SP"]` | Estados a ler |
| `municipiosIbge` | BH e São Paulo | Códigos IBGE das cidades. `[]` = estado inteiro (não cabe no Supabase grátis) |
| `cnaes` | `"nichos"` | Só as atividades dos nichos do app |
| `incluirMei` | `false` | MEIs ficam de fora |
| `somenteCelular` | `true` | Só telefones de celular (os que têm WhatsApp) |
| `mes` | `"auto"` | Mês mais recente disponível |
| `limiteAvisoMB` | `400` | Avisa se a estimativa passar disso |

Comandos:

```powershell
npm run receita:baixar      # só baixa os ZIPs do mês (~6 GB; pode deixar rodando)
npm run receita:contar      # conta o que seria importado e estima o espaço no banco
npm run receita:importar    # importa (baixa antes, se precisar)
npm run receita:atualizar   # import do mês mais recente + apaga ZIPs antigos (rode 1x por mês)
```

Com a configuração padrão a base fica em torno de **150 MB**, dentro do plano grátis do Supabase (500 MB).
Os ZIPs ficam em `data/receita/` e podem ser apagados depois do import.

---

## 7. Testando pagamentos

| Cartão | Resultado |
|---|---|
| `4242 4242 4242 4242` | Aprovado |
| `4000 0000 0000 9995` | Recusado (saldo insuficiente) |
| `4000 0025 0000 3155` | Pede autenticação 3D Secure |

Simular eventos sem esperar:

```powershell
stripe trigger customer.subscription.trial_will_end
stripe trigger invoice.payment_failed
```

O plano e o status da assinatura aparecem em **Minha conta**; o botão “Gerenciar assinatura” abre o portal do Stripe
(trocar cartão, mudar mensal/anual, cancelar).

---

## 8. Colocando em produção

### 8.1 Site na Vercel (grátis)

1. Suba o projeto para um repositório no GitHub (o `.gitignore` já protege `.env.local` e as sessões).
2. Em <https://vercel.com/new>, importe o repositório (framework detectado: Next.js).
3. Em **Settings → Environment Variables**, cadastre as variáveis da [seção 5](#5-variáveis-de-ambiente) com os
   valores de produção, e `NEXT_PUBLIC_APP_URL=https://seudominio.com.br`.
4. Conecte o seu domínio em **Settings → Domains**.
5. No **Supabase**, atualize *Site URL* e *Redirect URLs* para o domínio de produção.

> Outras opções para o site: Netlify, Render, Railway ou o mesmo servidor do worker com `npm run build` + `npm run start`.

### 8.2 Stripe em modo real

1. Ative a conta no Stripe (dados da empresa e conta bancária) e mude para **modo real**.
2. Troque `STRIPE_SECRET_KEY` e `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` pelas chaves `sk_live_…`/`pk_live_…` e rode
   `npm run stripe:setup` de novo (cria os preços no modo real e atualiza o `.env.local`; copie os valores para a Vercel).
3. Em **Developers → Webhooks → Add endpoint**:
   - URL: `https://seudominio.com.br/api/webhooks/stripe`
   - Eventos: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`,
     `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed`,
     `customer.subscription.trial_will_end`, `invoice.paid`, `invoice.payment_failed`.
   - Copie o *Signing secret* para `STRIPE_WEBHOOK_SECRET` na Vercel.

---

## 9. Hospedagem do worker 24h

O worker **precisa ficar ligado o tempo todo** (mantém a conexão do WhatsApp aberta e envia nos horários certos),
por isso **não roda na Vercel** nem em outras plataformas “serverless”, que desligam o processo depois de alguns
segundos. Ele só precisa de: **Node.js 22+**, o `.env.local` (ou as mesmas variáveis no painel do host) e uma
**pasta persistente** para `whatsapp-worker/sessions` (senão é preciso ler o QR Code de novo a cada reinício).

Consumo típico: ~150–300 MB de RAM e quase nada de CPU. **Rode só uma cópia do worker por vez.**

| Opção | Custo aproximado | Prós | Contras |
|---|---|---|---|
| **PC ou notebook com Windows sempre ligado** | R$ 0 (só energia) | Usa o que você já tem; tudo igual ao desenvolvimento | Depende da sua internet e de energia; desative a suspensão |
| **VPS Windows** (Contabo, Hostinger, Locaweb, Azure) | R$ 60–150/mês | Mesmo passo a passo deste README, acesso por Área de Trabalho Remota | Mais caro que Linux |
| **VPS Linux** (Hetzner, Contabo, Hostinger, DigitalOcean, Magalu Cloud) | R$ 25–40/mês | Barato e estável; o worker é Node puro e roda igual | Exige comandos básicos de terminal remoto (SSH) |
| **Oracle Cloud – Always Free** | R$ 0 | VM gratuita com bastante RAM | Cadastro com cartão; disponibilidade varia por região |
| **Railway / Render / Fly.io** (PaaS) | US$ 5–10/mês | Deploy pelo GitHub, logs no painel | É preciso configurar um **volume persistente** para as sessões |

> Os serviços acima são **hospedagem** (infraestrutura), não APIs: o worker continua sem nenhuma API paga.

### 9.1 Num Windows sempre ligado (PC ou VPS Windows) com PM2

O PM2 mantém o worker rodando, reinicia se cair e o projeto já vem configurado (`ecosystem.config.cjs`):

```powershell
npm install -g pm2           # uma vez só
npm run worker:ligar         # liga em segundo plano e memoriza
npm run worker:logs          # acompanha o que ele está fazendo
npm run worker:status        # mostra se está "online"
npm run worker:desligar      # desliga
```

**Ligar sozinho com o Windows:** copie `scriptswindowsiniciar-worker.vbs` para a pasta Inicializar
(tecla Windows + R → `shell:startup` → cole o arquivo). Ele roda `pm2 resurrect` escondido, 20 s depois do login.

Também desligue a suspensão: **Configurações → Sistema → Energia → Suspender: Nunca** (com o PC na tomada).
Os logs ficam em `whatsapp-worker/logs/`.

> ⚠️ Nunca rode `npm run worker` num terminal **e** o PM2 ao mesmo tempo: dois workers disputam a mesma
> conexão do WhatsApp e ficam derrubando um ao outro.

### 9.2 Numa VPS Linux (opcional)

Mesmos comandos do Node, via SSH:

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs git
git clone <seu-repositório> app && cd app
npm install
nano .env.local                 # cole as variáveis
sudo npm install -g pm2
pm2 start npm --name worker -- run worker
pm2 save && pm2 startup         # siga a instrução que aparecer
```

### 9.3 Em PaaS (Railway, Render, Fly.io)

- Comando de início: `npm run worker` (o comando de build pode ficar vazio; `npm install` já instala o worker).
- Cadastre as variáveis de ambiente no painel (o worker usa só `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
  e as opcionais da seção 5). Como lá não existe `.env.local`, ajuste o script `start` de `whatsapp-worker/package.json`
  para `node --import tsx src/index.ts` (sem o `--env-file`).
- Crie um **volume persistente** e aponte `WHATSAPP_SESSIONS_DIR` para ele (ex.: `/data/sessions`).
- No Render, use o tipo **Background Worker** (não *Web Service*).

### 9.4 Depois de subir

1. Veja nos logs: `🤖 Worker do WhatsApp … iniciando…` e as instâncias restaurando a sessão.
2. Se for a primeira vez naquele servidor, conecte o WhatsApp pelo app (o QR Code é gerado pelo worker e aparece
   no site normalmente).
3. Para mudar de servidor sem ler o QR de novo, copie a pasta `whatsapp-worker/sessions` (com o worker antigo **parado**).

---

## 10. Antes de lançar (checklist)

- [ ] Nome do produto e do assistente em `src/config/site.ts` (`name`, `assistantName`) — hoje “Captaí” e “Téo”.
- [ ] Ao abrir a empresa (ex.: MEI), preencha em `src/config/site.ts` → `legal` a razão social (`responsavel`), o
      `cnpj` e o `endereco`; eles passam a aparecer nos **Termos de Uso** e na **Política de Privacidade**.
      Vale pedir a um advogado para revisar os textos.
- [ ] `NEXT_PUBLIC_APP_URL` com o domínio final (usado no sitemap, robots, canonical e imagem de compartilhamento).
- [ ] Stripe em modo real + webhook de produção (seção 8.2).
- [ ] Supabase: URLs de autenticação de produção e, se quiser, SMTP próprio para os e-mails de confirmação
      (Authentication → SMTP; o envio padrão do Supabase tem limite baixo por hora).
- [ ] Worker rodando 24h com sessões persistentes (seção 9).
- [ ] `npm run receita:atualizar` agendado 1x por mês (ex.: Agendador de Tarefas do Windows).

---

### Acesso grátis (cortesia)

E-mails na tabela `acessos_cortesia` usam o plano Pro sem cartão e sem vencimento (o do dono já está lá).
O acesso só é liberado depois que o e-mail é confirmado. Para incluir alguém, rode no **SQL Editor** do Supabase:

```sql
insert into public.acessos_cortesia (email) values ('pessoa@exemplo.com');
select public.aplicar_cortesia(id) from auth.users where lower(email) = 'pessoa@exemplo.com';
```

---

## 11. Problemas comuns

| Sintoma | Causa provável e solução |
|---|---|
| `'stripe' não é reconhecido como comando` | O `stripe.exe` não está no PATH. Use o caminho completo (`C:\stripe\stripe.exe listen …`) ou adicione a pasta ao PATH e abra um novo terminal. |
| Assinei mas o app diz que não tenho plano | O webhook não chegou. Confira se o `stripe listen` está rodando e se o `STRIPE_WEBHOOK_SECRET` é o que ele mostrou; reinicie o `npm run dev`. |
| `Faltam NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY` | O `.env.local` não existe ou está em outra pasta. Ele fica na **raiz** do projeto. |
| Worker: `Configuração inválida do worker` | Mesma causa acima; o worker lê o `.env.local` da raiz. |
| QR Code não aparece | O worker não está rodando (`npm run worker`) ou não alcança o Supabase. Veja o terminal dele. |
| WhatsApp desconecta toda hora | O mesmo número está conectado em outro worker/servidor, ou o celular ficou muito tempo sem internet. Rode **um** worker só. |
| Campanha não envia | Fora da janela de horário, limite diário do aquecimento atingido, worker desligado ou nenhum WhatsApp conectado. Se for pausada, a tela da campanha mostra o motivo. |
| “Número bloqueado/banido” | O WhatsApp limitou o número. Use um número dedicado, mais antigo, e deixe o aquecimento agir. Não há como garantir risco zero. |
| `receita:importar` sem memória | O script já usa 6 GB de limite. Feche outros programas ou reduza `ufs`/`municipiosIbge` no `import.config.json`. |
| Download da Receita falha/lento | O servidor da Receita oscila. Rode `npm run receita:baixar` de novo: ele continua de onde parou. |
| Banco cheio no Supabase grátis | Diminua as cidades em `import.config.json` e rode `npm run receita:importar` (ele remove o que saiu da seleção). |
| Porta 3000 ocupada | `npx next dev -p 3001` (e ajuste `NEXT_PUBLIC_APP_URL` e o `--forward-to` do Stripe CLI). |
| Aviso `install-scripts … blocked` no `npm install` | Não aparece mais: os scripts de instalação de `esbuild`, `baileys` e `protobufjs` estão **negados de propósito** em `allowScripts` no `package.json` (não são necessários e é mais seguro não rodar código de terceiros na instalação). |
| `npm audit` aponta falha no `postcss` ou `minimatch` | Já corrigido via `overrides` no `package.json` (força as versões seguras). Rode `npm audit` de vez em quando; se aparecer algo novo, **não** use `npm audit fix --force` (ele troca versões principais e pode quebrar o projeto). |
| `npm install` falha com erro de permissão | Feche editores/terminais que estejam usando a pasta `node_modules` e rode de novo. |

---

## 12. Comandos úteis

```powershell
npm run dev                 # site em modo desenvolvimento
npm run build; npm run start # site em modo produção
npm run worker              # worker do WhatsApp
npm run typecheck           # checagem de tipos do site
npm run worker:typecheck    # checagem de tipos do worker
npm run lint                # ESLint
npm run stripe:setup        # cria/atualiza produto, preços e portal no Stripe
npm run receita:atualizar   # atualização mensal da base de empresas
```
