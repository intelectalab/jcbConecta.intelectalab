import { lazy, Suspense } from 'react'
import { Toaster } from 'react-hot-toast'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import AreaPrivada from './components/AreaPrivada'
import ProtectedRoute from './components/ProtectedRoute'
import { AuthProvider } from './context/AuthContext'
import { MarcaProvider } from './context/MarcaContext'
import { CONTROLES_DISENO } from './utils/marca'
import Ingresar from './views/auth/Ingresar'
import Registro from './views/auth/Registro'
import Restablecer from './views/auth/Restablecer'
import EliminarCuentaInfo from './views/publico/EliminarCuentaInfo'
import PagarMembresia from './views/publico/PagarMembresia'
import Privacidad from './views/publico/Privacidad'

// Temporal: panel de diseño del servidor de desarrollo (ver src/desarrollo). No entra en el build si la variable no está.
const ControlesDiseno = CONTROLES_DISENO ? lazy(() => import('./desarrollo/ControlesDiseno')) : null

export default function App() {
  return (
    <MarcaProvider>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/ingresar" element={<Ingresar />} />
            <Route path="/restablecer" element={<Restablecer />} />
            <Route path="/registro" element={<Registro />} />
            <Route path="/privacidad" element={<Privacidad />} />
            <Route path="/eliminar-cuenta" element={<EliminarCuentaInfo />} />
            <Route path="/pagar/:token" element={<PagarMembresia />} />
            <Route path="/*" element={<ProtectedRoute><AreaPrivada /></ProtectedRoute>} />
          </Routes>
          <Toaster position="top-right" toastOptions={{ duration: 4000 }} />
        </AuthProvider>
      </BrowserRouter>
      {ControlesDiseno && <Suspense fallback={null}><ControlesDiseno /></Suspense>}
    </MarcaProvider>
  )
}
