import { useNavigate } from "react-router-dom";

const AppFooter = () => {
  const navigate = useNavigate();

  return (
    <footer className="fixed bottom-0 left-0 right-0 glass border-t border-border/50 py-2.5 text-center font-mono text-[9px] tracking-widest text-muted-foreground z-50">
      © 2026 OpenOS v0.1 · Human Identity Protocol · Base Chain · @sebklaey
      <button
        onClick={() => navigate("/easter-eggs")}
        className="fixed bottom-3 right-3 z-[60] h-8 w-8 rounded-full bg-white shadow-lg flex items-center justify-center text-base hover:scale-110 active:scale-95 transition-transform"
        aria-label="Easter Eggs"
      >
        🥚
      </button>
    </footer>
  );
};

export default AppFooter;
