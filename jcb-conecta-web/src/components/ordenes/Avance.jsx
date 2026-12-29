import { Factory, Flag, PackageCheck, ScanSearch, Truck, Wallet } from 'lucide-react'
import { fecha } from '../../utils/formato'
import Insignia from '../common/Insignia'

const TONO_RIESGO = { entregada: 'exito', reclamo: 'peligro', cancelada: 'neutro', anticipo: 'neutro', atrasada: 'peligro', riesgo: 'aviso', en_plazo: 'exito' }

/** Riesgo de la orden (la regla la calcula la API: RiesgoService). */
export function InsigniaRiesgo({ riesgo }) {
  return <Insignia tono={TONO_RIESGO[riesgo.tipo]}>{riesgo.etiqueta}</Insignia>
}

/** Avance de hitos TRADE PROTECT (0 a 6). */
export function BarraAvance({ hito, etapa, ancho = 'w-28' }) {
  return (
    <div className={ancho}>
      <div className="avance-pista h-1.5 overflow-hidden rounded-full" role="progressbar" aria-valuemin={0} aria-valuemax={6} aria-valuenow={hito} aria-label="Avance de hitos">
        <div className="crece h-full rounded-full bg-acento" style={{ width: `${(hito / 6) * 100}%` }} />
      </div>
      <div className="mt-1 text-xs text-texto-suave">{hito}/6{etapa ? ` · ${etapa}` : ''}</div>
    </div>
  )
}

const ICONO_HITO = { 1: Wallet, 2: Factory, 3: ScanSearch, 4: Truck, 5: PackageCheck, 6: Flag }

/** Recorrido de la orden: cada hito con su responsable y su fecha. Al tocar uno se ve su detalle. */
export function Recorrido({ hitos, hito, elegido, alElegir }) {
  const h = hitos.find((x) => x.numero === elegido) ?? hitos.find((x) => x.numero === hito + 1) ?? hitos.at(-1)
  return (
    <div>
      <ol className="grid grid-cols-3 gap-y-3 pb-1 pt-2 sm:flex sm:overflow-x-auto">
        {hitos.map((x, i) => {
          const Icono = ICONO_HITO[x.numero] ?? Flag
          const hecho = x.numero <= hito
          const actual = x.numero === hito + 1
          return (
            <li key={x.numero} className="relative min-w-0 sm:min-w-20 sm:flex-1" style={{ '--i': i }}>
              {i > 0 && <span className={`hilo absolute right-1/2 top-5 w-full ${i % 3 === 0 ? 'max-sm:hidden' : ''} ${hecho ? 'crece text-acento' : actual ? 'hilo-corre text-acento' : 'text-borde'}`} aria-hidden />}
              <button type="button" onClick={() => alElegir(x.numero)} aria-pressed={h?.numero === x.numero} className="group relative flex w-full flex-col items-center gap-1.5 px-1 text-center">
                <span className={`grid size-10 place-items-center rounded-full border-2 transition group-hover:scale-110 ${hecho ? 'border-acento bg-acento text-acento-texto' : actual ? 'pulso border-acento bg-superficie text-acento-fuerte' : 'border-borde bg-superficie text-texto-suave'}`}><Icono className="size-5" aria-hidden /></span>
                <span className={`text-xs leading-tight ${h?.numero === x.numero ? 'font-semibold underline decoration-acento decoration-2 underline-offset-4' : hecho || actual ? 'font-medium' : 'text-texto-suave'}`}>{x.nombre}</span>
              </button>
            </li>
          )
        })}
      </ol>
      {h && (
        <div key={h.numero} className="entra mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 rounded-control bg-superficie-alt px-4 py-3 text-sm">
          <b>{h.nombre}</b><span className="text-texto-suave">A cargo de: {h.responsable}</span>
          <span>{h.real ? `Se cumplió el ${fecha(h.real)}` : `Previsto para el ${fecha(h.plan)}`}</span>
          {h.desvio != null && (h.desvio > 0 || (h.real && h.desvio < 0)) && <span className={h.desvio > 0 ? 'text-peligro' : 'text-exito'}>{Math.abs(h.desvio)} {Math.abs(h.desvio) === 1 ? 'día' : 'días'} {h.desvio > 0 ? 'de atraso' : 'antes'}</span>}
        </div>
      )}
    </div>
  )
}
