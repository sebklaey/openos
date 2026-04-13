/**
 * PageLayout — Unified full-width header (HamburgerMenu + ThemeToggle) and AppFooter for all pages.
 */
import { useNavigate } from "react-router-dom";
import HamburgerMenu from "@/components/HamburgerMenu";
import ThemeToggle from "@/components/ThemeToggle";
import AppFooter from "@/components/AppFooter";

interface PageLayoutProps {
  title: string;
  children: React.ReactNode;
  /** Hide back button (e.g. on landing page) */
  hideBack?: boolean;
  /** Custom subtitle shown under the title */
  subtitle?: string;
  /** Max width class for content area, default "max-w-5xl" */
  maxWidth?: string;
}

export default function PageLayout({ title, children, hideBack, subtitle, maxWidth = "max-w-5xl" }: PageLayoutProps) {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Unified Header — FULL WIDTH */}
      <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/80 backdrop-blur-xl">
        <div className="w-full max-w-[1920px] mx-auto flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            {!hideBack && (
              <button onClick={() => navigate("/")} className="text-xs font-medium px-2.5 py-1.5 rounded-xl border border-border/60 hover:bg-muted/50 active:scale-95 transition-all">
                ← Home
              </button>
            )}
            <div>
              <h1 className="text-sm font-bold tracking-wide text-foreground">{title}</h1>
              {subtitle && <p className="text-[9px] font-mono text-muted-foreground tracking-widest uppercase">{subtitle}</p>}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <HamburgerMenu />
            <ThemeToggle />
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
