import { Navigate, Route, Routes } from 'react-router'
import Home from './pages/Home'
import ProductApp from './pages/ProductApp'
import PageMetadata from './components/PageMetadata'

export default function App() {
  return (
    <>
    <PageMetadata />
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/app" element={<ProductApp />} />
      <Route path="/overview" element={<Navigate to="/" replace />} />
    </Routes>
    </>
  )
}
