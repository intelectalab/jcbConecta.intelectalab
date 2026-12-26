'use client'

import type { ReactNode } from 'react'
import AreaPrivada from '@/components/AreaPrivada'

export default function Privada({ children }: { children: ReactNode }) {
  return <AreaPrivada>{children}</AreaPrivada>
}
