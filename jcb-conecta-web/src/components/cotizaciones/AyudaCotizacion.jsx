import { AlertTriangle, CheckCircle2, Info } from 'lucide-react'
import { consejosCotizacion } from '../../utils/ayudaCotizacion'
import { turnoCotizacion } from '../../utils/turnos'

const TONO = { bien: [CheckCircle2, 'text-exito'], ojo: [AlertTriangle, 'text-aviso'], dato: [Info, 'text-info'] }
const TITULO = { comprador: 'Antes de decidir', fabricante: 'Para responder bien', jcb: 'Lo que conviene revisar' }
const EN_ESPERA = 'Cómo va'

/** Lo que el sistema observa de la cotización para ayudar a quien la mira. */
export default function AyudaCotizacion({ q, ficha, rol }) {
  const lista = consejosCotizacion(q, ficha, rol)
  if (!lista.length) return null
  return (
    <section>
      <h3 className="mb-2 text-sm font-semibold">{rol === 'jcb' || turnoCotizacion(q)?.rol === rol ? TITULO[rol] : EN_ESPERA}</h3>
      <ul className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        {lista.map((c, i) => {
          const [Icono, color] = TONO[c.tono]
          return (
            <li key={c.titulo} className="entra flex items-start gap-2.5 text-sm" style={{ '--i': i }}>
              <Icono className={`mt-0.5 size-5 shrink-0 ${color}`} aria-hidden /><span><b className="block">{c.titulo}</b><span className="text-texto-suave">{c.texto}</span></span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
