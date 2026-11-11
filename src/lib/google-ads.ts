import { permitsOrdinaryAds, updateGoogleAdConsent } from "./ad-consent";

// Verified in Google Ads account OpenOS: tracking ID and "OpenOS page view" label.
export const GOOGLE_ADS_ID = "AW-18569306960";
export const PAGE_VIEW_SEND_TO = "AW-18569306960/3c0LCOndpLYdENDGxJZF";

/** Basic consent route: nothing loads or is sent until advertising is granted. */
export async function loadGoogleAds(): Promise<boolean> {
  const allowed = await permitsOrdinaryAds();
  if (!allowed) return false;
  window.dataLayer = window.dataLayer || [];
  window.gtag =
    window.gtag ||
    function () {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer.push(arguments);
    };
  updateGoogleAdConsent("granted");
  if (document.querySelector("script[data-google-ads]")) return true;
  window.gtag("set", "developer_id.dZjgwMW", true);
  window.gtag("js", new Date());
  window.gtag("config", GOOGLE_ADS_ID);
  const script = document.createElement("script");
  script.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(GOOGLE_ADS_ID);
  script.async = true;
  script.dataset["googleAds"] = "";
  document.head.appendChild(script);
  return true;
}

let lastPath = "";
/** Reports one page-view conversion per route change, only with advertising consent. */
export async function reportPageView(path: string): Promise<void> {
  if (path === lastPath) return;
  if (!(await loadGoogleAds())) return;
  lastPath = path;
  window.gtag?.("event", "conversion", { send_to: PAGE_VIEW_SEND_TO });
}
