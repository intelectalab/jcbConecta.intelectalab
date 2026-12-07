import api from '../api/axios'
import { aFormData } from '../utils/formulario'
import { abrirArchivo } from './archivos'

const formulario = aFormData

// Almacén
export const obtenerAlmacen = () => api.get('/almacen').then((r) => r.data)
export const registrarIngreso = (datos) => api.post('/almacen/ingresos', datos).then((r) => r.data)
export const registrarSalida = (id, datos) => api.post(`/almacen/${id}/salida`, datos).then((r) => r.data)

// Embalaje y envío
export const listarEnvios = () => api.get('/envios').then((r) => r.data)
export const guardarEnvio = (id, datos) => api.post(`/envios/${id}`, formulario(datos)).then((r) => r.data)
export const abrirFotoEnvio = (id) => abrirArchivo(`/envios/${id}/foto`, 'embalaje')

// Pagos al fabricante
export const listarPagosFabricante = () => api.get('/pagos-fabricante').then((r) => r.data)
export const detallePagosFabricante = (id) => api.get(`/pagos-fabricante/${id}`).then((r) => r.data)
export const registrarPagoFabricante = (id, datos) => api.post(`/pagos-fabricante/${id}`, formulario(datos)).then((r) => r.data)
export const abrirComprobantePago = (pago, nombre) => abrirArchivo(`/pagos-fabricante/comprobantes/${pago}`, nombre)

// Portal de la empresa
export const obtenerEstadoCuenta = () => api.get('/estado-cuenta').then((r) => r.data)
export const abrirEstadoCuentaPdf = () => abrirArchivo('/estado-cuenta/pdf', 'Estado de cuenta.pdf')
export const listarProveedores = () => api.get('/mis-proveedores').then((r) => r.data)
export const recomprar = (orden) => api.post(`/mis-proveedores/recompra/${orden}`).then((r) => r.data)
export const listarClientes = () => api.get('/mis-clientes').then((r) => r.data)
