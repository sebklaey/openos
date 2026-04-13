import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getPaddleEnvironment } from "@/lib/paddle";

export type SubscriptionTier = "free" | "starter" | "business" | "enterprise_growth" | "enterprise_scale" | "enterprise_unlimited";

const PRODUCT_TIER_MAP: Record<string, SubscriptionTier> = {
  starter_api: "starter",
  business_api: "business",
  enterprise_growth: "enterprise_growth",
  enterprise_scale: "enterprise_scale",
  enterprise_unlimited: "enterprise_unlimited",
};

const TIER_LIMITS: Record<SubscriptionTier, number> = {
  free: 1_000,
  starter: 10_000,
  business: 100_000,
  enterprise_growth: 1_000_000,
  enterprise_scale: 10_000_000,
  enterprise_unlimited: Infinity,
};

const TIER_LABELS: Record<SubscriptionTier, string> = {
  free: "Free Beta",
  starter: "Starter",
  business: "Business",
  enterprise_growth: "Enterprise Growth",
  enterprise_scale: "Enterprise Scale",
  enterprise_unlimited: "Enterprise Unlimited",
};

export function useSubscription() {
  const [loading, setLoading] = useState(true);
  const [isActive, setIsActive] = useState(false);
  const [tier, setTier] = useState<SubscriptionTier>("free");
  const [status, setStatus] = useState<string | null>(null);
  const [periodEnd, setPeriodEnd] = useState<string | null>(null);
  const [cancelAtPeriodEnd, setCancelAtPeriodEnd] = useState(false);
  const [productId, setProductId] = useState<string | null>(null);
  const [priceId, setPriceId] = useState<string | null>(null);

  const env = getPaddleEnvironment();

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      const { data } = await supabase
        .from("subscriptions")
        .select("*")
        .eq("user_id", user.id)
        .eq("environment", env)
        .maybeSingle();

      if (data) {
        const active = ["active", "trialing"].includes(data.status) &&
          (!data.current_period_end || new Date(data.current_period_end) > new Date());
        setIsActive(active);
        setStatus(data.status);
        setPeriodEnd(data.current_period_end);
        setCancelAtPeriodEnd(data.cancel_at_period_end ?? false);
        setProductId(data.product_id);
        setPriceId(data.price_id);
        setTier(PRODUCT_TIER_MAP[data.product_id] || "free");
      }
      setLoading(false);

      // Realtime updates
      channel = supabase
        .channel("subscription-updates")
        .on("postgres_changes", {
          event: "*",
          schema: "public",
          table: "subscriptions",
          filter: `user_id=eq.${user.id}`,
        }, (payload) => {
          const row = payload.new as any;
          if (row && row.environment === env) {
            const active = ["active", "trialing"].includes(row.status) &&
              (!row.current_period_end || new Date(row.current_period_end) > new Date());
            setIsActive(active);
            setStatus(row.status);
            setPeriodEnd(row.current_period_end);
            setCancelAtPeriodEnd(row.cancel_at_period_end ?? false);
            setProductId(row.product_id);
            setPriceId(row.price_id);
            setTier(PRODUCT_TIER_MAP[row.product_id] || "free");
          }
        })
        .subscribe();
    }

    load();
    return () => { channel?.unsubscribe(); };
  }, [env]);

  return {
    loading,
    isActive,
    tier,
    tierLabel: TIER_LABELS[tier],
    verificationLimit: TIER_LIMITS[tier],
    status,
    periodEnd,
    cancelAtPeriodEnd,
    productId,
    priceId,
  };
}
