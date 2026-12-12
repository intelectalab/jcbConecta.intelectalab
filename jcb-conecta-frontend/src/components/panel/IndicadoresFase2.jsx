import { Bot, Clock, Megaphone, ShieldAlert, Ship, Wallet } from 'lucide-react'
import { monto } from '../../utils/formato'
import TarjetaIndicador from '../common/TarjetaIndicador'

/** Tarjetas de los indicadores de la Fase 2 (Reportes y Centro de control). */
export default function IndicadoresFase2({ f }) {
  const c = f.cumplimiento
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      <TarjetaIndicador etiqueta="Cumplimiento de plazos" icono={Clock} valor={c.pct === null ? '—' : `${c.pct} %`}
        detalle={c.entregadas ? `${c.a_tiempo} de ${c.entregadas} entregadas a tiempo` : 'Sin entregas en el periodo'} pista="Entregadas hasta la fecha comprometida: creación de la orden + plazo de la cotización." />
      <TarjetaIndicador etiqueta="Reclamos abiertos" icono={ShieldAlert} valor={f.reclamos.abiertos} detalle={`${f.reclamos.vencidos} con plazo vencido`} />
      <TarjetaIndicador etiqueta="Consolidados en curso" icono={Ship} valor={f.consolidados_en_curso} detalle="En preparación o en tránsito" />
      <TarjetaIndicador etiqueta="Cobros aprobados" icono={Wallet} valor={monto(f.cobros.membresia.monto + f.cobros.publicidad.monto)}
        detalle={`${f.cobros.membresia.cantidad} de membresía · ${f.cobros.publicidad.cantidad} de publicidad`} />
      <TarjetaIndicador etiqueta="Publicidad activa" icono={Megaphone} valor={f.publicidad_activa} detalle="Espacios mostrándose hoy" />
      <TarjetaIndicador etiqueta="Asistente de ayuda" icono={Bot} valor={f.asistente.consultas}
        detalle={`${f.asistente.sin_respuesta} sin respuesta · ${f.asistente.derivadas} derivadas`} />
    </div>
  )
}
