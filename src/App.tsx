import AccountDashboard from './pages/AccountDashboard'
import { Navigate, Route, Routes } from 'react-router'
import Home from './pages/Home'
import ProductApp from './pages/ProductApp'
import OAuthConsent from './pages/OAuthConsent'
import LoginAuthorize from './pages/LoginAuthorize'
import DevelopersLogin from './pages/DevelopersLogin'
import DeviceLink from './pages/DeviceLink'
import PageMetadata from './components/PageMetadata'
import CookieConsent from './components/CookieConsent'

export default function App() {
  return (
    <>
    <PageMetadata />
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/app" element={<ProductApp />} />
      <Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />
      <Route path="/auth/authorize" element={<LoginAuthorize />} />
      <Route path="/account" element={<AccountDashboard />} />
      <Route path="/devices/link" element={<DeviceLink />} />
      <Route path="/developers/login" element={<DevelopersLogin />} />
      <Route path="/overview" element={<Navigate to="/" replace />} />
      {/* Legacy GitHub Pages addresses (/EDNA/…) always land on the homepage. */}
      <Route path="/EDNA/*" element={<Navigate to="/" replace />} />
      {/* Unknown routes fall back to the homepage instead of a blank page. */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    <CookieConsent />
    </>
  )
}
