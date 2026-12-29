import { useCallback, useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { fichaAdmin, fichaProducto, perfilFabricante } from '../services/catalogo'
import { mensajeError } from '../utils/errores'

/**
 * Carga la ficha de un producto: la del catálogo o, con admin, la de JCB (incluye productos sin publicar).
 * alFallar: se llama si no se puede ver, para cerrar la ventana. origen 'cotizacion': la consulta no cuenta como visita.
 * enSilencio: la ficha solo complementa la pantalla; si no se puede ver, no se avisa.
 */
export default function useFicha(id, admin = false, { alFallar, origen, enSilencio = false } = {}) {
  const [ficha, setFicha] = useState(null)
  const fallar = useRef(alFallar)
  useEffect(() => { fallar.current = alFallar }, [alFallar])
  const pedir = useCallback(() => (admin ? fichaAdmin(id) : fichaProducto(id, origen)), [id, admin, origen])
  useEffect(() => {
    if (!id) return undefined
    let vigente = true
    pedir().then((d) => vigente && setFicha(d)).catch((e) => { if (vigente && !enSilencio) { toast.error(mensajeError(e)); fallar.current?.() } })
    return () => { vigente = false; setFicha(null) }
  }, [id, pedir, enSilencio])
  const recargar = useCallback(() => pedir().then(setFicha).catch((e) => toast.error(mensajeError(e))), [pedir])
  return { ficha, setFicha, recargar }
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
