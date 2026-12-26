import api from '../api/axios'

export const listarCotizaciones = (estado) => api.get('/cotizaciones', { params: { estado: estado || undefined } }).then((r) => r.data)
export const detalleCotizacion = (id) => api.get(`/cotizaciones/${id}`).then((r) => r.data)
export const usoCotizaciones = () => api.get('/cotizaciones/uso').then((r) => r.data)
export const solicitarCotizacion = (datos) => api.post('/cotizaciones', datos).then((r) => r.data)
export const responderCotizacion = (id, datos) => api.post(`/cotizaciones/${id}/responder`, datos).then((r) => r.data)
export const rechazarCotizacion = (id) => api.post(`/cotizaciones/${id}/rechazar`).then((r) => r.data)
export const enviarContraoferta = (id, precio, comentario) => api.post(`/cotizaciones/${id}/contraoferta`, { precio, comentario }).then((r) => r.data)
export const resolverContraoferta = (id, aceptar) => api.post(`/cotizaciones/${id}/contraoferta/resolver`, { aceptar }).then((r) => r.data)
export const aceptarCotizacion = (id, modalidad) => api.post(`/cotizaciones/${id}/aceptar`, { modalidad }).then((r) => r.data)

export const listarMuestras = () => api.get('/muestras').then((r) => r.data)
export const accionMuestra = (id, accion, guia) => api.post(`/muestras/${id}/accion`, { accion, guia }).then((r) => r.data)
// E44 y E45: anular (JCB, nivel «Aprobar») y la cotización en PDF.
export const anularCotizacion = (id, motivo) => api.post(`/cotizaciones/${id}/anular`, { motivo }).then((r) => r.data)
