import { monto } from './formato'

/** Filas de los indicadores de la Fase 2 (D-22) para mostrarlos y exportarlos. */
export function filasFase2(f) {
  const c = f.cumplimiento
  return [
    ['Cumplimiento de plazos', c.pct === null ? 'Sin entregas' : `${c.pct} %`, `${c.a_tiempo} de ${c.entregadas} entregadas a tiempo (creación + plazo de la cotización)`],
    ['Reclamos abiertos', f.reclamos.abiertos, `${f.reclamos.vencidos} con plazo vencido`],
    ['Consolidados en curso', f.consolidados_en_curso, 'En preparación o en tránsito'],
    ['Modalidad A · Intermediación', f.modalidad.A.ordenes, `Valor ${monto(f.modalidad.A.valor)}`],
    ['Modalidad B · Trading', f.modalidad.B.ordenes, `Valor ${monto(f.modalidad.B.valor)}`],
    ['Cobros de membresía aprobados', f.cobros.membresia.cantidad, monto(f.cobros.membresia.monto)],
    ['Cobros de publicidad aprobados', f.cobros.publicidad.cantidad, monto(f.cobros.publicidad.monto)],
    ['Publicidad activa hoy', f.publicidad_activa, 'Espacios mostrándose'],
    ['Consultas al asistente', f.asistente.consultas, `${f.asistente.sin_respuesta} sin respuesta · ${f.asistente.derivadas} derivadas a un asesor`],
  ]
}
