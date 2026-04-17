import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { GlobalVerificationProvider } from "@/components/GlobalVerification";
import ScrollToTop from "@/components/ScrollToTop";

import NotFound from "./pages/NotFound.tsx";
import HumanProofHome from "./pages/HumanProofHome.tsx";

const queryClient = new QueryClient();

const App = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <ScrollToTop />
          <GlobalVerificationProvider>
            <Routes>
              <Route path="/" element={<HumanProofHome />} />
              {/* All other routes archived for later */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </GlobalVerificationProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
