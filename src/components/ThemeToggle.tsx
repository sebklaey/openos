import { useTheme } from "@/hooks/useTheme";

export default function ThemeToggle() {
  const { theme, toggle } = useTheme();

  return (
    <button
      onClick={toggle}
      className="font-mono text-[10px] font-semibold px-2 py-1 rounded-xl border transition-all hover:opacity-80"
      style={{
        background: "hsl(var(--muted) / 0.5)",
        borderColor: "hsl(var(--border))",
        color: "hsl(var(--foreground))",
      }}
      title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
    >
      {theme === "dark" ? "☀️" : "🌙"}
    </button>
  );
}
