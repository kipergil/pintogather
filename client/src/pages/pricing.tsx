import { useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { useSearch } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { apiRequest } from "@/lib/queryClient";
import { getPricingTiers } from "@shared/pricing";
import { APP_NAME } from "@/lib/branding";
import { SupportBox } from "@/components/support-box";
import { Check, Loader2 } from "lucide-react";

const PRICING_TIERS = getPricingTiers(APP_NAME);

export default function Pricing() {
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const search = useSearch();

  useEffect(() => {
    const params = new URLSearchParams(search);
    const checkout = params.get("checkout");
    if (checkout === "success") {
      toast({ title: "You're subscribed!", description: "Your plan will update shortly.", variant: "success" });
    } else if (checkout === "cancelled") {
      toast({ title: "Checkout cancelled", description: "No charge was made." });
    }
  }, [search, toast]);

  const checkoutMutation = useMutation({
    mutationFn: async (tier: "basic" | "premium") => {
      const response = await apiRequest("POST", "/api/billing/checkout", { tier });
      return response.json() as Promise<{ url: string }>;
    },
    onSuccess: (data) => {
      window.location.href = data.url;
    },
    onError: (error: any) => {
      toast({
        title: "Couldn't start checkout",
        description: error.message || "Please try again",
        variant: "destructive",
      });
    },
  });

  const portalMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/billing/portal", {});
      return response.json() as Promise<{ url: string }>;
    },
    onSuccess: (data) => {
      window.location.href = data.url;
    },
    onError: (error: any) => {
      toast({
        title: "Couldn't open billing portal",
        description: error.message || "Please try again",
        variant: "destructive",
      });
    },
  });

  if (authLoading) {
    // Shaped like the real page rather than a spinner in the middle of an
    // empty screen: the layout doesn't jump when the plans arrive, and the
    // wait reads as "three plans loading" instead of "something is happening".
    return (
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8" aria-busy="true">
        <div className="text-center space-y-2">
          <Skeleton className="h-7 w-48 mx-auto" />
          <Skeleton className="h-5 w-80 max-w-full mx-auto" />
        </div>
        <div className="grid sm:grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => (
            <Card key={i} className="border-border">
              <CardContent className="p-6 space-y-4">
                <Skeleton className="h-6 w-24" />
                <Skeleton className="h-8 w-32" />
                <div className="space-y-2 pt-2">
                  {[0, 1, 2, 3].map((j) => (
                    <Skeleton key={j} className="h-4 w-full" />
                  ))}
                </div>
                <Skeleton className="h-10 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 animate-fade-in">
      <div className="text-center space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-foreground text-balance">Plans &amp; pricing</h1>
        <p className="text-muted-foreground">Upgrade for more collections, more items, and more AI-generated suggestions.</p>
        {user && user.userGroup !== "freemium" && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => portalMutation.mutate()}
            disabled={portalMutation.isPending}
            data-testid="button-manage-billing"
          >
            {portalMutation.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : null}
            Manage billing
          </Button>
        )}
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        {PRICING_TIERS.map((tier) => {
          const isCurrent = user?.userGroup === tier.id;
          // A user already on a paid plan switching tiers must go through the
          // billing portal (which updates/prorates their existing
          // subscription) rather than a fresh Checkout session — Checkout
          // always creates a brand-new subscription, which would double-bill
          // someone who already has one active.
          const hasActiveSubscription = !!user && user.userGroup !== "freemium";
          // Weight and colour mark the recommended tier, not extra height —
          // a taller middle column makes the three feature lists start at
          // different heights, which reads as broken rather than emphasised.
          const isRecommended = tier.id === "basic";
          return (
            <Card
              key={tier.id}
              className={
                isCurrent
                  ? "border-primary"
                  : isRecommended
                    ? "border-primary/60 ring-1 ring-primary/20 bg-primary/[0.03]"
                    : "border-border"
              }
            >
              <CardContent className="p-6 flex flex-col h-full">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <h2 className={`text-lg text-foreground ${isRecommended ? "font-bold" : "font-semibold"}`}>
                    {tier.name}
                  </h2>
                  {isCurrent ? (
                    <Badge variant="secondary" data-testid={`badge-current-plan-${tier.id}`}>Current plan</Badge>
                  ) : isRecommended ? (
                    <Badge className="bg-primary/10 text-primary hover:bg-primary/10" data-testid="badge-recommended">
                      Most popular
                    </Badge>
                  ) : null}
                </div>
                <p className="text-2xl font-bold text-foreground mb-4">{tier.priceLabel}</p>
                <ul className="space-y-2 mb-6 flex-1">
                  {tier.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2 text-sm text-muted-foreground">
                      <Check className="h-4 w-4 text-green-600 mt-0.5 shrink-0" />
                      {feature}
                    </li>
                  ))}
                </ul>
                {tier.checkoutTier && !isCurrent && hasActiveSubscription && (
                  <Button
                    className="w-full"
                    variant="outline"
                    onClick={() => portalMutation.mutate()}
                    disabled={portalMutation.isPending}
                    data-testid={`button-switch-${tier.id}`}
                  >
                    {portalMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Redirecting...
                      </>
                    ) : (
                      "Switch via billing portal"
                    )}
                  </Button>
                )}
                {tier.checkoutTier && !isCurrent && !hasActiveSubscription && (
                  <Button
                    className="w-full"
                    onClick={() => checkoutMutation.mutate(tier.checkoutTier!)}
                    disabled={!user || checkoutMutation.isPending}
                    data-testid={`button-upgrade-${tier.id}`}
                  >
                    {checkoutMutation.isPending && checkoutMutation.variables === tier.checkoutTier ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Redirecting...
                      </>
                    ) : (
                      `Upgrade to ${tier.name}`
                    )}
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Here on purpose: someone reading the plans is already weighing
          whether to put money behind this, and a one-off coffee is the
          answer for the many who won't want a subscription. */}
      <SupportBox
        title="Not ready for a plan?"
        description={`A one-off coffee helps just as much. ${APP_NAME} is built and run by one person, and support is what buys the time for the next feature.`}
      />
    </main>
  );
}
