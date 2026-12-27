import { useState } from 'react'
import toast from 'react-hot-toast'
import { guardarConfiguracion, obtenerConfiguracion } from '../services/configuracion'
import { erroresCampos, mensajeError } from '../utils/errores'
import useRecurso from './useRecurso'

/** Parámetros de configuración con edición local y guardado de los cambios. */
export default function useConfiguracion() {
  const recurso = useRecurso(obtenerConfiguracion)
  const [editados, setEditados] = useState({})
  const [errores, setErrores] = useState({})
  const [guardando, setGuardando] = useState(false)

  const originales = Object.fromEntries((recurso.datos ?? []).flatMap((g) => g.parametros.map((p) => [p.clave, p.valor])))
  const valores = { ...originales, ...editados }
  const cambios = Object.fromEntries(Object.entries(editados).filter(([k, v]) => String(v) !== String(originales[k])))

  const guardar = async () => {
    setGuardando(true); setErrores({})
    try {
      const r = await guardarConfiguracion(cambios)
      recurso.setDatos(r.grupos)
      setEditados({})
      toast.success(r.message)
    } catch (e) {
      setErrores(Object.fromEntries(Object.entries(erroresCampos(e)).map(([k, v]) => [k.replace('valores.', ''), v])))
      toast.error(mensajeError(e))
    } finally { setGuardando(false) }
  }

  return { ...recurso, valores, cambiar: (k, v) => setEditados((x) => ({ ...x, [k]: v })), cambios, hayCambios: Object.keys(cambios).length > 0, guardar, guardando, errores }
}
