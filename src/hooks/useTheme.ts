import { useEffect, useCallback } from "react";

export type Theme = "dark";

/**
 * Theme is locked to dark (RFC paper look). Toggle is a no-op kept for backwards compat.
 */
export function useTheme() {
  useEffect(() => {
    document.documentElement.classList.remove("light");
    try { localStorage.removeItem("heartbloom-theme"); } catch {}
  }, []);

  const toggle = useCallback(() => {
    // disabled — single theme only
  }, []);

  return { theme: "dark" as Theme, toggle };
}
