import '@fontsource-variable/archivo/wdth.css'
import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import Proveedores from '@/components/Proveedores'
import '@/index.css'
import '@/vida.css'

const nombre = process.env.NEXT_PUBLIC_APP_NAME ?? 'JCB CONECTA'

export const metadata: Metadata = {
  title: { default: nombre, template: `%s | ${nombre}` },
  description: 'Compras de Gamarra a Venezuela con fabricantes verificados y seguimiento de cada orden.',
  icons: { icon: '/favicon.png' },
}
export const viewport: Viewport = { themeColor: '#1b2430' }

export default function Raiz({ children }: { children: ReactNode }) {
  return <html lang="es"><body><Proveedores>{children}</Proveedores></body></html>
}
