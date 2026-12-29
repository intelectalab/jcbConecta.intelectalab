import { useCallback, useEffect, useRef, useState } from 'react'
import { leerTodas, listarNotificaciones } from '../services/notificaciones'
import { avisarNovedad } from '../utils/celebrar'
import { viendoComo } from '../utils/almacenSesion'

const INTERVALO_MS = 60000

/** Bandeja de notificaciones con consulta periódica para la campana. */
export default function useNotificaciones() {
  const [bandeja, setBandeja] = useState({ no_leidas: 0, items: [] })

  const ultima = useRef(null) // id más alto ya visto: solo se avisa lo que llega después de abrir la aplicación

  const recargar = useCallback(() => listarNotificaciones().then((b) => {
    const mayor = Math.max(0, ...b.items.map((n) => Number(n.id) || 0))
    if (ultima.current !== null) b.items.filter((n) => !n.leida_at && Number(n.id) > ultima.current).slice(0, 2).forEach((n) => avisarNovedad(n.texto, n.enlace))
    ultima.current = Math.max(mayor, ultima.current ?? 0)
    setBandeja(b)
  }).catch(() => {}), [])

  useEffect(() => {
    recargar()
    const t = setInterval(recargar, INTERVALO_MS)
    // Al volver a la pestaña se consulta de inmediato, sin esperar el minuto.
    window.addEventListener('focus', recargar)
    return () => { clearInterval(t); window.removeEventListener('focus', recargar) }
  }, [recargar])

  const marcarLeidas = useCallback(async () => {
    if (viendoComo()) return // V5: los avisos de otro usuario no se marcan como leídos
    await leerTodas()
    await recargar()
  }, [recargar])

  return { ...bandeja, recargar, marcarLeidas }
}
