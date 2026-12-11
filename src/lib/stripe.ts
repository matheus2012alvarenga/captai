import "server-only";
import Stripe from "stripe";
import { getServerEnv } from "@/lib/env";

let client: Stripe | null = null;

/** Cliente Stripe (só servidor). Instanciado sob demanda para não quebrar o build sem chave. */
export function getStripe(): Stripe {
  if (!client) {
    client = new Stripe(getServerEnv().STRIPE_SECRET_KEY, {
      appInfo: { name: "prospecta-saas" },
    });
  }
  return client;
}
