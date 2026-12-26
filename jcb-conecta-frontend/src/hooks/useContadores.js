import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { obtenerContadores } from '../services/paneles'

const EVENTO = 'jcb:contadores'
/** Pide actualizar los contadores sin esperar a navegar (por ejemplo, al agregar al carrito desde una ficha). */
export const pedirContadores = () => window.dispatchEvent(new Event(EVENTO))

/** Contadores del menú (pendientes por módulo). Se actualizan al navegar, cada minuto y cuando se piden. */
export default function useContadores() {
  const [contadores, setContadores] = useState({})
  const { pathname } = useLocation()
  useEffect(() => {
    let vigente = true
    const cargar = () => obtenerContadores().then((c) => vigente && setContadores(c)).catch(() => {})
    cargar()
    const t = setInterval(cargar, 60000)
    window.addEventListener(EVENTO, cargar)
    return () => { vigente = false; clearInterval(t); window.removeEventListener(EVENTO, cargar) }
  }, [pathname])
  return contadores
}
