import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { GlobalVerificationProvider } from "@/components/GlobalVerification";
import ScrollToTop from "@/components/ScrollToTop";

import NotFound from "./pages/NotFound.tsx";
import HumanProofHome from "./pages/HumanProofHome.tsx";
import Wallet from "./pages/Wallet.tsx";
import Privacy from "./pages/Privacy.tsx";
import Terms from "./pages/Terms.tsx";
import Refund from "./pages/Refund.tsx";
import Patent from "./pages/Patent.tsx";
import Docs from "./pages/Docs.tsx";
import Enterprise from "./pages/Enterprise.tsx";
import Dashboard from "./pages/Dashboard.tsx";
import VerifyEmbed from "./pages/VerifyEmbed.tsx";
import VerifyDemo from "./pages/VerifyDemo.tsx";
import Spec from "./pages/Spec.tsx";
import Live from "./pages/Live.tsx";
import RegisterPlatform from "./pages/RegisterPlatform.tsx";
import Check from "./pages/Check.tsx";

const queryClient = new QueryClient();

const App = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <ScrollToTop />
          <Routes>
            {/* Standalone client-side verify PWA — no provider, embeddable as iframe */}
            <Route
              path="/verify"
              element={<VerifyEmbed />}
            />
            <Route
              path="*"
              element={
                <GlobalVerificationProvider>
                  <Routes>
                    <Route path="/" element={<HumanProofHome />} />
                    <Route path="/wallet" element={<Wallet />} />
                    <Route path="/privacy" element={<Privacy />} />
                    <Route path="/terms" element={<Terms />} />
                    <Route path="/refund" element={<Refund />} />
                    <Route path="/patent" element={<Patent />} />
                    <Route path="/docs" element={<Docs />} />
                    <Route path="/enterprise" element={<Enterprise />} />
                    <Route path="/developer" element={<Docs />} />
                    <Route path="/developers" element={<Docs />} />
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/verify-demo" element={<VerifyDemo />} />
                    <Route path="/spec" element={<Spec />} />
                    <Route path="/live" element={<Live />} />
                    <Route path="/register" element={<RegisterPlatform />} />
                    <Route path="/check" element={<Check />} />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </GlobalVerificationProvider>
              }
            />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
