import Stripe from "stripe";

/**
 * Null until STRIPE_SECRET_KEY is set — every call site checks this and
 * returns a clean "not configured" response instead, mirroring the Anthropic
 * client in routes.ts, so the app runs fine before billing is wired up.
 */
export const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;

export const STRIPE_PRICE_IDS = {
  basic: process.env.STRIPE_PRICE_BASIC || null,
  premium: process.env.STRIPE_PRICE_PREMIUM || null,
} as const;

/**
 * Billing portal configuration to open sessions against.
 *
 * This Stripe account is shared with other products, and its DEFAULT portal
 * configuration enables plan switching across every product in the account —
 * so a customer opening the portal without an explicit configuration can be
 * offered another app's plans. Pointing at a configuration whose
 * `subscription_update.products` lists only this app's products keeps the
 * portal to this app's own plans.
 *
 * Null falls back to the account default, which is correct for a Stripe
 * account that serves one product.
 */
export const STRIPE_PORTAL_CONFIGURATION_ID = process.env.STRIPE_PORTAL_CONFIGURATION_ID || null;
