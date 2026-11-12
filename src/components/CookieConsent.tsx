import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { needsAnswer, onConsentChange, readChoice, saveChoices, type Purpose } from "@/lib/consent";
import { reportPageView } from "@/lib/google-ads";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

const PURPOSES: Purpose[] = ["analytics", "advertising"];

export function openCookieSettings() {
  window.dispatchEvent(new Event("openos:cookie-settings"));
}

export default function CookieConsent() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [advertising, setAdvertising] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const gpc = typeof navigator !== "undefined" && (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;

  useEffect(() => {
    needsAnswer(PURPOSES).then((n) => n && setOpen(true));
    const show = () => {
      setAnalytics(readChoice("analytics") === "granted");
      setAdvertising(readChoice("advertising") === "granted");
      setSettings(true);
      setOpen(true);
    };
    window.addEventListener("openos:cookie-settings", show);
    return () => window.removeEventListener("openos:cookie-settings", show);
  }, []);

  useEffect(() => {
    reportPageView(pathname);
    return onConsentChange(() => reportPageView(pathname));
  }, [pathname]);

  useEffect(() => {
    if (open) panelRef.current?.focus();
  }, [open, settings]);

  if (!open) return null;
  const close = () => { setOpen(false); setSettings(false); };
  const all = (c: "granted" | "denied") => { saveChoices({ analytics: c, advertising: c }); close(); };

  return (
    <div
      ref={panelRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="false"
      aria-label="Cookie settings"
      className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-xl rounded-xl border border-border bg-card p-5 text-card-foreground shadow-lg outline-none"
    >
      <p className="font-display text-sm font-bold">Privacy choices</p>
      <p className="mt-2 text-sm text-muted-foreground">
        We count visits without cookies. If you accept, we also measure clicks, and advertising cookies help us see which ads bring visitors.{" "}
        <a href="/#privacy" className="underline">Privacy</a>
      </p>
      {settings && (
        <div className="mt-4 space-y-3 text-sm">
          {gpc && <p className="text-muted-foreground">Your browser's privacy signal applies, so optional tracking stays off.</p>}
          <div className="flex items-center justify-between"><span>Necessary</span><span className="text-muted-foreground">Always on</span></div>
          <label className="flex items-center justify-between gap-3"><span>Analytics (Google Tag, consent-gated)</span><Switch checked={analytics && !gpc} disabled={gpc} onCheckedChange={setAnalytics} /></label>
          <label className="flex items-center justify-between gap-3"><span>Advertising, provided by Google</span><Switch checked={advertising && !gpc} disabled={gpc} onCheckedChange={setAdvertising} /></label>
          <Button className="w-full" onClick={() => { saveChoices({ analytics: analytics ? "granted" : "denied", advertising: advertising ? "granted" : "denied" }); close(); }}>Save choices</Button>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button className="flex-1" onClick={() => all("granted")}>Accept all</Button>
        <Button className="flex-1" onClick={() => all("denied")}>Reject all</Button>
        {!settings && <Button variant="ghost" onClick={() => { setAnalytics(false); setAdvertising(false); setSettings(true); }}>Cookie settings</Button>}
      </div>
    </div>
  );
}
