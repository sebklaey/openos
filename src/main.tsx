import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { HelmetProvider } from 'react-helmet-async'
import './index.css'
import App from './App.tsx'
import { isLegacyEdnaPath } from './lib/legacy-redirect.ts'
import { initI18n } from './lib/i18n.ts'
import { ja } from './lib/i18n-ja.ts'
import { zh } from './lib/i18n-zh.ts'
import { hi } from './lib/i18n-hi.ts'
import { ja2 } from './lib/i18n-ja2.ts'
import { zh2 } from './lib/i18n-zh2.ts'
import { hi2 } from './lib/i18n-hi2.ts'

// Auto-translate the whole UI into the user's language (ja / zh / hi / de).
initI18n({ ja: { ...ja, ...ja2 }, zh: { ...zh, ...zh2 }, hi: { ...hi, ...hi2 } })

// Derive the router basename from where this module is actually served
// (e.g. /EDNA/ on GitHub Pages, / locally) so client-side routes match.
const moduleSrc = document.querySelector('script[type="module"]')?.getAttribute('src') ?? '/'
const modulePath = new URL(moduleSrc, window.location.href).pathname
// Only the app's own entry script (…/src/main.tsx or …/assets/<hash>.js) reveals where
// the app is hosted (e.g. /EDNA/ on GitHub Pages). Any other module script — a dev
// tool's injected preamble, for example — must not be mistaken for the app entry.
const isAppEntry = /\/(src|assets)\/[^/]*$/.test(modulePath)
const basename = isAppEntry ? modulePath.replace(/(src|assets)\/[^/]*$/, '') : '/'

// Legacy GitHub Pages addresses (/EDNA/…) always open the homepage.
if (isLegacyEdnaPath(window.location.pathname)) {
  window.location.replace('/')
}

const root = document.getElementById('root')
if (!root) throw new Error('Application root is missing')
createRoot(root).render(
  <StrictMode>
    <HelmetProvider>
    <BrowserRouter basename={basename}>
      <App />
    </BrowserRouter>
    </HelmetProvider>
  </StrictMode>,
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}
