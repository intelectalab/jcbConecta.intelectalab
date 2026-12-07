import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { fichaAdmin, fichaProducto, perfilFabricante } from '../services/catalogo'
import { mensajeError } from '../utils/errores'

/** Carga la ficha de un producto: la del catálogo o, con admin, la de JCB (incluye productos sin publicar). */
export default function useFicha(id, admin = false) {
  const [ficha, setFicha] = useState(null)
  useEffect(() => {
    if (!id) return undefined
    let vigente = true
    const cargador = admin ? fichaAdmin : fichaProducto
    cargador(id).then((d) => vigente && setFicha(d)).catch((e) => toast.error(mensajeError(e)))
    return () => { vigente = false; setFicha(null) }
  }, [id, admin])
  return { ficha, setFicha }
}

/** Perfil público del fabricante (sin dirección ni contacto directo). */
export function usePerfilFabricante(id) {
  const [perfil, setPerfil] = useState(null)
  useEffect(() => {
    if (!id) return undefined
    let vigente = true
    perfilFabricante(id).then((d) => vigente && setPerfil(d)).catch((e) => toast.error(mensajeError(e)))
    return () => { vigente = false; setPerfil(null) }
  }, [id])
  return perfil
}
