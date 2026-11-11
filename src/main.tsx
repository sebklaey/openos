import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { HelmetProvider } from 'react-helmet-async'
import './index.css'
import App from './App.tsx'

// Derive the router basename from where this module is actually served
// (e.g. /EDNA/ on GitHub Pages, / locally) so client-side routes match.
const moduleSrc = document.querySelector('script[type="module"]')?.getAttribute('src') ?? '/'
const basename = new URL(moduleSrc, window.location.href).pathname.replace(/assets\/[^/]*$/, '')

// Legacy GitHub Pages addresses (/EDNA/…) always open the homepage.
if (/^\/EDNA(\/|$)/i.test(window.location.pathname)) {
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
    navigator.serviceWorker.register('./sw.js').catch(() => {})
  })
}
