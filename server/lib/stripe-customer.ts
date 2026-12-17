import type Stripe from "stripe";
import type { User } from "../../shared/schema.js";

/**
 * Resolves a Stripe customer id that is usable with the CURRENTLY configured
 * Stripe key.
 *
 * A `stripe_customer_id` stored on a user row belongs to whichever Stripe
 * mode created it. Switching STRIPE_SECRET_KEY between test and live (or
 * between accounts) leaves every stored id pointing at a customer the new key
 * cannot see, and Stripe answers with:
 *
 *   No such customer: 'cus_...'; a similar object exists in test mode,
 *   but a live mode key was used to make this request.
 *
 * That breaks `billingPortal.sessions.create` and `checkout.sessions.create`
 * alike, for every user who has ever reached checkout, with no way for them
 * to recover on their own. Rather than hand-clearing rows after each key
 * change, treat a customer the current key cannot resolve as "no customer
 * yet" and mint a fresh one.
 *
 * Only `resource_missing` is treated that way. An auth failure, a network
 * blip or a rate limit must propagate untouched — swallowing those would
 * create a duplicate customer on every transient error and quietly detach
 * people from their real billing history.
 */
export interface ResolvedStripeCustomer {
  customerId: string;
  /**
   * True when a stored id was unreachable and has been replaced. The caller
   * must then treat the user's recorded subscription as gone: this function
   * has already cleared it, but the caller's `user` snapshot still shows it.
   */
  replacedStaleCustomer: boolean;
}

export async function resolveStripeCustomerId(
  client: Stripe,
  user: Pick<User, "id" | "email" | "fullName" | "stripeCustomerId">,
  persist: (
    userId: string,
    data: { stripeCustomerId?: string; stripeSubscriptionId?: string | null; stripeSubscriptionStatus?: string | null },
  ) => Promise<unknown>,
): Promise<ResolvedStripeCustomer> {
  const stored = user.stripeCustomerId;

  if (stored) {
    try {
      const existing = await client.customers.retrieve(stored);
      // A deleted customer still resolves, but Stripe refuses to open a
      // portal or checkout session for it, so it needs replacing too.
      if (!("deleted" in existing) || !existing.deleted) {
        return { customerId: stored, replacedStaleCustomer: false };
      }
    } catch (error) {
      if (!isResourceMissing(error)) throw error;
    }
  }

  const customer = await client.customers.create({
    email: user.email ?? undefined,
    name: user.fullName ?? undefined,
    metadata: { userId: user.id },
  });

  // When a stored id is replaced, any subscription recorded alongside it
  // belongs to the same unreachable mode. Leaving it behind would make
  // `hasActiveSubscription` block checkout against a subscription this key
  // can never load, locking the user out of both routes.
  await persist(
    user.id,
    stored
      ? { stripeCustomerId: customer.id, stripeSubscriptionId: null, stripeSubscriptionStatus: null }
      : { stripeCustomerId: customer.id },
  );

  return { customerId: customer.id, replacedStaleCustomer: Boolean(stored) };
}

function isResourceMissing(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const code = (error as { code?: unknown }).code;
  const rawCode = (error as { raw?: { code?: unknown } }).raw?.code;
  return code === "resource_missing" || rawCode === "resource_missing";
}
