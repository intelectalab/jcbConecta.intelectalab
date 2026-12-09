import { useState } from 'react'
import { erroresCampos, mensajeError } from '../../utils/errores'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Modal from '../common/Modal'

/** Edición del precio y los límites de un plan. */
export default function ModalEditarPlan({ plan, alCerrar, alGuardar }) {
  const esFab = plan.tipo === 'fabricante'
  const [d, setD] = useState({
    precio_mensual: plan.precio_mensual, precio_incluye_impuesto: plan.precio_incluye_impuesto, descripcion: plan.descripcion ?? '',
    ...(esFab
      ? { limite_productos: plan.limite_productos ?? '', video_max_segundos: plan.video_max_segundos ?? 0, nivel_recomendacion: plan.nivel_recomendacion ?? 1, capacidad_mensual: plan.capacidad_mensual ?? '' }
      : { limite_cotizaciones_mes: plan.limite_cotizaciones_mes ?? '', recomendaciones: plan.recomendaciones ?? '' }),
  })
  const [errores, setErrores] = useState({})
  const [mensaje, setMensaje] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const set = (k) => (e) => setD({ ...d, [k]: e.target.value })
  const nulo = (v) => (v === '' ? null : v)

  const guardar = async () => {
    setGuardando(true); setErrores({}); setMensaje(null)
    const datos = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, ['descripcion', 'recomendaciones', 'precio_incluye_impuesto'].includes(k) ? v : nulo(v)]))
    try { await alGuardar(plan.id, datos); alCerrar() } catch (e) { setErrores(erroresCampos(e)); setMensaje(mensajeError(e)) } finally { setGuardando(false) }
  }

  return (
    <Modal abierto titulo={`Editar plan ${plan.nombre}`} alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton cargando={guardando} onClick={guardar}>Guardar</Boton></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo etiqueta="Precio mensual (US$)" type="number" min="0" step="0.01" value={d.precio_mensual} onChange={set('precio_mensual')} error={errores.precio_mensual} />
        <Campo etiqueta="El precio ingresado">
          <select className="rounded-control border border-borde bg-superficie px-3 py-2 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" value={d.precio_incluye_impuesto ? '1' : '0'}
            onChange={(e) => setD({ ...d, precio_incluye_impuesto: e.target.value === '1' })}>
            <option value="0">No incluye impuesto</option><option value="1">Incluye impuesto</option>
          </select>
        </Campo>
        {esFab ? (
          <>
            <Campo etiqueta="Límite de productos" type="number" min="1" value={d.limite_productos} onChange={set('limite_productos')} error={errores.limite_productos} ayuda="Vacío = sin límite." />
            <Campo etiqueta="Duración máxima del video (segundos)" type="number" min="0" value={d.video_max_segundos} onChange={set('video_max_segundos')} error={errores.video_max_segundos} />
            <Campo etiqueta="Nivel de recomendación (1 a 3)" type="number" min="1" max="3" value={d.nivel_recomendacion} onChange={set('nivel_recomendacion')} error={errores.nivel_recomendacion} />
            <Campo etiqueta="Capacidad mensual (unidades)" type="number" min="1" value={d.capacidad_mensual} onChange={set('capacidad_mensual')} error={errores.capacidad_mensual} />
          </>
        ) : (
          <>
            <Campo etiqueta="Cotizaciones al mes" type="number" min="1" value={d.limite_cotizaciones_mes} onChange={set('limite_cotizaciones_mes')} error={errores.limite_cotizaciones_mes} ayuda="Vacío = ilimitadas." />
            <Campo etiqueta="Recomendaciones" value={d.recomendaciones} onChange={set('recomendaciones')} error={errores.recomendaciones} />
          </>
        )}
        <Campo className="sm:col-span-2" etiqueta="Descripción" value={d.descripcion} onChange={set('descripcion')} error={errores.descripcion} />
      </div>
      {mensaje && !Object.keys(errores).length && <p className="mt-3 text-sm text-peligro" role="alert">{mensaje}</p>}
    </Modal>
  )
}
