import { useState } from 'react'
import { listarBitacora } from '../services/bitacora'
import useBuscador from './useBuscador'
import useRecurso from './useRecurso'

export default function useBitacora() {
  const buscador = useBuscador()
  const [pagina, setPagina] = useState(1)
  const [ultimoFiltro, setUltimoFiltro] = useState('')
  if (ultimoFiltro !== buscador.aplicado) { setUltimoFiltro(buscador.aplicado); setPagina(1) }
  const recurso = useRecurso(() => listarBitacora({ q: buscador.aplicado || undefined, page: pagina }), [buscador.aplicado, pagina])
  return { ...recurso, buscador, setPagina }
}
