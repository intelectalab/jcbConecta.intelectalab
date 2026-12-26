import api from '../api/axios'
import { aFormData } from '../utils/formulario'
import { abrirArchivo } from './archivos'

// Membresías (JCB): planes, cobros, cupones y tipo de cambio (F2-5).
export const listarPlanes = () => api.get('/membresias/planes').then((r) => r.data)
export const actualizarPlan = (id, datos) => api.put(`/membresias/planes/${id}`, datos).then((r) => r.data)
export const listarCobros = () => api.get('/membresias/cobros').then((r) => r.data)
export const aprobarCobro = (id) => api.post(`/membresias/cobros/${id}/aprobar`).then((r) => r.data)
export const rechazarCobro = (id, nota) => api.post(`/membresias/cobros/${id}/rechazar`, { nota }).then((r) => r.data)
export const listarCupones = () => api.get('/membresias/cupones').then((r) => r.data)
export const guardarCupon = (id, datos) => (id ? api.put(`/membresias/cupones/${id}`, datos) : api.post('/membresias/cupones', datos)).then((r) => r.data)
export const eliminarCupon = (id) => api.delete(`/membresias/cupones/${id}`).then((r) => r.data)
export const listarTiposCambio = () => api.get('/membresias/tipos-cambio').then((r) => r.data)
export const registrarTipoCambio = (datos) => api.post('/membresias/tipos-cambio', datos).then((r) => r.data)
export const abrirVoucher = (cobro) => abrirArchivo(`/cobros/${cobro.id}/comprobante`, `voucher-${cobro.codigo}`)
export const empresasConPlan = () => api.get('/membresias/empresas').then((r) => r.data)
export const crearEnlacePago = (datos) => api.post('/membresias/enlaces', datos).then((r) => r.data)

// Mi membresía (comprador o fabricante).
export const miMembresia = () => api.get('/mi-membresia').then((r) => r.data)
export const calcularMembresia = (datos) => api.post('/mi-membresia/calcular', datos).then((r) => r.data)
export const pagarMembresia = (datos) => api.post('/mi-membresia/pagos', aFormData(datos)).then((r) => r.data)
export const miEnlacePago = (datos) => api.post('/mi-membresia/enlace', datos).then((r) => r.data)
export const anularPago = (id) => api.post(`/mi-membresia/pagos/${id}/anular`).then((r) => r.data)
