import { useState, useEffect } from "react";
import { Navigate } from "react-router-dom";
import { useGlobalVerification } from "@/components/GlobalVerification";
import { getDeviceGenesisLock } from "@/lib/hardware-dna";
import { supabase } from "@/integrations/supabase/client";

const WAIT_PHASES = new Set([
  "initializing", "scanning", "verification-required", "genesis-pending", "genesis-verified", "anchoring",
]);

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const ctx = useGlobalVerification();
  const phase = ctx?.chain.phase;
  const [supabaseUser, setSupabaseUser] = useState<any | null | undefined>(undefined);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => setSupabaseUser(user));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      setSupabaseUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  // Supabase auth user → allow immediately
  if (supabaseUser) {
    return <>{children}</>;
  }

  // Already recognized via EDNA → allow immediately
  if (ctx?.isRecognized) {
    return <>{children}</>;
  }

  // Still loading supabase auth
  if (supabaseUser === undefined) {
    return null;
  }

  // Still loading / verifying EDNA → wait (don't redirect yet)
  if (!ctx || (phase && WAIT_PHASES.has(phase))) {
    return null;
  }

  // Device has a genesis lock → background auth is likely still working, wait
  if (getDeviceGenesisLock()) {
    return null;
  }

  // Truly unrecognized, no auth → send to developer page
  return <Navigate to="/developer" replace />;
}
