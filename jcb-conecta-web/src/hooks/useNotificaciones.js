import { useCallback, useEffect, useState } from 'react'
import { leerTodas, listarNotificaciones } from '../services/notificaciones'
import { viendoComo } from '../utils/almacenSesion'

const INTERVALO_MS = 60000

/** Bandeja de notificaciones con consulta periódica para la campana. */
export default function useNotificaciones() {
  const [bandeja, setBandeja] = useState({ no_leidas: 0, items: [] })

  const recargar = useCallback(() => listarNotificaciones().then(setBandeja).catch(() => {}), [])

  useEffect(() => {
    recargar()
    const t = setInterval(recargar, INTERVALO_MS)
    return () => clearInterval(t)
  }, [recargar])

  const marcarLeidas = useCallback(async () => {
    if (viendoComo()) return // V5: los avisos de otro usuario no se marcan como leídos
    await leerTodas()
    await recargar()
  }, [recargar])

  return { ...bandeja, recargar, marcarLeidas }
}
