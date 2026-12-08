import api from '../api/axios'

export const listarEquipo = () => api.get('/equipo').then((r) => r.data)
export const agregarUsuario = (datos) => api.post('/equipo', datos).then((r) => r.data)
export const actualizarUsuario = (id, datos) => api.patch(`/equipo/${id}`, datos).then((r) => r.data)
export const reenviarAcceso = (id) => api.post(`/equipo/${id}/reenviar-acceso`).then((r) => r.data)
export const obtenerMatrizPermisos = () => api.get('/equipo/permisos').then((r) => r.data)
export const guardarPermiso = (rolId, modulo, nivel) => api.put('/equipo/permisos', { rol_id: rolId, modulo, nivel: nivel || null }).then((r) => r.data)
