/**
 * Cria (ou reaproveita) os 3 produtos, os 6 preços e a configuração do
 * Customer Portal no Stripe, usando a STRIPE_SECRET_KEY do .env.local.
 * Depois grava os price IDs no .env.local.
 *
 * Idempotente: pode rodar quantas vezes quiser — usa lookup_keys para achar
 * o que já existe e não duplica nada.
 *
 *   npm run stripe:setup
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import Stripe from "stripe";
import { PLAN_LIST, type BillingInterval } from "../src/config/plans";

const ENV_PATH = resolve(process.cwd(), ".env.local");
const APP_TAG = "prospecta";

const key = process.env.STRIPE_SECRET_KEY;
if (!key?.startsWith("sk_")) {
  console.error("❌ STRIPE_SECRET_KEY ausente ou inválida no .env.local");
  process.exit(1);
}
if (!key.startsWith("sk_test_")) {
  console.error("❌ Use uma chave de TESTE (sk_test_...). Abortando por segurança.");
  process.exit(1);
}

const stripe = new Stripe(key);

const envName = (plan: string, interval: BillingInterval) =>
  `STRIPE_PRICE_${plan.toUpperCase()}_${interval === "monthly" ? "MONTHLY" : "YEARLY"}`;

async function findPriceByLookupKey(planId: string, interval: BillingInterval, unitAmount: number) {
  const lookupKey = `${APP_TAG}_${planId}_${interval}`;
  const existing = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
  const price = existing.data[0];
  return price && price.unit_amount === unitAmount && price.currency === "brl" ? price : null;
}

async function findOrCreateProduct(planId: string, name: string, description: string, knownProductId?: string) {
  // 1) Se já existe preço nosso para este plano, o produto é o dele
  if (knownProductId) {
    console.log(`  ↺ Produto ${name} já existe (${knownProductId})`);
    return knownProductId;
  }
  // 2) products.list é consistente (products.search tem atraso de indexação e causava duplicatas)
  for await (const p of stripe.products.list({ active: true, limit: 100 })) {
    if (p.metadata?.app === APP_TAG && p.metadata?.plan === planId) {
      console.log(`  ↺ Produto ${name} já existe (${p.id})`);
      return p.id;
    }
  }
  const product = await stripe.products.create({
    name: `Plano ${name}`,
    description,
    metadata: { app: APP_TAG, plan: planId },
  });
  console.log(`  ✓ Produto ${name} criado (${product.id})`);
  return product.id;
}

async function findOrCreatePrice(
  productId: string,
  planId: string,
  interval: BillingInterval,
  unitAmount: number,
) {
  const lookupKey = `${APP_TAG}_${planId}_${interval}`;
  const price = await findPriceByLookupKey(planId, interval, unitAmount);
  if (price && price.product === productId) {
    console.log(`  ↺ Preço ${lookupKey} já existe (${price.id})`);
    return price;
  }
  const created = await stripe.prices.create({
    product: productId,
    currency: "brl",
    unit_amount: unitAmount,
    recurring: { interval: interval === "monthly" ? "month" : "year" },
    lookup_key: lookupKey,
    // Se já existia um preço com essa lookup_key (valor diferente), ele passa a apontar para o novo
    transfer_lookup_key: true,
    nickname: `${planId} ${interval}`,
    metadata: { app: APP_TAG, plan: planId, interval },
  });
  console.log(`  ✓ Preço ${lookupKey} criado (${created.id})`);
  return created;
}

async function ensurePortalConfig(products: { product: string; prices: string[] }[]) {
  const configs = await stripe.billingPortal.configurations.list({ limit: 100, active: true });
  const existing = configs.data.find((c) => c.metadata?.app === APP_TAG);
  const params: Stripe.BillingPortal.ConfigurationCreateParams = {
    business_profile: { headline: "Gerencie sua assinatura" },
    features: {
      customer_update: { enabled: true, allowed_updates: ["email", "name", "address", "tax_id"] },
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: {
        enabled: true,
        mode: "at_period_end",
        cancellation_reason: {
          enabled: true,
          options: ["too_expensive", "missing_features", "switched_service", "unused", "other"],
        },
      },
      subscription_update: {
        enabled: true,
        default_allowed_updates: ["price"],
        proration_behavior: "create_prorations",
        products,
      },
    },
    metadata: { app: APP_TAG },
  };
  if (existing) {
    await stripe.billingPortal.configurations.update(existing.id, params);
    console.log(`  ↺ Customer Portal atualizado (${existing.id})`);
    return existing.id;
  }
  const created = await stripe.billingPortal.configurations.create(params);
  console.log(`  ✓ Customer Portal configurado (${created.id})`);
  return created.id;
}

function writeEnv(values: Record<string, string>) {
  let content = readFileSync(ENV_PATH, "utf8");
  for (const [name, value] of Object.entries(values)) {
    const line = `${name}=${value}`;
    const re = new RegExp(`^${name}=.*$`, "m");
    content = re.test(content) ? content.replace(re, line) : `${content.trimEnd()}\n${line}\n`;
  }
  writeFileSync(ENV_PATH, content, "utf8");
}

/**
 * Arquiva (desativa, reversível) produtos e preços nossos de planos que saíram de
 * src/config/plans.ts. Assinaturas existentes continuam funcionando no Stripe.
 */
