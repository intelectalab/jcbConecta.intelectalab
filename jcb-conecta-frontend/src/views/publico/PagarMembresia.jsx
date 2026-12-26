import { CheckCircle2 } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { DatosTransferencia, ResumenPago } from '../../components/cobros/FormularioPago'
import Boton from '../../components/common/Boton'
import Campo from '../../components/common/Campo'
import Cargando from '../../components/common/Cargando'
import useEnlacePago from '../../hooks/useEnlacePago'
import AuthLayout from '../../layouts/AuthLayout'
import { fecha, hoy } from '../../utils/formato'

/** Pagar la membresía con el enlace que envió JCB o la propia empresa (V10), sin ingresar a la plataforma. */
export default function PagarMembresia() {
  const { token } = useParams()
  const { enlace, pagar, errores, mensaje, enviando, listo } = useEnlacePago(token)
  const [d, setD] = useState({ moneda: 'USD', referencia: '', fecha_pago: hoy(), comprobante: null })
  const e = enlace.datos
  const cambiar = (k, v) => setD((x) => ({ ...x, [k]: v }))
  const meses = e && (e.meses === 1 ? '1 mes' : `${e.meses} meses`)

  return (
    <AuthLayout ancho="max-w-lg">
      {listo ? (
        <div className="flex flex-col items-center gap-3 text-center" role="status">
          <CheckCircle2 className="size-12 text-exito" aria-hidden />
          <h1 className="titular-marca text-2xl leading-tight">Pago registrado</h1>
          <p className="text-sm">{listo}</p>
          <p className="text-sm text-texto-suave">Ya puedes cerrar esta página.</p>
        </div>
      ) : enlace.error ? (
        <div className="flex flex-col gap-2" role="alert">
          <h1 className="titular-marca text-2xl leading-tight">Este enlace no se puede usar</h1>
          <p className="text-sm">{enlace.error}</p>
          <p className="text-sm text-texto-suave">Pide un enlace nuevo a quien te lo envió o a JCB.</p>
        </div>
      ) : !e ? <Cargando /> : (
        <form className="flex flex-col gap-4" onSubmit={(ev) => { ev.preventDefault(); pagar(d) }}>
          <div>
            <h1 className="titular-marca text-2xl leading-tight">Pagar membresía</h1>
            <p className="mt-1 text-sm text-texto-suave"><b className="text-texto">{e.empresa}</b> · plan {e.plan} por {meses}. El enlace vence el {fecha(e.expira_at)}.</p>
          </div>
          {e.montos.PEN && <Campo etiqueta="Moneda" value={d.moneda} onChange={(ev) => cambiar('moneda', ev.target.value)} error={errores.moneda}
            opciones={[{ value: 'USD', label: 'Dólares (US$)' }, { value: 'PEN', label: 'Soles (S/)' }]} />}
          <ResumenPago calculo={e.montos[d.moneda]} detalle={`Plan ${e.plan} · ${meses}`} />
          <DatosTransferencia instrucciones={e.pago} datos={d} errores={errores} alCambiar={cambiar} />
          {mensaje && <p className="text-sm text-peligro" role="alert">{mensaje}</p>}
          <Boton type="submit" cargando={enviando}>Registrar pago</Boton>
          <p className="text-xs text-texto-suave">Nunca te pediremos claves ni datos de tarjeta en esta página.</p>
        </form>
      )}
    </AuthLayout>
  )
}
