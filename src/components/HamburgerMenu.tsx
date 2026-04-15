import { useState } from "react";
import { useNavigate } from "react-router-dom";


const menuItems = [
  { label: "Identity", path: "/identity", icon: "◈" },
  { label: "Wallet", path: "/wallet", icon: "💼" },
  { label: "Infrastructure", path: "/enterprise", icon: "🔧" },
  { label: "Developer", path: "/developer", icon: "⌨️" },
  { label: "Docs", path: "/docs", icon: "📄" },
  { label: "Stats", path: "/stats", icon: "📊" },
  { label: "Human Proof", path: "/human", icon: "✦" },
  { label: "Patent", path: "/patent", icon: "📜" },
  { label: "Recovery", path: "/recovery", icon: "🔑" },
];

function downloadExtension() {
  fetch("/openos-wallet-extension.zip")
    .then((res) => {
      if (!res.ok) throw new Error("Download failed");
      return res.blob();
    })
    .then((blob) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "openos-wallet-extension.zip";
      a.click();
      URL.revokeObjectURL(a.href);
    })
    .catch(() => alert("Download fehlgeschlagen"));
}

export default function HamburgerMenu() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex flex-col gap-[3px] p-2 rounded-xl border border-border/60 transition-all hover:bg-secondary/50 active:scale-95"
        aria-label="Menu"
      >
        <span className={`block w-4 h-[1.5px] bg-foreground transition-all duration-200 ${open ? "rotate-45 translate-y-[4.5px]" : ""}`} />
        <span className={`block w-4 h-[1.5px] bg-foreground transition-all duration-200 ${open ? "opacity-0" : ""}`} />
        <span className={`block w-4 h-[1.5px] bg-foreground transition-all duration-200 ${open ? "-rotate-45 -translate-y-[4.5px]" : ""}`} />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-2 z-50 min-w-[180px] rounded-xl border border-border/60 bg-card shadow-lg overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
            <div className="p-1">
              {menuItems.map((item) => (
                <button
                  key={item.path}
                  onClick={() => { navigate(item.path); setOpen(false); }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-sm font-medium text-foreground hover:bg-secondary/60 transition-colors"
                >
                  <span className="text-xs">{item.icon}</span>
                  {item.label}
                </button>
              ))}
              <div className="border-t border-border/40 my-1" />
              <button
                onClick={() => { downloadExtension(); setOpen(false); }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-sm font-medium text-foreground hover:bg-secondary/60 transition-colors"
              >
                <span className="text-xs">🧩</span>
                Browser Wallet Plugin
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
