import api from '../api/axios'
import { aFormData } from '../utils/formulario'
import { abrirArchivo } from './archivos'

const formulario = aFormData

// Almacén
export const obtenerAlmacen = (params) => api.get('/almacen', { params }).then((r) => r.data)
export const registrarIngreso = (datos) => api.post('/almacen/ingresos', datos).then((r) => r.data)
export const registrarSalida = (id, datos) => api.post(`/almacen/${id}/salida`, datos).then((r) => r.data)
export const solicitarAjusteKardex = (datos) => api.post('/almacen/ajustes', datos).then((r) => r.data)
export const revertirMovimiento = (id, motivo) => api.post(`/almacen/movimientos/${id}/revertir`, { motivo }).then((r) => r.data)
export const aprobarMovimiento = (id) => api.post(`/almacen/movimientos/${id}/aprobar`).then((r) => r.data)
export const rechazarMovimiento = (id, motivo) => api.post(`/almacen/movimientos/${id}/rechazar`, { motivo }).then((r) => r.data)

// Embalaje y envío
export const listarEnvios = (params) => api.get('/envios', { params }).then((r) => r.data)
export const guardarEnvio = (id, datos) => api.post(`/envios/${id}`, formulario(datos)).then((r) => r.data)
export const abrirFotoEnvio = (id) => abrirArchivo(`/envios/${id}/foto`, 'embalaje')

// Pagos al fabricante
export const listarPagosFabricante = (params) => api.get('/pagos-fabricante', { params }).then((r) => r.data)
export const detallePagosFabricante = (id) => api.get(`/pagos-fabricante/${id}`).then((r) => r.data)
export const solicitarPagoFabricante = (id, datos) => api.post(`/pagos-fabricante/${id}/solicitudes`, datos).then((r) => r.data)
export const aprobarSolicitudPago = (s) => api.post(`/pagos-fabricante/solicitudes/${s}/aprobar`).then((r) => r.data)
export const rechazarSolicitudPago = (s, motivo) => api.post(`/pagos-fabricante/solicitudes/${s}/rechazar`, { motivo }).then((r) => r.data)
export const registrarPagoFabricante = (s, datos) => api.post(`/pagos-fabricante/solicitudes/${s}/pago`, formulario(datos)).then((r) => r.data)
export const proponerAjusteFabricante = (id, datos) => api.post(`/pagos-fabricante/${id}/ajustes`, datos).then((r) => r.data)
export const aprobarAjusteFabricante = (a) => api.post(`/pagos-fabricante/ajustes/${a}/aprobar`).then((r) => r.data)
export const rechazarAjusteFabricante = (a, motivo) => api.post(`/pagos-fabricante/ajustes/${a}/rechazar`, { motivo }).then((r) => r.data)
export const listarMisPagos = () => api.get('/mis-pagos').then((r) => r.data)

// Compras y trading (modalidad B)
export const listarTrading = (params) => api.get('/trading', { params }).then((r) => r.data)
export const pasoTrading = (id, paso, datos) => api.post(`/trading/${id}/${paso}`, datos ? formulario(datos) : undefined).then((r) => r.data)
export const abrirDocumentoTrading = (id, tipo, nombre) => abrirArchivo(`/trading/${id}/documentos/${tipo}`, nombre)
export const abrirComprobantePago = (pago, nombre) => abrirArchivo(`/pagos-fabricante/comprobantes/${pago}`, nombre)

// Portal de la empresa
export const obtenerEstadoCuenta = () => api.get('/estado-cuenta').then((r) => r.data)
export const abrirEstadoCuentaPdf = () => abrirArchivo('/estado-cuenta/pdf', 'Estado de cuenta.pdf')
export const listarProveedores = () => api.get('/mis-proveedores').then((r) => r.data)
export const recomprar = (orden) => api.post(`/mis-proveedores/recompra/${orden}`).then((r) => r.data)
export const listarClientes = () => api.get('/mis-clientes').then((r) => r.data)

// Puntos de control de la inspección (Configuración, F2-3)
export const listarPuntosControl = () => api.get('/puntos-control').then((r) => r.data)
export const agregarPuntoControl = (datos) => api.post('/puntos-control', datos).then((r) => r.data)
export const cambiarPuntoControl = (id, datos) => api.patch(`/puntos-control/${id}`, datos).then((r) => r.data)

// Consolidación y exportación (F2-4)
export const listarExportacion = () => api.get('/exportacion').then((r) => r.data)
export const crearConsolidado = (datos) => api.post('/exportacion', datos).then((r) => r.data)
export const guardarConsolidado = (id, datos) => api.patch(`/exportacion/${id}`, datos).then((r) => r.data)
export const eliminarConsolidado = (id) => api.delete(`/exportacion/${id}`).then((r) => r.data)
export const avanzarTramo = (id, datos) => api.post(`/exportacion/${id}/tramo`, datos).then((r) => r.data)
export const subirDocumentoExportacion = (id, tipo, datos) => api.post(`/exportacion/${id}/documentos/${tipo}`, formulario(datos)).then((r) => r.data)
export const abrirDocumentoExportacion = (id, tipo, nombre) => abrirArchivo(`/exportacion/${id}/documentos/${tipo}`, nombre)
export const obtenerSeguimiento = () => api.get('/seguimiento-exportacion').then((r) => r.data)
export const listarTramosExportacion = () => api.get('/tramos-exportacion').then((r) => r.data)
export const agregarTramoExportacion = (datos) => api.post('/tramos-exportacion', datos).then((r) => r.data)
export const cambiarTramoExportacion = (id, datos) => api.patch(`/tramos-exportacion/${id}`, datos).then((r) => r.data)
