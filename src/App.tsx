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

import NotFound from "./pages/NotFound.tsx";
import HumanProofHome from "./pages/HumanProofHome.tsx";

const queryClient = new QueryClient();

const P = ({ children }: { children: React.ReactNode }) => (
  <ProtectedRoute>{children}</ProtectedRoute>
);

const LoginRedirect = () => <Navigate to="/" replace />;

const App = () => {
  return (
    <>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <ScrollToTop />
            <GlobalVerificationProvider>
              <Routes>
                <Route path="/" element={<HumanProofHome />} />
                {/* All other routes archived — redirect to home */}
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

const App = () => {
  return (
    <>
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
