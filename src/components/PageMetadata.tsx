import { Helmet } from 'react-helmet-async'
import { useLayoutEffect } from 'react'
import { useLocation } from 'react-router'

export default function PageMetadata() {
  useLayoutEffect(() => {
    // React 19 hoists Helmet tags rather than adopting the static fallback tags.
    // Remove only those marked fallbacks, leaving the no-JS HTML unchanged.
    document.head.querySelectorAll('meta[data-rh="true"]').forEach(tag => tag.remove())
  }, [])
  const { pathname } = useLocation()
  const isApp = pathname === '/app'
  const canonical = `https://openos.space${isApp ? '/app' : '/'}`
  const title = isApp
    ? 'OpenOS EDNA Engine — Human Sensoric · EDNA ID · Billing'
    : 'OpenOS EDNA Engine — On-device Human Sensing for AI'
  const description = isApp
    ? 'Run the EDNA sensor console, manage EDNA ID continuity, and purchase usage credits or annual licenses. Raw biometric processing stays on your device.'
    : 'On-device behavioral human sensing for AI providers. Explore 16 live signal channels, EDNA ID continuity and MCP/API/SDK integration; verify the engine yourself.'

  return (
    <Helmet>
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={canonical} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={canonical} />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
    </Helmet>
  )
}