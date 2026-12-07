import { useCallback, useEffect, useRef, useState } from 'react'
import { mensajeError } from '../utils/errores'

/** Carga datos con estado de carga, error y recarga. */
export default function useRecurso(cargador, dependencias = []) {
  const [datos, setDatos] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const ultimo = useRef(0)

  const recargar = useCallback(async () => {
    const id = ++ultimo.current
    setCargando(true)
    setError(null)
    try {
      const r = await cargador()
      if (id === ultimo.current) setDatos(r)
    } catch (e) {
      if (id === ultimo.current) setError(mensajeError(e))
    } finally {
      if (id === ultimo.current) setCargando(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencias)

  useEffect(() => { recargar() }, [recargar])

  return { datos, setDatos, cargando, error, recargar }
}
