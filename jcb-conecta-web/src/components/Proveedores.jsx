'use client'

import dynamic from 'next/dynamic'
import { AuthProvider, useAuth } from '../context/AuthContext'
import { MarcaProvider } from '../context/MarcaContext'
import Avisos from './vida/Avisos'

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
        <Avisos />
      </AuthProvider>
    </MarcaProvider>
  )
}
