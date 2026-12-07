import { useCallback } from 'react'
import { useMenu } from '../context/MenuContext'
import { obtenerMenu } from '../services/auth'
import useRecurso from './useRecurso'

/** ¿El menú del usuario tiene esta ruta? Para mostrar solo los enlaces a pantallas que el rol puede abrir (E20). */
export default function useRutas() {
  const { secciones } = useMenu()
  return useCallback((ruta) => secciones.some((s) => s.items.some((i) => ruta === i.ruta || ruta.startsWith(`${i.ruta}/`))), [secciones])
}

/** Menú del rol del usuario (secciones, pantallas e inicio), con error y reintento. */
export function useCargaMenu() {
  return useRecurso(obtenerMenu)
}
