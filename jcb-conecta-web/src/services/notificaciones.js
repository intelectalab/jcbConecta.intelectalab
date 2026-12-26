import api from '../api/axios'

export const listarNotificaciones = () => api.get('/notificaciones').then((r) => r.data)
export const leerTodas = () => api.post('/notificaciones/leer-todas').then((r) => r.data)
