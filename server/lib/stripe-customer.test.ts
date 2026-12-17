import { describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";
import { resolveStripeCustomerId } from "./stripe-customer.js";

type PersistCall = [string, Record<string, unknown>];

function makeUser(stripeCustomerId: string | null) {
  return { id: "user_1", email: "a@example.com", fullName: "A Person", stripeCustomerId };
}

/** The error shape Stripe's SDK actually throws — `code` on the error and on `raw`. */
function resourceMissing(): Error {
  const error = new Error(
    "No such customer: 'cus_UwhhvwxDjEVDQ7'; a similar object exists in test mode, but a live mode key was used to make this request.",
  ) as Error & { code: string; raw: { code: string } };
  error.code = "resource_missing";
  error.raw = { code: "resource_missing" };
  return error;
}

function harness(opts: {
  retrieve?: () => Promise<unknown>;
  createdId?: string;
}): { client: Stripe; persisted: PersistCall[]; createCount: () => number } {
  const persisted: PersistCall[] = [];
  let creates = 0;
  const client = {
    customers: {
      retrieve: opts.retrieve ?? (async () => ({ id: "unused" })),
      create: async () => {
        creates += 1;
        return { id: opts.createdId ?? "cus_new" };
      },
    },
  } as unknown as Stripe;
  return { client, persisted, createCount: () => creates };
}

describe("resolveStripeCustomerId", () => {
  it("keeps a stored customer the current key can resolve, writing nothing", async () => {
    const { client, persisted, createCount } = harness({
      retrieve: async () => ({ id: "cus_ok" }),
    });
    const persist = vi.fn(async (id: string, data: Record<string, unknown>) => {
      persisted.push([id, data]);
    });

    const result = await resolveStripeCustomerId(client, makeUser("cus_ok"), persist);

    expect(result).toEqual({ customerId: "cus_ok", replacedStaleCustomer: false });
    expect(createCount()).toBe(0);
    expect(persist).not.toHaveBeenCalled();
  });

  it("creates a first customer for a user who has none", async () => {
    const { client, persisted } = harness({ createdId: "cus_first" });
    const persist = vi.fn(async (id: string, data: Record<string, unknown>) => {
      persisted.push([id, data]);
    });

    const result = await resolveStripeCustomerId(client, makeUser(null), persist);

    expect(result).toEqual({ customerId: "cus_first", replacedStaleCustomer: false });
    // Nothing to clear — this user never had a subscription recorded.
    expect(persisted).toEqual([["user_1", { stripeCustomerId: "cus_first" }]]);
  });

  it("replaces a customer from another Stripe mode and clears its subscription", async () => {
    const { client, persisted } = harness({
      retrieve: async () => {
        throw resourceMissing();
      },
      createdId: "cus_live",
    });
    const persist = vi.fn(async (id: string, data: Record<string, unknown>) => {
      persisted.push([id, data]);
    });

    const result = await resolveStripeCustomerId(client, makeUser("cus_test_mode"), persist);

    expect(result).toEqual({ customerId: "cus_live", replacedStaleCustomer: true });
    expect(persisted).toEqual([
      [
        "user_1",
        // The subscription belonged to the unreachable customer. Left in
        // place it would block checkout against a subscription this key
        // can never load.
        { stripeCustomerId: "cus_live", stripeSubscriptionId: null, stripeSubscriptionStatus: null },
      ],
    ]);
  });

  it("recognises resource_missing reported only on `raw`", async () => {
    const bare = new Error("No such customer") as Error & { raw: { code: string } };
    bare.raw = { code: "resource_missing" };
    const { client, createCount } = harness({
      retrieve: async () => {
        throw bare;
      },
    });

    const result = await resolveStripeCustomerId(client, makeUser("cus_stale"), async () => undefined);

    expect(result.replacedStaleCustomer).toBe(true);
    expect(createCount()).toBe(1);
  });

  it("replaces a deleted customer, which resolves but cannot open a portal", async () => {
    const { client, createCount } = harness({
      retrieve: async () => ({ id: "cus_gone", deleted: true }),
      createdId: "cus_fresh",
    });

    const result = await resolveStripeCustomerId(client, makeUser("cus_gone"), async () => undefined);

    expect(result).toEqual({ customerId: "cus_fresh", replacedStaleCustomer: true });
    expect(createCount()).toBe(1);
  });

  it("propagates a non-resource_missing error instead of minting a duplicate customer", async () => {
    const authError = new Error("Invalid API Key provided") as Error & { code: string };
    authError.code = "api_key_invalid";
    const { client, createCount } = harness({
      retrieve: async () => {
        throw authError;
      },
    });
    const persist = vi.fn();

    await expect(resolveStripeCustomerId(client, makeUser("cus_real"), persist)).rejects.toThrow(
      "Invalid API Key provided",
    );
    // The decisive assertion: a transient or auth failure must never be read
    // as "this customer is gone". Doing so would create a fresh customer on
    // every blip and detach people from their real billing history.
    expect(createCount()).toBe(0);
    expect(persist).not.toHaveBeenCalled();
  });
});
