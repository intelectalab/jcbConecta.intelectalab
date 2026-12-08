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
      <div className="h-1.5 overflow-hidden rounded-full bg-superficie-alt" role="progressbar" aria-valuemin={0} aria-valuemax={6} aria-valuenow={hito} aria-label="Avance de hitos">
        <div className="h-full rounded-full bg-primario" style={{ width: `${(hito / 6) * 100}%` }} />
      </div>
      <div className="mt-1 text-xs text-texto-suave">{hito}/6{etapa ? ` · ${etapa}` : ''}</div>
    </div>
  )
}
