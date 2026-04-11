import { Navigate } from "react-router-dom";
import { useGlobalVerification } from "@/components/GlobalVerification";

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const ctx = useGlobalVerification();
  
  // Not recognized → redirect to login (EDNA scanning page)
  if (!ctx?.isRecognized) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}
