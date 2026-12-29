import { useCallback, useState } from 'react'
import toast from 'react-hot-toast'
import * as api from '../services/casos'
import { erroresCampos, mensajeError } from '../utils/errores'
import useFiltrosLista from './useFiltrosLista'
import useOperacion from './useOperacion'
import useRecurso from './useRecurso'
import { useRutaModulo } from './useRutas'

/**
 * Lista de casos (la API filtra por empresa y envía los últimos 300); desplegables, búsqueda y tarjetas
 * dinámicas en el navegador con useFiltrosLista. config: filtros, tarjetas y texto (estables).
 */
export function useCasos(config) {
  const lista = useRecurso(api.listarCasos)
  const f = useFiltrosLista(lista.datos?.data, config)
  return { lista, f }
}

/** Órdenes en las que se puede abrir un caso (para "Nuevo caso"). */
export const useOpcionesCasos = (activo) => useRecurso(() => (activo ? api.opcionesCasos() : Promise.resolve(null)), [activo])

/** Detalle de un caso y sus acciones. Cada acción avisa y recarga el detalle. */
export function useCaso(id) {
  const { lista: caso, ejecutar } = useOperacion(() => api.detalleCaso(id), [id])
  const accion = useCallback((fn) => ejecutar(fn).then((r) => r.ok), [ejecutar])
  return {
    caso,
    responder: (datos) => accion(() => api.responderCaso(id, datos)),
    analizar: (areaId) => accion(() => api.analizarCaso(id, areaId)),
    pedirSolucion: () => accion(() => api.analizarCaso(id, null, true)),
    proponer: (propuesta, texto) => accion(() => api.proponerSolucion(id, propuesta, texto)),
    /** datos: { estado, resolucion, solucion?, cantidad_afectada? } */
    cerrar: (datos) => accion(() => api.cerrarCaso(id, datos)),
    responderCancelacion: (acepta, comentario) => accion(() => api.responderCancelacion(id, acepta, comentario)),
    aprobarCancelacion: (resolucion) => accion(() => api.aprobarCancelacion(id, resolucion)),
    rechazarCancelacion: (resolucion) => accion(() => api.rechazarCancelacion(id, resolucion)),
    abrirAdjunto: (m) => api.abrirAdjuntoCaso(m.id, m.adjunto.nombre),
  }
}

/** Feriados del año (Configuración). */
export function useFeriados() {
  const [anio, setAnio] = useState(() => new Date().getFullYear())
  const { lista, ejecutar } = useOperacion(() => api.listarFeriados(anio), [anio])
  return {
    lista, anio, cambiarAnio: setAnio,
    agregar: (datos) => ejecutar(() => api.agregarFeriado(datos)),
    quitar: (id) => ejecutar(() => api.quitarFeriado(id)),
  }
}

/** Abre un caso sobre una orden. Devuelve { ok, errores, id }. */
export function useAbrirCaso() {
  return useCallback(async (ordenId, datos) => {
    try {
      const r = await api.abrirCaso(ordenId, datos)
      toast.success(r.message)
      return { ok: true, errores: {}, id: r.id }
    } catch (e) {
      toast.error(mensajeError(e))
      return { ok: false, errores: erroresCampos(e) }
    }
  }, [])
}

/** Ruta de los casos para el rol: «Reclamos y casos» (JCB) o «Reclamos y devoluciones» (empresas). */
export const useRutaCasos = () => useRutaModulo('casos', 'mis_casos')
