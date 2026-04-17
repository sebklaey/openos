import { useState, useCallback } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { GlobalVerificationProvider, useGlobalVerification } from "@/components/GlobalVerification";
import ProtectedRoute from "@/components/ProtectedRoute";
import FarcasterSplash from "@/components/FarcasterSplash";
import ScrollToTop from "@/components/ScrollToTop";

import Index from "./pages/Index.tsx";
import NotFound from "./pages/NotFound.tsx";
import Embed from "./pages/Embed.tsx";
import HashChainExplorer from "./pages/HashChainExplorer.tsx";
import EasterEggs from "./pages/EasterEggs.tsx";
import Documentation from "./pages/Documentation.tsx";
import Enterprise from "./pages/Enterprise.tsx";
import Privacy from "./pages/Privacy.tsx";
import Terms from "./pages/Terms.tsx";
import Refund from "./pages/Refund.tsx";
import Patent from "./pages/Patent.tsx";
import Stats from "./pages/Stats.tsx";

import Dashboard from "./pages/Dashboard.tsx";
import Verify from "./pages/Verify.tsx";
import Admin from "./pages/Admin.tsx";
import HumanProof from "./pages/HumanProof.tsx";
import ContractDeployer from "./pages/ContractDeployer.tsx";
import Web4Hub from "./pages/Web4Hub.tsx";
import Recovery from "./pages/Recovery.tsx";
import Docs from "./pages/Docs.tsx";
import Wallet from "./pages/Wallet.tsx";
import HumanProofHome from "./pages/HumanProofHome.tsx";

const queryClient = new QueryClient();

const P = ({ children }: { children: React.ReactNode }) => (
  <ProtectedRoute>{children}</ProtectedRoute>
);

const LoginRedirect = () => {
  const verification = useGlobalVerification();

  return <Navigate to={verification?.isRecognized ? "/dashboard" : "/developer"} replace />;
};

const App = () => {
  const [showSplash, setShowSplash] = useState(true);
  const hideSplash = useCallback(() => setShowSplash(false), []);

  return (
    <>
      {showSplash && <FarcasterSplash onComplete={hideSplash} />}
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <ScrollToTop />
            <GlobalVerificationProvider>
              <Routes>
                {/* Public pages */}
                <Route path="/login" element={<LoginRedirect />} />
                <Route path="/verify" element={<Verify />} />
                <Route path="/recovery" element={<Recovery />} />

                {/* All pages public — no forced login */}
                <Route path="/" element={<HumanProofHome />} />
                <Route path="/identity" element={<Index />} />
                <Route path="/embed" element={<Embed />} />
                <Route path="/chain" element={<HashChainExplorer />} />
                <Route path="/easter-eggs" element={<EasterEggs />} />
                <Route path="/docs" element={<Documentation />} />
                <Route path="/developer" element={<Docs />} />
                <Route path="/enterprise" element={<Enterprise />} />
                <Route path="/privacy" element={<Privacy />} />
                <Route path="/terms" element={<Terms />} />
                <Route path="/refund" element={<Refund />} />
                <Route path="/patent" element={<Patent />} />
                <Route path="/stats" element={<Stats />} />
                
                <Route path="/dashboard" element={<P><Dashboard /></P>} />
                <Route path="/admin" element={<P><Admin /></P>} />
                <Route path="/human" element={<HumanProof />} />
                <Route path="/contracts" element={<ContractDeployer />} />
                <Route path="/exchange" element={<Web4Hub />} />
                <Route path="/hub" element={<Web4Hub />} />
                <Route path="/wallet" element={<ProtectedRoute><Wallet /></ProtectedRoute>} />

                {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                <Route path="*" element={<NotFound />} />
              </Routes>
            </GlobalVerificationProvider>
          </BrowserRouter>
        </TooltipProvider>
      </QueryClientProvider>
    </>
  );
};

export default App;
