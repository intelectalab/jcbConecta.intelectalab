import { Suspense } from 'react'
import type { Metadata } from 'next'
import Vista from './vista'

export const metadata: Metadata = { title: 'Crear contraseña', robots: { index: false } }

export default function Pagina() {
  return <Suspense><Vista /></Suspense>
}
