import { useState, useCallback } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { GlobalVerificationProvider } from "@/components/GlobalVerification";
import ProtectedRoute from "@/components/ProtectedRoute";
import FarcasterSplash from "@/components/FarcasterSplash";

import Login from "./pages/Login.tsx";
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
import Stats from "./pages/Stats.tsx";
import Auth from "./pages/Auth.tsx";
import Dashboard from "./pages/Dashboard.tsx";
import Verify from "./pages/Verify.tsx";
import Admin from "./pages/Admin.tsx";
import HumanProof from "./pages/HumanProof.tsx";
import ContractDeployer from "./pages/ContractDeployer.tsx";
import Web4Hub from "./pages/Web4Hub.tsx";
import Recovery from "./pages/Recovery.tsx";
import Docs from "./pages/Docs.tsx";

const queryClient = new QueryClient();

const P = ({ children }: { children: React.ReactNode }) => (
  <ProtectedRoute>{children}</ProtectedRoute>
);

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
            <GlobalVerificationProvider>
              <Routes>
                {/* Public pages */}
                <Route path="/login" element={<Login />} />
                <Route path="/verify" element={<Verify />} />
                <Route path="/recovery" element={<Recovery />} />

                {/* All other routes require EDNA recognition */}
                <Route path="/" element={<P><Enterprise /></P>} />
                <Route path="/identity" element={<P><Index /></P>} />
                <Route path="/embed" element={<P><Embed /></P>} />
                <Route path="/chain" element={<P><HashChainExplorer /></P>} />
                <Route path="/easter-eggs" element={<P><EasterEggs /></P>} />
                <Route path="/docs" element={<P><Documentation /></P>} />
                <Route path="/developer" element={<Docs />} />
                <Route path="/enterprise" element={<P><Enterprise /></P>} />
                <Route path="/privacy" element={<P><Privacy /></P>} />
                <Route path="/terms" element={<P><Terms /></P>} />
                <Route path="/refund" element={<P><Refund /></P>} />
                <Route path="/stats" element={<P><Stats /></P>} />
                <Route path="/auth" element={<P><Auth /></P>} />
                <Route path="/dashboard" element={<P><Dashboard /></P>} />
                {/* /verify is public — see above */}
                <Route path="/admin" element={<P><Admin /></P>} />
                <Route path="/human" element={<P><HumanProof /></P>} />
                <Route path="/contracts" element={<P><ContractDeployer /></P>} />
                <Route path="/exchange" element={<P><Web4Hub /></P>} />
                <Route path="/hub" element={<P><Web4Hub /></P>} />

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
