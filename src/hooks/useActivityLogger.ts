/**
 * useActivityLogger — React hook that initializes the activity logger
 * and provides logging functions for components.
 * 
 * Auto-initializes when a wallet address is available.
 * Logs page views, navigation, and provides logActivity for manual events.
 */
import { useEffect, useCallback, useRef } from "react";
import { useLocation } from "react-router-dom";
import {
  initActivityLogger,
  logActivity,
  isLoggerActive,
  getChainHead,
  getChainLength,
  forceFlush,
  type ActivityType,
} from "@/lib/activity-logger";

export function useActivityLogger(walletAddress: string | null | undefined) {
  const location = useLocation();
  const prevPath = useRef("");

  // Initialize logger when wallet is available
  useEffect(() => {
    if (walletAddress) {
      initActivityLogger(walletAddress);
    }
  }, [walletAddress]);

  // Log page views / navigation
  useEffect(() => {
    if (!isLoggerActive()) return;
    if (location.pathname === prevPath.current) return;
    
    const type: ActivityType = prevPath.current === "" ? "page_view" : "navigation";
    logActivity(type, {
      path: location.pathname,
      from: prevPath.current || "direct",
      search: location.search,
    });
    prevPath.current = location.pathname;
  }, [location.pathname]);

  // Log interactions (clicks, scrolls) — throttled
  useEffect(() => {
    if (!isLoggerActive()) return;

    let clickCount = 0;
    let lastLogTime = 0;

    const handleClick = (e: MouseEvent) => {
      clickCount++;
      const now = Date.now();
      // Log every 10 clicks or every 60 seconds
      if (clickCount >= 10 || now - lastLogTime > 60000) {
        const target = e.target as HTMLElement;
        logActivity("interaction", {
          clicks: clickCount,
          lastTarget: target.tagName + (target.className ? `.${target.className.split(" ")[0]}` : ""),
        });
        clickCount = 0;
        lastLogTime = now;
      }
    };

    window.addEventListener("click", handleClick, { passive: true });
    return () => window.removeEventListener("click", handleClick);
  }, [walletAddress]);

  const log = useCallback((type: ActivityType, data: Record<string, any> = {}) => {
    logActivity(type, data);
  }, []);

  return {
    log,
    isActive: isLoggerActive(),
    chainHead: getChainHead(),
    chainLength: getChainLength(),
    flush: forceFlush,
  };
}

// Re-export logActivity for direct use outside hooks
export { logActivity } from "@/lib/activity-logger";
