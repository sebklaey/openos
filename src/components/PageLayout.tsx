/**
 * PageLayout — Unified full-width header (HamburgerMenu + ThemeToggle + login status) and AppFooter for all pages.
 */
import { useNavigate } from "react-router-dom";
import HamburgerMenu from "@/components/HamburgerMenu";
import ThemeToggle from "@/components/ThemeToggle";
import AppFooter from "@/components/AppFooter";
import RfcShell from "@/components/RfcShell";
import { useGlobalVerification } from "@/components/GlobalVerification";

if (typeof document !== "undefined") {
  document.documentElement.classList.add("dark");
  document.documentElement.classList.remove("light");
  try {
    localStorage.removeItem("heartbloom-theme");
  } catch {
    // ignore storage access issues
  }
}

interface PageLayoutProps {
  title: string;
  children: React.ReactNode;
  hideBack?: boolean;
  subtitle?: string;
  maxWidth?: string;
  hideMenu?: boolean;
  showChainButton?: boolean;
  backTo?: string;
  backLabel?: string;
}

export default function PageLayout({ title, children, hideBack, subtitle, maxWidth = "max-w-5xl", hideMenu, showChainButton, backTo = "/", backLabel = "← Home" }: PageLayoutProps) {
  const navigate = useNavigate();
  const gv = useGlobalVerification();
  const isRecognized = gv?.isRecognized;

  return (
    <div className="rfc-page min-h-screen bg-background flex flex-col">
      <RfcShell />
      {/* Unified Header — FULL WIDTH */}
      <header className="rfc-page-header sticky top-0 z-50 w-full border-b border-border/40 bg-background/80 backdrop-blur-xl">
        <div className="w-full max-w-[1920px] mx-auto flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            {!hideBack && (
              <button onClick={() => navigate(backTo)} className="text-xs font-medium px-2.5 py-1.5 rounded-xl border border-border/60 hover:bg-muted/50 active:scale-95 transition-all">
                {backLabel}
              </button>
            )}
            <div>
              <h1 className="text-sm font-bold tracking-wide text-foreground">{title}</h1>
              {subtitle && <p className="text-[9px] font-mono text-muted-foreground tracking-widest uppercase">{subtitle}</p>}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate("/live")}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border/60 hover:bg-muted/50 active:scale-95 transition-all"
              title="Live verified humans"
            >
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60" style={{ backgroundColor: "hsl(var(--bloom-pink))" }} />
                <span className="relative inline-flex h-2 w-2 rounded-full" style={{ backgroundColor: "hsl(var(--bloom-pink))" }} />
              </span>
              <span className="text-[10px] font-mono font-bold tracking-wider">LIVE</span>
            </button>
            {showChainButton && (
              <button
                onClick={() => navigate("/wallet")}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold text-[11px] active:scale-95 transition-all shadow-md"
                style={{
                  background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
                  color: "white",
                }}
                title="Open OSHASH chain & wallet"
              >
                <span>⛓</span>
                <span className="font-mono tracking-wider">CHAIN</span>
              </button>
            )}
            {/* Login status indicator */}
            {isRecognized && (
              <button
                onClick={() => navigate("/dashboard")}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-muted/50 transition-colors"
                title="Recognized — go to Dashboard"
              >
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-50" style={{ backgroundColor: "hsl(140, 70%, 45%)" }} />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full" style={{ backgroundColor: "hsl(140, 70%, 45%)" }} />
                </span>
                <span className="text-[10px] font-mono font-semibold hidden sm:inline" style={{ color: "hsl(140, 70%, 45%)" }}>
                  ◈ Recognized
                </span>
              </button>
            )}
            {!hideMenu && <HamburgerMenu />}
            {!hideMenu && <ThemeToggle />}
          </div>
        </div>
      </header>

      {/* Content */}
      <main className={`mx-auto w-full ${maxWidth} px-4 py-6 flex-1`}>
        {children}
      </main>

      {/* Unified Footer — FULL WIDTH */}
      <AppFooter />
    </div>
  );
}
