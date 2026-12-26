import { useEffect, useMemo, useState } from 'react'
import { useLocation } from '@/navegacion'
import useRecurso from './useRecurso'

const ESPERA_BUSQUEDA = 300

/**
 * Lista por páginas (E78): la API busca, filtra, ordena y cuenta sobre todos los registros y envía solo una página.
 * Devuelve los datos de la pantalla como useRecurso y, además, `f` para BarraFiltros y las tarjetas (con la misma forma
 * que useFiltrosLista), la paginación y el orden para Tabla, y exportar() con todas las filas que pasan los filtros.
 *
 * cargador: (params) => respuesta con `lista` ({ pagina, paginas, total, sin_filtros, conteos, opciones }).
 * config (estable):
 *  - filtros: [{ clave, etiqueta, todos?, opciones?, rotulo?: (valor) => texto, alReves? }]. Sin opciones, usa las que envía la API.
 *  - tarjetas: claves de las tarjetas que filtran. Si se llega con navigate(ruta, { state: { tarjeta } }), se abre con esa.
 *    Con state: { buscar } se abre con ese texto ya buscado (V8).
 *  - porPagina y orden inicial ({ clave, dir }).
 * extra: parámetros propios de la pantalla. Con null no se pide nada (por ejemplo, una pestaña cerrada).
 */
export default function useListaPaginada(cargador, { filtros = [], tarjetas = [], porPagina, orden: ordenInicial = null } = {}, extra) {
  const { tarjeta: desde, buscar: buscado } = useLocation().state ?? {}
  const [valores, setValores] = useState({})
  const [busqueda, setBusqueda] = useState(typeof buscado === 'string' ? buscado : '')
  const [buscar, setBuscar] = useState(busqueda.trim())
  const [tarjeta, setTarjeta] = useState(() => (tarjetas.includes(desde) ? desde : null))
  const [orden, setOrden] = useState(ordenInicial)
  const [pagina, setPagina] = useState(1)

  // Se consulta cuando la persona deja de escribir, no con cada letra.
  useEffect(() => {
    const texto = busqueda.trim()
    if (texto === buscar) return undefined
    const t = setTimeout(() => { setBuscar(texto); setPagina(1) }, ESPERA_BUSQUEDA)
    return () => clearTimeout(t)
  }, [busqueda, buscar])

  const params = useMemo(() => ({
    pagina, por_pagina: porPagina, buscar: buscar || undefined, tarjeta: tarjeta ?? undefined, orden: orden?.clave, dir: orden?.dir,
    ...Object.fromEntries(Object.entries(valores).filter(([, v]) => v).map(([k, v]) => [`filtro_${k}`, v])),
  }), [pagina, porPagina, buscar, tarjeta, orden, valores])
  const recurso = useRecurso(() => (extra === null ? Promise.resolve(null) : cargador({ ...params, ...extra })), [JSON.stringify([params, extra])])
  const lista = recurso.datos?.lista

  // Cada cambio de filtro vuelve a la primera página.
  const reiniciar = (fn) => (...args) => { fn(...args); setPagina(1) }
  const opcionesDe = (f) => {
    if (f.opciones) return f.opciones
    const textos = lista?.opciones[f.clave] ?? []
    const elegido = valores[f.clave]
    const todos = elegido && !textos.includes(elegido) ? [...textos, elegido] : textos
    const opciones = todos.map((v) => ({ value: v, label: f.rotulo?.(v) ?? v }))
    return f.alReves ? opciones.reverse() : opciones
  }

  return {
    ...recurso,
    f: {
      filtros: filtros.map((f) => ({ ...f, opciones: opcionesDe(f), valor: valores[f.clave] ?? '' })),
      cambiar: reiniciar((clave, v) => setValores((x) => ({ ...x, [clave]: v }))),
      busqueda,
      buscar: setBusqueda,
      tarjeta,
      elegirTarjeta: reiniciar((clave) => setTarjeta((t) => (t === clave ? null : clave))),
      conteos: lista?.conteos ?? {},
      coincidencias: lista?.total ?? 0,
      total: lista?.sin_filtros ?? 0,
      activos: Object.values(valores).filter(Boolean).length + (busqueda.trim() ? 1 : 0) + (tarjeta ? 1 : 0),
      limpiar: reiniciar(() => { setValores({}); setBusqueda(''); setBuscar(''); setTarjeta(null) }),
    },
    paginacion: lista ? { current_page: lista.pagina, last_page: lista.paginas, total: lista.total } : undefined,
    irAPagina: setPagina,
    orden,
    ordenar: reiniciar((clave) => setOrden((o) => ({ clave, dir: o?.clave === clave && o.dir === 'asc' ? 'desc' : 'asc' }))),
    exportar: () => cargador({ ...params, ...extra, pagina: 1, exportar: 1 }),
  }
}
