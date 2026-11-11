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
    ? 'Run human sensing, follow EDNA ID Account Login with your handle and three consecutive 100% pattern matches, and manage usage credits or annual licenses.'
    : 'OpenOS EDNA Engine: on-device human sensing for AI, EDNA ID Account Login with a handle and three consecutive 100% pattern matches, plus MCP/API/SDK integration.'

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