async function archiveRemovedPlans(keep: Set<string>) {
  let archived = 0;
  for await (const product of stripe.products.list({ active: true, limit: 100 })) {
    if (product.metadata?.app !== APP_TAG || keep.has(product.metadata?.plan ?? "")) continue;
    for await (const price of stripe.prices.list({ product: product.id, active: true, limit: 100 })) {
      await stripe.prices.update(price.id, { active: false });
    }
    await stripe.products.update(product.id, { active: false });
    console.log(`  🗄  ${product.name} arquivado (${product.id})`);
    archived++;
  }
  if (!archived) console.log("  ↺ Nenhum plano antigo ativo");
}

async function main() {
  const account = await stripe.accounts.retrieve(null);
  console.log(`\n🔧 Configurando Stripe (modo teste) na conta ${account.id}\n`);

  const envValues: Record<string, string> = {};
  const portalProducts: { product: string; prices: string[] }[] = [];

  for (const plan of PLAN_LIST) {
    console.log(`▸ ${plan.name}`);
    const description = `${plan.limits.companiesPerMonth.toLocaleString("pt-BR")} empresas/mês · ${plan.limits.concurrentCampaigns} campanhas simultâneas · ${plan.limits.whatsappInstances} WhatsApp(s)`;
    const existingMonthly = await findPriceByLookupKey(plan.id, "monthly", plan.monthlyPrice);
    const knownProduct = typeof existingMonthly?.product === "string" ? existingMonthly.product : undefined;
    const productId = await findOrCreateProduct(plan.id, plan.name, description, knownProduct);
    const monthly = await findOrCreatePrice(productId, plan.id, "monthly", plan.monthlyPrice);
    const yearly = await findOrCreatePrice(productId, plan.id, "yearly", plan.yearlyPriceTotal);
    envValues[envName(plan.id, "monthly")] = monthly.id;
    envValues[envName(plan.id, "yearly")] = yearly.id;
    portalProducts.push({ product: productId, prices: [monthly.id, yearly.id] });
  }

  console.log("▸ Customer Portal");
  envValues.STRIPE_PORTAL_CONFIGURATION_ID = await ensurePortalConfig(portalProducts);

  console.log("▸ Planos antigos");
  await archiveRemovedPlans(new Set(PLAN_LIST.map((p) => p.id)));

  writeEnv(envValues);
  console.log("\n✅ Pronto! IDs gravados no .env.local:");
  for (const [k, v] of Object.entries(envValues)) console.log(`   ${k}=${v}`);
  console.log("\nReinicie o `npm run dev` para carregar os novos valores.\n");
}

main().catch((err: unknown) => {
  const msg = err instanceof Error ? err.message : String(err);
  console.error(`\n❌ Falhou: ${msg}\n`);
  process.exit(1);
});
