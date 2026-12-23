import { useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'

const TODOS = ''
const normalizar = (v) => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/**
 * Filtros de una lista en el navegador: desplegables, búsqueda por texto y tarjetas que filtran.
 *
 * config:
 *  - filtros: [{ clave, etiqueta, valor: (fila) => texto, opciones?: [{ value, label }], todos?: 'Todos los …' }]
 *    Sin opciones, se arman con los valores presentes en la lista.
 *  - tarjetas: [{ clave, prueba: (fila) => boolean, suma?: (fila) => número }]. Al elegir una, la lista muestra solo esas filas.
 *    Con suma, el conteo de la tarjeta es la suma de ese valor (por ejemplo, montos) en vez de la cantidad de filas.
 *  - texto: (fila) => [campos donde buscar].
 *  - tarjetaInicial: clave de la tarjeta elegida al abrir la pantalla (por ejemplo, los casos en curso).
 *    Si se llega desde otra pantalla con navigate(ruta, { state: { tarjeta } }) y esa clave existe, se abre con esa tarjeta.
 *    Con state: { buscar } se abre con ese texto ya buscado (V8).
 *
 * Los números de cada tarjeta (conteo) se calculan sobre la lista ya filtrada por los desplegables y la búsqueda,
 * así se actualizan con cada filtro.
 */
export default function useFiltrosLista(filas, { filtros = [], tarjetas = [], texto, tarjetaInicial = null } = {}) {
  const [valores, setValores] = useState({})
  const { tarjeta: desde, buscar } = useLocation().state ?? {}
  const [busqueda, setBusqueda] = useState(typeof buscar === 'string' ? buscar : '')
  const [tarjeta, setTarjeta] = useState(() => (tarjetas.some((t) => t.clave === desde) ? desde : tarjetaInicial))
  const lista = useMemo(() => filas ?? [], [filas])

  const opciones = useMemo(() => Object.fromEntries(filtros.map((f) => {
    if (f.opciones) return [f.clave, f.opciones]
    const unicos = [...new Set(lista.map(f.valor).filter((v) => v !== null && v !== undefined && v !== ''))]
    return [f.clave, unicos.sort((a, b) => String(a).localeCompare(String(b), 'es')).map((v) => ({ value: String(v), label: String(v) }))]
  })), [filtros, lista])

  // Filas que pasan los desplegables y la búsqueda (sin la tarjeta): base de los conteos.
  const base = useMemo(() => {
    const q = normalizar(busqueda.trim())
    return lista.filter((fila) => filtros.every((f) => !valores[f.clave] || String(f.valor(fila) ?? '') === valores[f.clave])
      && (!q || !texto || texto(fila).some((v) => normalizar(v).includes(q))))
  }, [lista, filtros, valores, busqueda, texto])

  const elegida = tarjetas.find((t) => t.clave === tarjeta)
  const filtrados = useMemo(() => (elegida ? base.filter(elegida.prueba) : base), [base, elegida])
  const conteos = useMemo(() => Object.fromEntries(tarjetas.map((t) => {
    const filas = base.filter(t.prueba)
    return [t.clave, t.suma ? filas.reduce((total, fila) => total + (Number(t.suma(fila)) || 0), 0) : filas.length]
  })), [tarjetas, base])
  const activos = Object.values(valores).filter(Boolean).length + (busqueda.trim() ? 1 : 0) + (tarjeta ? 1 : 0)

  return {
    filtrados,
    total: lista.length,
    conteos,
    tarjeta,
    elegirTarjeta: (clave) => setTarjeta((t) => (t === clave ? null : clave)),
    filtros: filtros.map((f) => ({ ...f, opciones: opciones[f.clave], valor: valores[f.clave] ?? TODOS })),
    cambiar: (clave, v) => setValores((x) => ({ ...x, [clave]: v })),
    busqueda,
    buscar: setBusqueda,
    activos,
    limpiar: () => { setValores({}); setBusqueda(''); setTarjeta(null) },
  }
}
