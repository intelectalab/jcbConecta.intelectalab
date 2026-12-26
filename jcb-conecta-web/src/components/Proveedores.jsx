'use client'

import dynamic from 'next/dynamic'
import { Toaster } from 'react-hot-toast'
import { AuthProvider } from '../context/AuthContext'
import { MarcaProvider } from '../context/MarcaContext'

// Temporal: panel de diseño del servidor de desarrollo (ver src/desarrollo). No entra al compilar si la variable no está.
const ControlesDiseno = process.env.NEXT_PUBLIC_CONTROLES_DISENO === 'true' ? dynamic(() => import('../desarrollo/ControlesDiseno'), { ssr: false }) : null

export default function Proveedores({ children }) {
  return (
    <MarcaProvider>
      <AuthProvider>
        {children}
        <Toaster position="top-right" toastOptions={{ duration: 4000 }} />
      </AuthProvider>
      {ControlesDiseno && <ControlesDiseno />}
    </MarcaProvider>
  )
}
