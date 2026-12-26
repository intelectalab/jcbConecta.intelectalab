import { createContext, useContext } from 'react'

/** Ventanas que se abren al pulsar un nombre (producto o empresa) desde cualquier pantalla. Las muestra AnfitrionVida. */
export const VidaContext = createContext(null)

// eslint-disable-next-line react-refresh/only-export-components
export const useVida = () => useContext(VidaContext)
