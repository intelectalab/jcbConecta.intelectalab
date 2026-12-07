import { useMemo, useState } from 'react'
import { listarOrdenes, obtenerPlanificacion } from '../services/ordenes'
import useRecurso from './useRecurso'

/** Vistas de la lista (las mismas reglas que los indicadores de la API). */
export const VISTAS = [
  { clave: 'todas', etiqueta: 'Todas', filtro: () => true },
  { clave: 'produccion', etiqueta: 'En producción', filtro: (o) => o.hito >= 1 && o.hito < 4 },
  { clave: 'transito', etiqueta: 'En tránsito', filtro: (o) => o.hito >= 4 && o.hito < 6 },
  { clave: 'entregadas', etiqueta: 'Entregadas', filtro: (o) => o.hito === 6 },
  { clave: 'incidencia', etiqueta: 'Con incidencia', filtro: (o) => o.incidencias_abiertas > 0 },
  { clave: 'atrasadas', etiqueta: 'Atrasadas', filtro: (o) => o.riesgo.tipo === 'atrasada' },
]

const VALOR_ORDEN = {
  codigo: (o) => o.codigo, comprador: (o) => o.comprador, fabricante: (o) => o.fabricante, producto: (o) => o.producto,
  cantidad: (o) => o.cantidad, total: (o) => o.total, modalidad: (o) => o.modalidad, avance: (o) => o.hito,
  entrega: (o) => o.entrega_prometida ?? '', riesgo: (o) => o.riesgo.dias,
}

export const POR_PAGINA = 8

/** Lista de órdenes con búsqueda, vistas, orden por columna y paginación de 8 (en el navegador). */
export default function useOrdenes() {
  const lista = useRecurso(listarOrdenes)
  const [texto, setTexto] = useState('')
  const [vista, setVista] = useState('todas')
  const [orden, setOrden] = useState({ clave: 'codigo', dir: 'desc' })
  const [pagina, setPagina] = useState(1)

  const filtradas = useMemo(() => {
    const t = texto.trim().toLowerCase()
    const f = VISTAS.find((v) => v.clave === vista).filtro
    const val = VALOR_ORDEN[orden.clave]
    return (lista.datos?.ordenes ?? [])
      .filter(f)
      .filter((o) => !t || [o.codigo, o.producto, o.comprador, o.fabricante].some((x) => x?.toLowerCase().includes(t)))
      .sort((a, b) => {
        const x = val(a), y = val(b)
        const r = typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'es')
        return orden.dir === 'asc' ? r : -r
      })
  }, [lista.datos, texto, vista, orden])

  const ultima = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA))
  const actual = Math.min(pagina, ultima)

  return {
    lista, texto, vista, orden, filtradas,
    filas: filtradas.slice((actual - 1) * POR_PAGINA, actual * POR_PAGINA),
    paginacion: { current_page: actual, last_page: ultima, total: filtradas.length },
    buscar: (v) => { setTexto(v); setPagina(1) },
    cambiarVista: (v) => { setVista(v); setPagina(1) },
    ordenar: (clave) => setOrden((o) => ({ clave, dir: o.clave === clave && o.dir === 'asc' ? 'desc' : 'asc' })),
    irAPagina: setPagina,
    conteo: (clave) => (lista.datos?.ordenes ?? []).filter(VISTAS.find((v) => v.clave === clave).filtro).length,
  }
}

/** Planificación de la producción: carga de los fabricantes y órdenes en curso. */
export function usePlanificacion() {
  return useRecurso(obtenerPlanificacion)
}
