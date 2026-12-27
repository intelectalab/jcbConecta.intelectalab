'use client'

import dynamic from 'next/dynamic'
import { Toaster } from 'react-hot-toast'
import { AuthProvider, useAuth } from '../context/AuthContext'
import { MarcaProvider } from '../context/MarcaContext'

const PanelDiseno = dynamic(() => import('./diseno/PanelDiseno'), { ssr: false })

/** El botón «Diseño» es solo de los administradores (D-52); la API también lo exige al publicar. */
function Diseno() {
  const { usuario } = useAuth()
  return usuario?.rol?.clave === 'administrador' ? <PanelDiseno /> : null
}

export default function Proveedores({ children }) {
  return (
    <MarcaProvider>
      <AuthProvider>
        {children}
        <Diseno />
        <Toaster position="top-right" toastOptions={{ duration: 4000 }} />
      </AuthProvider>
    </MarcaProvider>
  )
}
