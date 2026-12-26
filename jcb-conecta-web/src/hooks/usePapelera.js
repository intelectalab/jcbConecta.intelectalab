import { useState } from 'react'
import toast from 'react-hot-toast'
import { listarEntidadesPapelera, listarPapelera, restaurarRegistro } from '../services/papelera'
import { mensajeError } from '../utils/errores'
import useBuscador from './useBuscador'
import useRecurso from './useRecurso'

export default function usePapelera() {
  const entidades = useRecurso(listarEntidadesPapelera)
  const [elegida, setElegida] = useState(null)
  const [pagina, setPagina] = useState(1)
  const buscador = useBuscador()

  const entidad = elegida ?? entidades.datos?.[0]?.clave ?? null

  const registros = useRecurso(
    () => (entidad ? listarPapelera(entidad, { q: buscador.aplicado || undefined, page: pagina }) : Promise.resolve(null)),
    [entidad, buscador.aplicado, pagina],
  )

  const restaurar = async (id) => {
    try {
      const r = await restaurarRegistro(entidad, id)
      toast.success(r.message)
      registros.recargar()
    } catch (e) { toast.error(mensajeError(e)) }
  }

  return { entidades, entidad, setEntidad: (e) => { setElegida(e); setPagina(1) }, registros, setPagina, buscador, restaurar }
}
