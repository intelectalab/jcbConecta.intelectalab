import api from '../api/axios'

export const obtenerCarrito = () => api.get('/carrito').then((r) => r.data)
export const agregarAlCarrito = (datos) => api.post('/carrito', datos).then((r) => r.data)
export const cambiarItem = (id, datos) => api.patch(`/carrito/${id}`, datos).then((r) => r.data)
export const quitarItem = (id) => api.delete(`/carrito/${id}`).then((r) => r.data)
export const enviarCarrito = (datos) => api.post('/carrito/enviar', datos).then((r) => r.data)
