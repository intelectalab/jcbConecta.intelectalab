import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { obtenerContadores } from '../services/paneles'

/** Contadores del menú (pendientes por módulo). Se actualizan al navegar y cada minuto. */
export default function useContadores() {
  const [contadores, setContadores] = useState({})
  const { pathname } = useLocation()
  useEffect(() => {
    let vigente = true
    const cargar = () => obtenerContadores().then((c) => vigente && setContadores(c)).catch(() => {})
    cargar()
    const t = setInterval(cargar, 60000)
    return () => { vigente = false; clearInterval(t) }
  }, [pathname])
  return contadores
}
