import api from '../api/axios'

export const obtenerConfiguracion = () => api.get('/configuracion').then((r) => r.data)
export const guardarConfiguracion = (valores) => api.put('/configuracion', { valores }).then((r) => r.data)
