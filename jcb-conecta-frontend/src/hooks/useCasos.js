import { useCallback, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { useMenu } from '../context/MenuContext'
import * as api from '../services/casos'
import { erroresCampos, mensajeError } from '../utils/errores'
import useOperacion from './useOperacion'
import useRecurso from './useRecurso'

export const VISTAS_CASOS = [
  { clave: 'en_curso', etiqueta: 'En curso' },
  { clave: 'vencidos', etiqueta: 'Plazo vencido' },
  { clave: '', etiqueta: 'Todos' },
]

/** Lista de casos por vista (la API filtra por empresa); la búsqueda por texto es local. */
export function useCasos() {
  const [vista, setVista] = useState('en_curso')
  const [texto, setTexto] = useState('')
  const lista = useRecurso(() => api.listarCasos({ estado: vista || undefined }), [vista])
  const filtrados = useMemo(() => {
    const q = texto.trim().toLowerCase()
    const filas = lista.datos?.data ?? []
    return q ? filas.filter((c) => [c.codigo, c.tipo, c.orden.codigo, c.comprador, c.fabricante].some((v) => v?.toLowerCase().includes(q))) : filas
  }, [lista.datos, texto])
  return { lista, filtrados, vista, cambiarVista: setVista, texto, buscar: setTexto }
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
    cerrar: (estado, resolucion) => accion(() => api.cerrarCaso(id, estado, resolucion)),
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
export function useRutaCasos() {
  const items = useMenu().secciones.flatMap((s) => s.items)
  return items.find((i) => i.clave === 'casos' || i.clave === 'mis_casos')?.ruta ?? null
}
