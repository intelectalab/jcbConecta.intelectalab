import { Banknote, FileText, ShieldCheck, TriangleAlert, Upload } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { monto } from '../../utils/formato'
import { AYUDA_ARCHIVO } from '../../utils/limitesArchivo'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Modal from '../common/Modal'
import Selector from '../common/Selector'
import Barra from '../vida/Barra'
import Nota from '../vida/Nota'

const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' })

/**
 * Registro de anticipo del comprador. El monto se sugiere según la condición de pago de la orden (P-06).
 * ordenes: órdenes pendientes de anticipo [{ id, codigo, producto, total, sugerido, porcentaje }]. ordenFija: id si se abre desde una orden.
 */
export default function ModalRegistrarAnticipo(props) {
  return props.abierto ? <Formulario key={props.ordenFija ?? 'libre'} {...props} /> : null
}

function Formulario({ ordenes = [], ordenFija, alEnviar, alCerrar }) {
  const de = (id) => ordenes.find((o) => o.id === id)
  const [datos, setDatos] = useState(() => ({ orden_id: ordenFija ?? null, monto: de(ordenFija)?.sugerido ?? '', referencia: '', fecha_pago: hoy(), comprobante: null }))
  const [enviando, setEnviando] = useState(false)
  const cambiar = (k, v) => setDatos((d) => ({ ...d, [k]: v }))
  const orden = de(datos.orden_id)
  const pagado = Number(datos.monto) || 0
  const faltante = orden ? orden.sugerido - pagado : 0

  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const ok = await alEnviar(datos)
    setEnviando(false)
    if (ok) alCerrar()
  }

  return (
    <Modal abierto icono={Banknote} ancho="max-w-xl" titulo={ordenFija && orden ? `Registrar anticipo de ${orden.codigo}` : 'Registrar anticipo'} alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Ahora no</Boton><Boton type="submit" form="form-anticipo" cargando={enviando} disabled={!datos.comprobante}>Enviar a JCB</Boton></>}>
      <form id="form-anticipo" onSubmit={enviar} className="flex flex-col gap-4">
        {!ordenFija && (
          <Campo etiqueta="Orden" ayuda="Opcional. JCB vincula el anticipo a la orden al confirmarlo.">
            <Selector opciones={ordenes.map((o) => ({ value: o.id, label: `${o.codigo} · ${o.producto}` }))} valor={datos.orden_id} alCambiar={(id) => setDatos((d) => ({ ...d, orden_id: id, monto: de(id)?.sugerido ?? d.monto }))} isClearable placeholder="Sin orden por ahora" />
          </Campo>
        )}
        <div className="grid gap-3 sm:grid-cols-3">
          <Campo etiqueta="Monto (US$)" type="number" min="0.01" step="0.01" required value={datos.monto ?? ''} onChange={(e) => cambiar('monto', e.target.value)} />
          <Campo etiqueta="N.º de operación" required maxLength={120} value={datos.referencia} onChange={(e) => cambiar('referencia', e.target.value)} ayuda="Se usa una sola vez." />
          <Campo etiqueta="Fecha del pago" type="date" required max={hoy()} value={datos.fecha_pago} onChange={(e) => cambiar('fecha_pago', e.target.value)} />
        </div>
        {orden && (
          <div>
            {orden.total && <Barra total={orden.total} partes={[{ nombre: 'Este pago', valor: pagado, clase: 'bg-acento' }, { nombre: 'Quedaría por pagar', valor: Math.max(0, orden.total - pagado), clase: 'bg-borde' }]} />}
            <p className="mt-2 text-xs text-texto-suave">Anticipo acordado: {monto(orden.sugerido)} ({orden.porcentaje} % según la condición de pago).</p>
            {pagado > 0 && faltante > 0.005 && <Nota className="mt-2" icono={TriangleAlert}>Son {monto(faltante)} menos que el anticipo acordado. Tu orden no se habilita hasta cubrirlo con un solo pago.</Nota>}
          </div>
        )}
        <SubirComprobante archivo={datos.comprobante} alElegir={(f) => cambiar('comprobante', f)} />
        <Nota tono="neutro" icono={ShieldCheck}><b>Qué sigue:</b> JCB comprueba que el dinero llegó y habilita tu orden. Recién entonces empieza la producción.</Nota>
      </form>
    </Modal>
  )
}

/** Comprobante con vista previa antes de enviarlo. Desde el celular se puede tomar la foto. */
function SubirComprobante({ archivo, alElegir }) {
  const url = useMemo(() => (archivo?.type.startsWith('image/') ? URL.createObjectURL(archivo) : null), [archivo])
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])
  const entrada = <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="sr-only" aria-label="Comprobante" onChange={(e) => { if (e.target.files?.[0]) alElegir(e.target.files[0]) }} />
  return (
    <div>
      <div className="mb-1 text-sm font-medium">Comprobante</div>
      {archivo ? (
        <div className="entra flex items-center gap-3 rounded-tarjeta border border-exito/40 bg-exito-fondo p-3 text-sm">
          {url ? <img src={url} alt="Vista previa del comprobante" className="size-16 rounded-control border border-borde bg-superficie object-cover" /> : <FileText className="size-8 shrink-0 text-exito" aria-hidden />}
          <span className="min-w-0 flex-1 truncate font-medium">{archivo.name}</span>
          <label className="cursor-pointer rounded-control px-2 py-1 font-medium text-acento-fuerte focus-within:outline-2 hover:underline">Cambiar{entrada}</label>
        </div>
      ) : (
        <label className="flex cursor-pointer flex-wrap items-center justify-center gap-3 rounded-tarjeta border border-dashed border-acento p-4 text-sm transition focus-within:outline-2 focus-within:outline-acento hover:bg-acento/5">
          <Upload className="size-5 text-acento-fuerte" aria-hidden /><b>Subir foto o PDF</b>{entrada}
        </label>
      )}
      <p className="mt-1 text-xs text-texto-suave">{AYUDA_ARCHIVO.documento}</p>
    </div>
  )
}
