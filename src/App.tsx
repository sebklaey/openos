import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Index from "./pages/Index.tsx";
import Wallet from "./pages/Wallet.tsx";
import NotFound from "./pages/NotFound.tsx";
import Embed from "./pages/Embed.tsx";
import HashChainExplorer from "./pages/HashChainExplorer.tsx";
import EasterEggs from "./pages/EasterEggs.tsx";
import Documentation from "./pages/Documentation.tsx";
import Enterprise from "./pages/Enterprise.tsx";
import EnterpriseAccount from "./pages/EnterpriseAccount.tsx";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/wallet" element={<Wallet />} />
          <Route path="/embed" element={<Embed />} />
          <Route path="/chain" element={<HashChainExplorer />} />
          <Route path="/easter-eggs" element={<EasterEggs />} />
          <Route path="/docs" element={<Documentation />} />
          <Route path="/enterprise" element={<Enterprise />} />
          <Route path="/enterprise/account" element={<EnterpriseAccount />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
