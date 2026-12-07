import api from '../api/axios'

export const listarPlanes = () => api.get('/membresias/planes').then((r) => r.data)
export const actualizarPlan = (id, datos) => api.put(`/membresias/planes/${id}`, datos).then((r) => r.data)
export const listarSolicitudesPlan = () => api.get('/membresias/solicitudes').then((r) => r.data)
export const aplicarSolicitud = (id, referencia) => api.post(`/membresias/solicitudes/${id}/aplicar`, { referencia_pago: referencia }).then((r) => r.data)
export const rechazarSolicitud = (id, nota) => api.post(`/membresias/solicitudes/${id}/rechazar`, { nota }).then((r) => r.data)

export const miMembresia = () => api.get('/mi-membresia').then((r) => r.data)
export const solicitarPlan = (planId) => api.post('/mi-membresia/solicitud', { plan_id: planId }).then((r) => r.data)
