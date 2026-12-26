import type { Metadata } from 'next'
import Vista from './vista'

export const metadata: Metadata = { title: 'Pagar membresía', robots: { index: false } }

export default function Pagina() {
  return <Vista />
}
