import { Landmark } from 'lucide-react'
import Campo from '../common/Campo'

const MONEDAS = [{ value: '', label: 'Elige…' }, { value: 'PEN', label: 'Soles (S/)' }, { value: 'USD', label: 'Dólares (US$)' }]

/**
 * Campos de la cuenta bancaria del fabricante (D-26). valores y errores usan las claves de la API.
 * registro (D-32): la cuenta es obligatoria, el titular es la razón social y se declara si no hay cuenta de detracciones.
 */
export function CamposCuenta({ valores, errores, alCambiar, registro = false }) {
  const campo = (clave, etiqueta, extra = {}) => (
    <Campo etiqueta={etiqueta} value={valores[clave] ?? ''} onChange={(e) => alCambiar(clave, e.target.value)} error={errores[clave]} {...extra} />
  )
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {campo('banco', 'Banco', { maxLength: 80, placeholder: 'Ej.: BCP, BBVA, Interbank…' })}
      {campo('cuenta_moneda', 'Moneda', { opciones: MONEDAS })}
      {!registro && campo('cuenta_titular', 'Titular de la cuenta', { maxLength: 160, className: 'sm:col-span-2' })}
      {campo('cuenta_numero', 'Número de cuenta', { maxLength: 30, inputMode: 'numeric' })}
      {campo('cuenta_cci', 'CCI (opcional)', { maxLength: 20, inputMode: 'numeric', ayuda: '20 dígitos.' })}
      {campo('cuenta_detracciones', registro ? 'Cuenta de detracciones' : 'Cuenta de detracciones (opcional)', { maxLength: 20, inputMode: 'numeric', className: 'sm:col-span-2', disabled: registro && valores.sin_detracciones, ayuda: 'La del Banco de la Nación.' })}
      {registro && (
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" checked={valores.sin_detracciones} onChange={(e) => alCambiar('sin_detracciones', e.target.checked)} />
          Mi empresa no tiene cuenta de detracciones
        </label>
      )}
    </div>
  )
}

/** Cuenta bancaria del fabricante, solo lectura (JCB). */
export default function CuentaBancaria({ cuenta }) {
  return (
    <div className="flex gap-3 rounded-control border border-borde bg-superficie-alt p-3 text-sm">
      <Landmark className="mt-0.5 size-4 shrink-0 text-acento-fuerte" aria-hidden />
      {cuenta?.banco ? (
        <div className="min-w-0">
          <div className="font-medium">{cuenta.banco} · {cuenta.cuenta_moneda === 'USD' ? 'Dólares' : 'Soles'} · {cuenta.cuenta_numero}</div>
          <div className="text-xs text-texto-suave">{cuenta.cuenta_titular}{cuenta.cuenta_cci ? ` · CCI ${cuenta.cuenta_cci}` : ''}</div>
        </div>
      ) : <span className="text-texto-suave">El fabricante aún no registra su cuenta bancaria.</span>}
      {cuenta?.cuenta_detracciones && <div className="ml-auto shrink-0 text-right text-xs text-texto-suave">Detracciones<div className="text-sm font-medium text-texto">{cuenta.cuenta_detracciones}</div></div>}
    </div>
  )
}
