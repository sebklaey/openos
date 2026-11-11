/**
 * Legacy GitHub Pages addresses (…/EDNA/…) must always open the homepage.
 * The app used to be hosted under /EDNA/, so old links still circulate.
 */
export function isLegacyEdnaPath(pathname: string): boolean {
  return /^\/EDNA(\/|$)/i.test(pathname)
}
