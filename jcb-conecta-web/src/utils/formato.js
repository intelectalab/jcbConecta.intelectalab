const zona = 'America/Lima'

export function fechaHora(valor) {
  if (!valor) return '—'
  return new Intl.DateTimeFormat('es-PE', { dateStyle: 'short', timeStyle: 'short', timeZone: zona }).format(new Date(valor))
}

export function fecha(valor) {
  if (!valor) return '—'
  // Una fecha sin hora (AAAA-MM-DD) es un día calendario: no se convierte de zona horaria.
  const soloFecha = typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor)
  return new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeZone: soloFecha ? 'UTC' : zona }).format(new Date(valor))
}

/** Formato único de montos en todo el sistema (regla 7): siempre sin impuesto y en US$. */
export function monto(valor) {
  if (valor === null || valor === undefined || valor === '') return '—'
  return 'US$ ' + Number(valor).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** Precio mensual de un plan (siempre sin impuesto). */
export function precioPlan(plan) {
  return Number(plan.precio_sin_impuesto) > 0 ? `${monto(plan.precio_sin_impuesto)} /mes` : 'Gratis'
}

/** Duración en segundos como "m:ss min". */
export function duracion(segundos) {
  if (!segundos) return 'Sin video'
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')} min`
}

/** Mes 'AAAA-MM' como "dic. 2026" (o "dic." si corto). */
export function mes(valor, corto = false) {
  const [a, m] = valor.split('-').map(Number)
  const f = new Date(Date.UTC(a, m - 1, 1))
  return new Intl.DateTimeFormat('es-PE', corto ? { month: 'short', timeZone: 'UTC' } : { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(f)
}

/** Serie mensual de la API ([{ mes, valor }]) para GraficoBarras. */
export const serieMensual = (serie) => serie.map((x) => ({ etiqueta: mes(x.mes, true), valor: x.valor }))

/** Color de la barra de uso de capacidad según el nivel que calcula el backend con los umbrales configurados (E22). */
export const COLOR_NIVEL = { alto: 'bg-peligro', medio: 'bg-aviso' }

/** Soles (solo para pagos por transferencia en soles, P-44): "S/ 183.75". */
export function soles(valor) {
  if (valor === null || valor === undefined || valor === '') return '—'
  return 'S/ ' + Number(valor).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** Monto de un cobro en su moneda de pago: "US$ 49.00" o "S/ 183.75 (US$ 49.00)". */
export function montoCobro(c) {
  return c.moneda === 'PEN' ? `${soles(c.monto_moneda)} (${monto(c.monto)})` : monto(c.monto)
}

/** Fecha de hoy en Lima como AAAA-MM-DD (para los campos de fecha). */
export const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' })
