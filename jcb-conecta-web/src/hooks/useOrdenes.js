import { useMemo, useState } from 'react'
import { listarOrdenes, obtenerPlanificacion } from '../services/ordenes'
import useFiltrosLista from './useFiltrosLista'
import useRecurso from './useRecurso'

const VALOR_ORDEN = {
  codigo: (o) => o.codigo, comprador: (o) => o.comprador, fabricante: (o) => o.fabricante, producto: (o) => o.producto,
  cantidad: (o) => o.cantidad, total: (o) => o.total, modalidad: (o) => o.modalidad, avance: (o) => o.hito,
  entrega: (o) => o.entrega_prometida ?? '', riesgo: (o) => o.riesgo.dias,
}

export const POR_PAGINA = 8

/**
 * Lista de órdenes con desplegables, búsqueda y tarjetas dinámicas (useFiltrosLista), orden por columna
 * y paginación de 8, todo en el navegador (la API envía todas las órdenes visibles para el usuario).
 * config: la de useFiltrosLista (filtros, tarjetas, texto), estable.
 */
export default function useOrdenes(config) {
  const lista = useRecurso(listarOrdenes)
  const f = useFiltrosLista(lista.datos?.ordenes, config)
  const [orden, setOrden] = useState({ clave: 'codigo', dir: 'desc' })
  const [pagina, setPagina] = useState(1)

  const filtradas = useMemo(() => {
    const val = VALOR_ORDEN[orden.clave]
    return [...f.filtrados].sort((a, b) => {
      const x = val(a), y = val(b)
      const r = typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'es')
      return orden.dir === 'asc' ? r : -r
    })
  }, [f.filtrados, orden])

  const ultima = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA))
  const actual = Math.min(pagina, ultima)
  // Cada cambio de filtro vuelve a la primera página.
  const reiniciar = (fn) => (...args) => { fn(...args); setPagina(1) }

  return {
    lista, orden, filtradas,
    f: { ...f, filtrados: filtradas, cambiar: reiniciar(f.cambiar), buscar: reiniciar(f.buscar), elegirTarjeta: reiniciar(f.elegirTarjeta), limpiar: reiniciar(f.limpiar) },
    filas: filtradas.slice((actual - 1) * POR_PAGINA, actual * POR_PAGINA),
    paginacion: { current_page: actual, last_page: ultima, total: filtradas.length },
    ordenar: (clave) => setOrden((o) => ({ clave, dir: o.clave === clave && o.dir === 'asc' ? 'desc' : 'asc' })),
    irAPagina: setPagina,
  }
}

/** Planificación de la producción: carga de los fabricantes y órdenes en curso. */
export function usePlanificacion() {
  return useRecurso(obtenerPlanificacion)
}
