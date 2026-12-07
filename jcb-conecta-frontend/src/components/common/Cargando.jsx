import { Loader2 } from 'lucide-react'

export default function Cargando({ texto = 'Cargando…' }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-sm text-texto-suave" role="status">
      <Loader2 className="size-4 animate-spin" aria-hidden /> {texto}
    </div>
  )
}
