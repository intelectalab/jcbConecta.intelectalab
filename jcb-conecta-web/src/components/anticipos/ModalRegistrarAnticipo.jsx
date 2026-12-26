import { useEffect, useState } from 'react'
import { monto } from '../../utils/formato'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Modal from '../common/Modal'
import Selector from '../common/Selector'
import { AYUDA_ARCHIVO } from '../../utils/limitesArchivo'

const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' })

/**
 * Registro de anticipo del comprador. El monto se sugiere según la condición de pago de la orden (P-06).
 * ordenes: órdenes pendientes de anticipo [{ id, codigo, producto, sugerido, porcentaje }]. ordenFija: id si se abre desde el expediente.
 */
export default function ModalRegistrarAnticipo({ abierto, ordenes = [], ordenFija, alEnviar, alCerrar }) {
  const [datos, setDatos] = useState({})
  const [enviando, setEnviando] = useState(false)
  const sugerido = (id) => ordenes.find((o) => o.id === id)?.sugerido ?? ''

  useEffect(() => {
    if (abierto) setDatos({ orden_id: ordenFija ?? null, monto: ordenFija ? sugerido(ordenFija) : '', referencia: '', fecha_pago: hoy(), comprobante: null })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto, ordenFija])

  const cambiar = (k, v) => setDatos((d) => ({ ...d, [k]: v }))
  const elegirOrden = (id) => setDatos((d) => ({ ...d, orden_id: id, monto: id ? sugerido(id) : d.monto }))
  const orden = ordenes.find((o) => o.id === datos.orden_id)

  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const ok = await alEnviar(datos)
    setEnviando(false)
    if (ok) alCerrar()
  }

  return (
    <Modal abierto={abierto} titulo="Registrar anticipo" alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form="form-anticipo" cargando={enviando}>Registrar</Boton></>}>
      <form id="form-anticipo" onSubmit={enviar} className="flex flex-col gap-3">
        {!ordenFija && (
          <Campo etiqueta="Orden" ayuda="Opcional. JCB vincula el anticipo a la orden al confirmarlo.">
            <Selector opciones={ordenes.map((o) => ({ value: o.id, label: `${o.codigo} · ${o.producto}` }))} valor={datos.orden_id} alCambiar={elegirOrden} isClearable placeholder="Sin orden por ahora" />
          </Campo>
        )}
        <Campo etiqueta="Monto (US$)" type="number" min="0.01" step="0.01" required value={datos.monto ?? ''} onChange={(e) => cambiar('monto', e.target.value)}
          ayuda={orden ? `Sugerido: ${monto(orden.sugerido)} (${orden.porcentaje} % según la condición de pago).` : undefined} />
        <Campo etiqueta="Número de operación" required ayuda="El que figura en el comprobante. Cada número se usa una sola vez." maxLength={120} value={datos.referencia ?? ''} onChange={(e) => cambiar('referencia', e.target.value)} />
        <Campo etiqueta="Fecha del pago" type="date" required max={hoy()} value={datos.fecha_pago ?? ''} onChange={(e) => cambiar('fecha_pago', e.target.value)} />
        <Campo etiqueta="Comprobante" type="file" required accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => cambiar('comprobante', e.target.files?.[0] ?? null)}
          ayuda={AYUDA_ARCHIVO.documento} />
      </form>
    </Modal>
  )
}
