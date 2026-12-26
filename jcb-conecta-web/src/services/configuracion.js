import api from '../api/axios'

export const obtenerConfiguracion = () => api.get('/configuracion').then((r) => r.data)
export const guardarConfiguracion = (valores) => api.put('/configuracion', { valores }).then((r) => r.data)

// Impuestos de Perú y Venezuela (V9)
export const listarImpuestos = () => api.get('/tributos').then((r) => r.data)
export const guardarImpuesto = (id, datos) => (id ? api.put(`/tributos/${id}`, datos) : api.post('/tributos', datos)).then((r) => r.data)
