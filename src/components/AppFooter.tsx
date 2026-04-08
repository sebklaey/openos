import { useNavigate } from "react-router-dom";

const AppFooter = () => {
  const navigate = useNavigate();

  return (
    <footer className="fixed bottom-0 left-0 right-0 glass border-t border-border/50 py-2.5 text-center font-mono text-[9px] tracking-widest text-muted-foreground z-50">
      <div className="flex items-center justify-center gap-3 flex-wrap">
        <span>© 2026 OpenOS Protocol by Sebastian Kläy · SEBKLAEY mint hash Agency · Bern, Switzerland</span>
        <span className="hidden sm:inline">·</span>
        <div className="flex items-center gap-2">
          <button onClick={() => navigate("/privacy")} className="hover:text-foreground transition-colors underline-offset-2 hover:underline">Privacy</button>
          <span>·</span>
          <button onClick={() => navigate("/terms")} className="hover:text-foreground transition-colors underline-offset-2 hover:underline">Terms</button>
          <span>·</span>
          <button onClick={() => navigate("/refund")} className="hover:text-foreground transition-colors underline-offset-2 hover:underline">Refund</button>
        </div>
      </div>
    </footer>
  );
};

export default AppFooter;
