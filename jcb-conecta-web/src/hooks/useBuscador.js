import { useEffect, useState } from 'react'
import { buscarGlobal } from '../services/catalogo'

/** Texto de búsqueda con espera (debounce) para no consultar en cada tecla. */
export default function useBuscador(espera = 350) {
  const [texto, setTexto] = useState('')
  const [aplicado, setAplicado] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setAplicado(texto.trim()), espera)
    return () => clearTimeout(t)
  }, [texto, espera])
  return { texto, setTexto, aplicado }
}

/** Resultados de la búsqueda global para el texto indicado (desde 2 letras). Si falla queda sin resultados. */
export function useBusquedaGlobal(texto) {
  const [resultados, setResultados] = useState(null)
  useEffect(() => {
    if (texto.length < 2) return undefined
    let vigente = true
    buscarGlobal(texto).then((r) => vigente && setResultados(r)).catch(() => vigente && setResultados({}))
    return () => { vigente = false }
  }, [texto])
  return resultados
}
