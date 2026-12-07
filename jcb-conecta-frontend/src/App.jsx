import { Toaster } from 'react-hot-toast'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import AreaPrivada from './components/AreaPrivada'
import ProtectedRoute from './components/ProtectedRoute'
import { AuthProvider } from './context/AuthContext'
import Ingresar from './views/auth/Ingresar'
import Registro from './views/auth/Registro'
import Restablecer from './views/auth/Restablecer'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/ingresar" element={<Ingresar />} />
          <Route path="/restablecer" element={<Restablecer />} />
          <Route path="/registro" element={<Registro />} />
          <Route path="/*" element={<ProtectedRoute><AreaPrivada /></ProtectedRoute>} />
        </Routes>
        <Toaster position="top-right" toastOptions={{ duration: 4000 }} />
      </AuthProvider>
    </BrowserRouter>
  )
}
