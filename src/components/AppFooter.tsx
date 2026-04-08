import { useNavigate } from "react-router-dom";

const AppFooter = () => {
  const navigate = useNavigate();

  return (
    <footer className="fixed bottom-0 left-0 right-0 glass border-t border-border/50 py-2.5 text-center font-mono text-[9px] tracking-widest text-muted-foreground z-50">
      © 2026 OpenOS v0.1 · Human Identity Protocol · Base Chain · @sebklaey
    </footer>
  );
};

export default AppFooter;