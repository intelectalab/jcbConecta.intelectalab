import { AlertTriangle, ArrowRight, Bell, Check, Info, Loader2, X } from 'lucide-react'
import toast, { resolveValue, Toaster } from 'react-hot-toast'
import { useNavigate } from '@/navegacion'

const TIPOS = {
  success: ['Listo', Check, 'bg-exito text-white', 'text-exito'],
  error: ['No se pudo completar', AlertTriangle, 'bg-peligro text-white', 'text-peligro'],
  loading: ['Un momento', Loader2, 'bg-info text-white', 'text-info'],
  novedad: ['Novedad', Bell, 'bg-acento text-acento-texto', 'text-acento-fuerte'],
  blank: ['Para tener en cuenta', Info, 'bg-info text-white', 'text-info'],
}

/**
 * Avisos de toda la aplicación: qué pasó, el detalle y, si corresponde, a dónde ir.
 * Se usan como siempre: toast.success(texto), toast.error(texto) o avisarNovedad(texto, enlace).
 */
export default function Avisos() {
  const navegar = useNavigate()
  return (
    <Toaster position="top-right" gutter={10} toastOptions={{ duration: 5000, error: { duration: 7000 } }}>
      {(t) => {
        const [titulo, Icono, sello, hilo] = TIPOS[t.novedad ? 'novedad' : t.type] ?? TIPOS.blank
        return (
          <div className="aviso w-[min(23rem,calc(100vw-2rem))] overflow-hidden rounded-tarjeta border border-borde bg-superficie text-texto shadow-xl" data-visible={t.visible} style={{ '--dura': `${t.duration ?? 5000}ms` }} {...t.ariaProps}>
            <div className="flex items-start gap-3 p-3.5">
              <span className={`late grid size-9 shrink-0 place-items-center rounded-full ${sello}`}><Icono className={`size-5 ${t.type === 'loading' ? 'animate-spin' : ''}`} aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold">{titulo}</div>
                <div className="text-sm text-texto-suave">{resolveValue(t.message, t)}</div>
                {t.enlace && (
                  <button type="button" onClick={() => { toast.dismiss(t.id); navegar(t.enlace) }} className="mt-1.5 inline-flex items-center gap-1 text-sm font-semibold text-acento-fuerte hover:underline">Ver ahora<ArrowRight className="size-4" aria-hidden /></button>
                )}
              </div>
              <button type="button" onClick={() => toast.dismiss(t.id)} aria-label="Cerrar aviso" className="-m-1 rounded-control p-1 text-texto-suave hover:bg-superficie-alt"><X className="size-4" /></button>
            </div>
            {t.duration !== Infinity && <div className={`hilo aviso-tiempo ${hilo}`} aria-hidden />}
          </div>
        )
      }}
    </Toaster>
  )
}
