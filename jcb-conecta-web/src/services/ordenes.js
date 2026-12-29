import api from '../api/axios'
import { aFormData } from '../utils/formulario'
import { abrirArchivo } from './archivos'

const formulario = aFormData

// Órdenes y expediente
export const listarOrdenes = (params) => api.get('/ordenes', { params }).then((r) => r.data)
export const detalleOrden = (id) => api.get(`/ordenes/${id}`).then((r) => r.data)
export const marcarHito = (id, numero) => api.post(`/ordenes/${id}/hitos`, { numero }).then((r) => r.data)
export const aceptarTerminos = (id) => api.post(`/ordenes/${id}/terminos`, { acepto: true }).then((r) => r.data)
export const subirEvidencia = (id, archivo) => api.post(`/ordenes/${id}/evidencias`, formulario({ archivo })).then((r) => r.data)
export const calificarOrden = (id, estrellas, comentario) => api.post(`/ordenes/${id}/calificacion`, { estrellas, comentario }).then((r) => r.data)
export const registrarSaldo = (id, datos) => api.post(`/ordenes/${id}/saldo`, datos).then((r) => r.data)
export const resolverSaldo = (id, accion, motivo) => api.post(`/ordenes/${id}/saldo/decision`, { accion, motivo }).then((r) => r.data)
export const abrirDocumentoOrden = (id, clave, nombre) => abrirArchivo(`/ordenes/${id}/documentos/${clave}`, `${nombre}.pdf`)

// ADVANCE CONTROL y Mis anticipos
export const listarAnticipos = (params) => api.get('/anticipos', { params }).then((r) => r.data)
export const registrarAnticipo = (datos) => api.post('/anticipos', formulario(datos)).then((r) => r.data)
export const accionAnticipo = (id, accion, extra = {}) => api.post(`/anticipos/${id}/accion`, { accion, ...extra }).then((r) => r.data)
export const ordenesVinculables = (id) => api.get(`/anticipos/${id}/ordenes`).then((r) => r.data)
export const leerComprobante = (id) => api.get(`/anticipos/${id}/comprobante`, { responseType: 'blob' }).then((r) => r.data)
export const abrirComprobante = (id, nombre) => abrirArchivo(`/anticipos/${id}/comprobante`, nombre)

// Recepción y planificación
export const listarRecepcion = (params) => api.get('/recepcion', { params }).then((r) => r.data)
export const registrarRecepcion = (id, datos) => api.post(`/recepcion/${id}`, datos).then((r) => r.data)
export const obtenerPlanificacion = (params) => api.get('/planificacion', { params }).then((r) => r.data)
