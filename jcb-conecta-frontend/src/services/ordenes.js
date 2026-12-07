import api from '../api/axios'
import { aFormData } from '../utils/formulario'
import { abrirArchivo } from './archivos'

const formulario = aFormData

// Órdenes y expediente
export const listarOrdenes = () => api.get('/ordenes').then((r) => r.data)
export const detalleOrden = (id) => api.get(`/ordenes/${id}`).then((r) => r.data)
export const marcarHito = (id, numero) => api.post(`/ordenes/${id}/hitos`, { numero }).then((r) => r.data)
export const aceptarTerminos = (id) => api.post(`/ordenes/${id}/terminos`, { acepto: true }).then((r) => r.data)
export const subirEvidencia = (id, archivo) => api.post(`/ordenes/${id}/evidencias`, formulario({ archivo })).then((r) => r.data)
export const reportarIncidencia = (id, descripcion) => api.post(`/ordenes/${id}/incidencias`, { descripcion }).then((r) => r.data)
export const responderIncidencia = (id, incidencia, respuesta) => api.post(`/ordenes/${id}/incidencias/${incidencia}/responder`, { respuesta }).then((r) => r.data)
export const resolverIncidencia = (id, incidencia, resolucion) => api.post(`/ordenes/${id}/incidencias/${incidencia}/resolver`, { resolucion }).then((r) => r.data)
export const calificarOrden = (id, estrellas, comentario) => api.post(`/ordenes/${id}/calificacion`, { estrellas, comentario }).then((r) => r.data)
export const registrarSaldo = (id, referencia) => api.post(`/ordenes/${id}/saldo`, { referencia }).then((r) => r.data)
export const abrirDocumentoOrden = (id, clave, nombre) => abrirArchivo(`/ordenes/${id}/documentos/${clave}`, `${nombre}.pdf`)

// ADVANCE CONTROL y Mis anticipos
export const listarAnticipos = () => api.get('/anticipos').then((r) => r.data)
export const registrarAnticipo = (datos) => api.post('/anticipos', formulario(datos)).then((r) => r.data)
export const accionAnticipo = (id, accion, ordenId) => api.post(`/anticipos/${id}/accion`, { accion, orden_id: ordenId }).then((r) => r.data)
export const ordenesVinculables = (id) => api.get(`/anticipos/${id}/ordenes`).then((r) => r.data)
export const abrirComprobante = (id, nombre) => abrirArchivo(`/anticipos/${id}/comprobante`, nombre)

// Recepción y planificación
export const listarRecepcion = () => api.get('/recepcion').then((r) => r.data)
export const registrarRecepcion = (id, datos) => api.post(`/recepcion/${id}`, datos).then((r) => r.data)
export const obtenerPlanificacion = () => api.get('/planificacion').then((r) => r.data)
