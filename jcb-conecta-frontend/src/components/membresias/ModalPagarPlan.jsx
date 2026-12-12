import { useEffect, useState } from 'react'
import { erroresCampos, mensajeError } from '../../utils/errores'
import { fecha, hoy, precioPlan } from '../../utils/formato'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Modal from '../common/Modal'
import { CampoMoneda, DatosTransferencia, ResumenPago } from '../cobros/FormularioPago'

/**
 * Pago de la membresía (D-7): meses, moneda, cupón y voucher. Los montos los calcula el backend.
 * datos: respuesta de /mi-membresia (meses, tipo_cambio, pago, plan_pagado_id).
 */
export default function ModalPagarPlan({ plan, datos, alCalcular, alPagar, alCerrar }) {
  const [d, setD] = useState({ meses: 1, moneda: 'USD', cupon: '', referencia: '', fecha_pago: hoy(), comprobante: null })
  const [cupon, setCupon] = useState('')
  const [calculo, setCalculo] = useState(null)
  const [errores, setErrores] = useState({})
  const [mensaje, setMensaje] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const cambiar = (k, v) => setD((x) => ({ ...x, [k]: v }))
  const renovacion = plan.id === datos.plan_pagado_id

  useEffect(() => {
    let vigente = true
    setCalculo(null)
    alCalcular({ plan_id: plan.id, meses: d.meses, moneda: d.moneda, cupon: d.cupon || null })
      .then((r) => { if (vigente) { setCalculo(r); setMensaje(null) } })
      .catch((e) => {
        if (!vigente) return
        const campos = erroresCampos(e)
        // Un cupón no válido se quita y se muestra el motivo; el pago se recalcula sin él.
        if (campos.cupon && d.cupon) { setErrores((x) => ({ ...x, cupon: campos.cupon })); setD((x) => ({ ...x, cupon: '' })) } else setMensaje(mensajeError(e))
      })
    return () => { vigente = false }
  }, [plan.id, d.meses, d.moneda, d.cupon, alCalcular])

  const pagar = async (e) => {
    e.preventDefault()
    setEnviando(true); setErrores({}); setMensaje(null)
    try { await alPagar({ ...d, plan_id: plan.id, cupon: d.cupon || null }); alCerrar() } catch (x) { setErrores(erroresCampos(x)); setMensaje(mensajeError(x)) } finally { setEnviando(false) }
  }

  return (
    <Modal abierto titulo={`${renovacion ? 'Renovar' : 'Pagar'} el plan ${plan.nombre}`} alCerrar={alCerrar} ancho="max-w-2xl"
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form="form-pago-plan" cargando={enviando} disabled={!calculo}>Registrar pago</Boton></>}>
      <form id="form-pago-plan" onSubmit={pagar} className="flex flex-col gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo etiqueta="Meses" opciones={datos.meses.map((m) => ({ value: m, label: m === 1 ? '1 mes' : `${m} meses` }))} value={d.meses}
            onChange={(e) => cambiar('meses', Number(e.target.value))} error={errores.meses} ayuda={precioPlan(plan)} />
          <CampoMoneda valor={d.moneda} tipoCambio={datos.tipo_cambio} alCambiar={(v) => cambiar('moneda', v)} />
        </div>
        <div className="flex items-end gap-2">
          <Campo className="flex-1" etiqueta="Cupón (opcional)" value={cupon} maxLength={30} placeholder="Escribe tu código" error={errores.cupon}
            onChange={(e) => setCupon(e.target.value.toUpperCase())} />
          <Boton variante="secundario" onClick={() => { setErrores((x) => ({ ...x, cupon: undefined })); cambiar('cupon', cupon.trim()) }} disabled={!cupon.trim() || cupon.trim() === d.cupon}>Aplicar</Boton>
        </div>
        <ResumenPago calculo={calculo} detalle={`Plan ${plan.nombre} · ${d.meses === 1 ? '1 mes' : `${d.meses} meses`}`} />
        {calculo?.periodo && (
          <p className="text-sm text-texto-suave">
            {renovacion ? `Se suma a tu plan actual: regirá del ${fecha(calculo.periodo.desde)} al ${fecha(calculo.periodo.hasta)}.`
              : `El plan cambia cuando JCB verifique el pago y rige ${d.meses === 1 ? 'un mes' : `${d.meses} meses`} desde ese día.`}
          </p>
        )}
        <DatosTransferencia instrucciones={datos.pago} datos={d} errores={errores} alCambiar={cambiar} />
        {mensaje && <p className="text-sm text-peligro" role="alert">{mensaje}</p>}
      </form>
    </Modal>
  )
}
