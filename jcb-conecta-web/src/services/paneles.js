import api from '../api/axios'

export const obtenerContadores = () => api.get('/menu/contadores').then((r) => r.data)
export const obtenerCentroControl = (params) => api.get('/centro-control', { params }).then((r) => r.data)
/** detalle: con las órdenes una por una; solo hace falta para exportar. */
export const obtenerReportes = (desde, hasta, detalle = false) => api.get('/reportes', { params: { desde: desde || undefined, hasta: hasta || undefined, detalle: detalle ? undefined : 'no' } }).then((r) => r.data)
export const obtenerInicio = () => api.get('/inicio').then((r) => r.data)

// Referidos
export const obtenerReferidos = () => api.get('/referidos').then((r) => r.data)
export const avanzarReferido = (id, estado) => api.post(`/referidos/${id}/estado`, { estado }).then((r) => r.data)
export const configurarReferidos = (datos) => api.put('/referidos/configuracion', datos).then((r) => r.data)
export const obtenerRecomienda = () => api.get('/recomienda').then((r) => r.data)
export const recomendarEmpresa = (datos) => api.post('/recomienda', datos).then((r) => r.data)
export const canjearPremio = (premioId) => api.post('/recomienda/canje', { premio_id: premioId }).then((r) => r.data)

// Ayuda, soporte y comunicados
export const obtenerAyuda = () => api.get('/ayuda').then((r) => r.data)
export const abrirTicket = (datos) => api.post('/ayuda/tickets', datos).then((r) => r.data)
export const responderTicket = (id, mensaje) => api.post(`/ayuda/tickets/${id}/mensajes`, { mensaje }).then((r) => r.data)
export const cerrarTicket = (id) => api.post(`/ayuda/tickets/${id}/cerrar`).then((r) => r.data)
export const alternarPaso = (paso) => api.post(`/ayuda/pasos/${paso}`).then((r) => r.data)
export const obtenerComunicados = () => api.get('/comunicados').then((r) => r.data)
export const enviarComunicado = (datos) => api.post('/comunicados', datos).then((r) => r.data)
