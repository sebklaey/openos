import { Navigate, Route, Routes } from 'react-router'
import Home from './pages/Home'
import ProductApp from './pages/ProductApp'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<ProductApp />} />
      <Route path="/app" element={<Navigate to="/" replace />} />
      <Route path="/overview" element={<Home />} />
    </Routes>
  )
}
