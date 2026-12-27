import api from '../api/axios'

// Diseño de la web para todas las personas (D-52). Se lee sin ingresar; lo publica solo un administrador.
export const obtenerDiseno = () => api.get('/publico/diseno').then((r) => r.data)
export const publicarDiseno = (campos) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(campos)) if (v !== null && v !== undefined) f.append(k, v)
  return api.post('/diseno', f).then((r) => r.data)
}
export const direccionLogo = (ruta) => `${api.defaults.baseURL}${ruta}`
