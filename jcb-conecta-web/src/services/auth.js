import api from '../api/axios'

export const ingresar = (correo, password) => api.post('/auth/login', { correo, password }).then((r) => r.data)
export const verificarDosPasos = (tokenTemporal, codigo) =>
  api.post('/auth/dos-pasos', { codigo }, { tokenTemporal }).then((r) => r.data)
export const recuperar = (correo) => api.post('/auth/recuperar', { correo }).then((r) => r.data)
export const restablecer = (datos) => api.post('/auth/restablecer', datos).then((r) => r.data)
export const salir = () => api.post('/auth/logout').then((r) => r.data)
export const yo = () => api.get('/auth/yo').then((r) => r.data)
// V5: ver la plataforma como otro usuario
export const usuariosVerComo = () => api.get('/ver-como').then((r) => r.data)
export const empezarVerComo = (id) => api.post(`/ver-como/${id}`).then((r) => r.data)
export const terminarVerComo = () => api.post('/ver-como/terminar').then((r) => r.data)
export const obtenerMenu = () => api.get('/menu').then((r) => r.data)
