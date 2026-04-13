import { Navigate } from "react-router-dom";
import { useGlobalVerification } from "@/components/GlobalVerification";
import { getDeviceGenesisLock } from "@/lib/hardware-dna";

const WAIT_PHASES = new Set([
  "initializing", "scanning", "verification-required", "genesis-pending", "genesis-verified", "anchoring",
]);

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const ctx = useGlobalVerification();
  const phase = ctx?.chain.phase;

  // Already recognized → allow immediately
  if (ctx?.isRecognized) {
    return <>{children}</>;
  }

  // Still loading / verifying → wait (don't redirect yet)
  if (!ctx || (phase && WAIT_PHASES.has(phase))) {
    return null;
  }

  // Device has a genesis lock → background auth is likely still working, wait
  if (getDeviceGenesisLock()) {
    return null;
  }

  // Truly unrecognized, no genesis lock → send back to public developer page
  return <Navigate to="/developer" replace />;
}
