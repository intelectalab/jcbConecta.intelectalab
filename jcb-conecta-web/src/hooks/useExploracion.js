import { useCallback, useState } from 'react'
import toast from 'react-hot-toast'
import { alternarFavorito } from '../services/catalogo'
import { mensajeError } from '../utils/errores'

/** Ficha abierta, perfil de fabricante abierto y favoritos para las pantallas del comprador. */
export default function useExploracion(alCambiarFavorito) {
  const [fichaId, setFichaId] = useState(null)
  const [perfilId, setPerfilId] = useState(null)

  const favorito = useCallback(async (id) => {
    try {
      const r = await alternarFavorito(id)
      toast.success(r.message)
      alCambiarFavorito?.(id, r.favorito)
      return r
    } catch (e) { toast.error(mensajeError(e)); return null }
  }, [alCambiarFavorito])

  return {
    fichaId, abrir: (id) => { setPerfilId(null); setFichaId(id) }, cerrarFicha: () => setFichaId(null),
    perfilId, verFabricante: (id) => { setFichaId(null); setPerfilId(id) }, cerrarPerfil: () => setPerfilId(null),
    favorito,
  }
}
