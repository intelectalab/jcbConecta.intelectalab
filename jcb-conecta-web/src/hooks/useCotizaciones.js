import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from '@/navegacion'
import toast from 'react-hot-toast'
import * as api from '../services/cotizaciones'
import { descargarArchivo } from '../services/archivos'
import { celebrar } from '../utils/celebrar'
import { erroresCampos, mensajeError } from '../utils/errores'
import useListaPaginada from './useListaPaginada'
import useRecurso from './useRecurso'

/** Las cotizaciones de la empresa (Mis cotizaciones y Solicitudes) y las acciones sobre ellas. */
export default function useCotizaciones() {
  return useAccionesCotizacion(useRecurso(api.listarCotizaciones))
}

/** Las de todas las empresas (JCB), por páginas. */
export function useCotizacionesJcb(config) {
  return useAccionesCotizacion(useListaPaginada(api.listarCotizaciones, config))
}

function useAccionesCotizacion(lista) {
  const [detalle, setDetalle] = useState(null)

  const abrir = useCallback((id) => api.detalleCotizacion(id).then(setDetalle).catch((e) => toast.error(mensajeError(e))), [])
  // Enlace directo desde la búsqueda global: ?abrir=<id> abre el detalle (E17).
  const [params, setParams] = useSearchParams()
  useEffect(() => {
    const id = params.get('abrir')
    if (id) { abrir(Number(id)); setParams({}, { replace: true }) }
  }, [params, abrir, setParams])
  const refrescar = useCallback(async (id) => { await lista.recargar(); if (id) await abrir(id) }, [lista, abrir])

  const accion = useCallback(async (fn, id, cerrar = false) => {
    const r = await fn()
    toast.success(r.message)
    if (cerrar) setDetalle(null)
    await refrescar(cerrar ? null : id)
    return r
  }, [refrescar])

  const seguro = (fn) => async (...a) => { try { return await fn(...a) } catch (e) { toast.error(mensajeError(e)); return null } }

  return {
    lista, detalle, abrir, cerrar: () => setDetalle(null),
    responder: (id, datos) => accion(() => api.responderCotizacion(id, datos), id),
    aceptar: seguro(async (id, modalidad) => { const r = await accion(() => api.aceptarCotizacion(id, modalidad), id, true); celebrar(); return r }),
    rechazar: seguro((id) => accion(() => api.rechazarCotizacion(id), id, true)),
    contraofertar: (id, precio, comentario) => accion(() => api.enviarContraoferta(id, precio, comentario), id),
    resolverContraoferta: seguro((id, aceptar) => accion(() => api.resolverContraoferta(id, aceptar), id)),
    // E45: la cotización en PDF, con el formato de una cotización formal.
    pdf: seguro((q) => descargarArchivo(`/cotizaciones/${q.id}/pdf`, `Cotizacion ${q.codigo}.pdf`)),
    // E44: anular (JCB). Relanza el error para que la ventana muestre el del motivo.
    anular: async (id, motivo) => {
      const r = await api.anularCotizacion(id, motivo)
      toast.success(r.message)
      await lista.recargar()
      if (detalle?.id === id) await abrir(id)
      return r
    },
    puedeAnular: Boolean(lista.datos?.puede_anular),
  }
}

/** Uso de cotizaciones del mes según el plan (usadas, límite, plan e incoterms). */
export function useUsoCotizaciones() {
  return useRecurso(api.usoCotizaciones)
}

/**
 * Solicitud de cotización desde la ficha. solicitar(datos) avisa y lleva a Mis cotizaciones; si falla relanza el
 * error para que el formulario muestre los errores por campo. solicitarSimple(datos) además avisa el error y
 * devuelve { ok, errores }.
 */
export function useSolicitarCotizacion() {
  const navegar = useNavigate()
  const solicitar = async (datos) => {
    const r = await api.solicitarCotizacion(datos)
    toast.success(r.message)
    navegar('/mis-cotizaciones')
  }
  const solicitarSimple = async (datos) => {
    try { await solicitar(datos); return { ok: true, errores: {} } } catch (e) { toast.error(mensajeError(e)); return { ok: false, errores: erroresCampos(e) } }
  }
  return { solicitar, solicitarSimple }
}

/** Muestras previas a la compra: lista y acciones (enviar, recibir, aprobar, rechazar). */
export function useMuestras() {
  const r = useRecurso(api.listarMuestras)
  /** Ejecuta la acción sobre la muestra. Devuelve true si salió bien. */
  const accion = async (id, a, datos) => {
    try { toast.success((await api.accionMuestra(id, a, datos)).message); await r.recargar(); return true } catch (e) { toast.error(mensajeError(e)); return false }
  }
  return { ...r, accion }
}
