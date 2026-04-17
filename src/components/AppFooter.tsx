import { useNavigate } from "react-router-dom";

const AppFooter = () => {
  const navigate = useNavigate();

  return (
    <footer className="fixed bottom-0 left-0 right-0 bg-background border-t border-border/40 py-2.5 text-center font-mono text-[9px] tracking-widest text-muted-foreground z-50">
      <div className="flex items-center justify-center gap-3 flex-wrap">
        <span>© 2026 OpenOS</span>
        <span className="hidden sm:inline">·</span>
        <div className="flex items-center gap-2">
          <button onClick={() => navigate("/privacy")} className="hover:text-foreground transition-colors underline-offset-2 hover:underline">Privacy</button>
          <span>·</span>
          <button onClick={() => navigate("/terms")} className="hover:text-foreground transition-colors underline-offset-2 hover:underline">Terms</button>
          <span>·</span>
          <button onClick={() => navigate("/refund")} className="hover:text-foreground transition-colors underline-offset-2 hover:underline">Refund</button>
          <span>·</span>
          <button onClick={() => navigate("/patent")} className="hover:text-foreground transition-colors underline-offset-2 hover:underline">Patent</button>
        </div>
      </div>
    </footer>
  );
};

export default AppFooter;
