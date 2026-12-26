import { Suspense } from 'react'
import type { Metadata } from 'next'
import Vista from './vista'

export const metadata: Metadata = { title: 'Crear cuenta' }

export default function Pagina() {
  return <Suspense><Vista /></Suspense>
}
