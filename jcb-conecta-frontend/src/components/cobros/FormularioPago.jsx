import { Landmark } from 'lucide-react'
import Campo from '../common/Campo'
import { AYUDA_ARCHIVO } from '../../utils/limitesArchivo'
import { fecha, hoy, monto, soles } from '../../utils/formato'

/** Moneda de pago (P-44): soles solo si Finanzas registró un tipo de cambio. */
export function CampoMoneda({ valor, tipoCambio, alCambiar }) {
  const opciones = [{ value: 'USD', label: 'Dólares (US$)' }, ...(tipoCambio ? [{ value: 'PEN', label: 'Soles (S/)' }] : [])]
  return (
    <Campo etiqueta="Moneda" opciones={opciones} value={valor} onChange={(e) => alCambiar(e.target.value)}
      ayuda={tipoCambio ? `Tipo de cambio del ${fecha(tipoCambio.fecha)}: S/ ${tipoCambio.valor}` : 'Por ahora solo en dólares.'} />
  )
}

/** Resumen del pago calculado por el backend: precio, descuento y total en la moneda elegida. */
export function ResumenPago({ calculo, detalle }) {
  if (!calculo) return <p className="text-sm text-texto-suave">Calculando…</p>
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 rounded-control bg-superficie-alt p-3 text-sm">
      <dt className="text-texto-suave">{detalle}</dt><dd className="text-right">{monto(calculo.precio)}</dd>
      {calculo.descuento > 0 && <><dt className="text-texto-suave">Cupón {calculo.cupon?.codigo} ({calculo.cupon?.porcentaje} %)</dt><dd className="text-right text-exito">− {monto(calculo.descuento)}</dd></>}
      <dt className="font-semibold">Total a transferir</dt>
      <dd className="text-right font-semibold">{calculo.moneda === 'PEN' ? soles(calculo.monto_moneda) : monto(calculo.monto)}</dd>
      {calculo.moneda === 'PEN' && <><dt className="text-xs text-texto-suave">Equivale a</dt><dd className="text-right text-xs text-texto-suave">{monto(calculo.monto)} · S/ {calculo.tipo_cambio} por US$</dd></>}
    </dl>
  )
}

/** Datos de la transferencia y del voucher, comunes a la membresía y a la publicidad (D-6). */
export function DatosTransferencia({ instrucciones, datos, errores, alCambiar }) {
  return (
    <>
      <div className="flex gap-2 rounded-control bg-info-fondo p-3 text-sm text-info">
        <Landmark className="mt-0.5 size-4 shrink-0" aria-hidden />
        <p>{instrucciones || 'Transfiere a la cuenta de JCB que te indicó tu asesor.'} Luego registra la referencia y sube el voucher: JCB lo verifica y activa tu compra.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo etiqueta="Referencia de la transferencia" required maxLength={120} value={datos.referencia ?? ''} onChange={(e) => alCambiar('referencia', e.target.value)} error={errores.referencia} />
        <Campo etiqueta="Fecha del pago" type="date" required max={hoy()} value={datos.fecha_pago ?? ''} onChange={(e) => alCambiar('fecha_pago', e.target.value)} error={errores.fecha_pago} />
      </div>
      <Campo etiqueta="Voucher" type="file" required accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => alCambiar('comprobante', e.target.files?.[0] ?? null)}
        ayuda={AYUDA_ARCHIVO.documento} error={errores.comprobante} />
    </>
  )
}
