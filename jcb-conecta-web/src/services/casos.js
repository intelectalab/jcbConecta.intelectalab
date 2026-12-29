import api from '../api/axios'
import { aFormData } from '../utils/formulario'
import { abrirArchivo } from './archivos'

// Reclamos, devoluciones y cancelaciones (P-57, P-58)
export const listarCasos = (filtros = {}) => api.get('/casos', { params: filtros }).then((r) => r.data)
export const opcionesCasos = () => api.get('/casos/opciones').then((r) => r.data)
export const detalleCaso = (id) => api.get(`/casos/${id}`).then((r) => r.data)
export const abrirCaso = (ordenId, datos) => api.post(`/ordenes/${ordenId}/casos`, aFormData(datos)).then((r) => r.data)
export const responderCaso = (id, datos) => api.post(`/casos/${id}/mensajes`, aFormData(datos)).then((r) => r.data)
export const analizarCaso = (id, areaId, pedirSolucion = false) => api.post(`/casos/${id}/analizar`, { area_rol_id: areaId || null, pedir_solucion: pedirSolucion }).then((r) => r.data)
export const proponerSolucion = (id, propuesta, texto) => api.post(`/casos/${id}/proponer`, { propuesta, texto }).then((r) => r.data)
export const cerrarCaso = (id, datos) => api.post(`/casos/${id}/cerrar`, datos).then((r) => r.data)
export const responderCancelacion = (id, acepta, comentario) => api.post(`/casos/${id}/cancelacion/responder`, { acepta, comentario }).then((r) => r.data)
export const aprobarCancelacion = (id, resolucion) => api.post(`/casos/${id}/cancelacion/aprobar`, { resolucion }).then((r) => r.data)
export const rechazarCancelacion = (id, resolucion) => api.post(`/casos/${id}/cancelacion/rechazar`, { resolucion }).then((r) => r.data)
export const abrirAdjuntoCaso = (mensaje, nombre) => abrirArchivo(`/casos/adjuntos/${mensaje}`, nombre)

// Feriados (Configuración, P-60)
export const listarFeriados = (anio) => api.get('/feriados', { params: { anio } }).then((r) => r.data)
export const agregarFeriado = (datos) => api.post('/feriados', datos).then((r) => r.data)
export const quitarFeriado = (id) => api.delete(`/feriados/${id}`).then((r) => r.data)
