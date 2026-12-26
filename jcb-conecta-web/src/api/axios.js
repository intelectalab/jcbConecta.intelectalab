import axios from 'axios'
import { leerToken } from '../utils/almacenSesion'

/** Instancia única de axios: lee NEXT_PUBLIC_API_URL y agrega el token de sesión. */
const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  headers: { Accept: 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = config.tokenTemporal ?? leerToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (r) => r,
  (error) => {
    // Sesión vencida, cerrada por inactividad o usuario desactivado: avisar a AuthContext.
    if (error.response?.status === 401 && !error.config?.tokenTemporal && !error.config?.url?.startsWith('/auth/login')) {
      window.dispatchEvent(new CustomEvent('sesion-finalizada', { detail: error.response.data?.message }))
    }
    return Promise.reject(error)
  },
)

export default api
