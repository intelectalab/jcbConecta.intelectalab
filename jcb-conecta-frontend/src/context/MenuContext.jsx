import { createContext, useContext } from 'react'

/** Menú del usuario (GET /api/menu). Lo carga ProtectedRoute y lo usan Sidebar y la barra superior. */
export const MenuContext = createContext({ secciones: [], inicio: null })

// eslint-disable-next-line react-refresh/only-export-components
export const useMenu = () => useContext(MenuContext)
