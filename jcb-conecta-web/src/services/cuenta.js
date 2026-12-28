import api from '../api/axios'

export const actualizarPerfil = (nombre) => api.put('/cuenta/perfil', { nombre }).then((r) => r.data)
export const obtenerPreferencias = () => api.get('/cuenta/preferencias').then((r) => r.data)
export const guardarPreferencias = (preferencias) => api.put('/cuenta/preferencias', { preferencias }).then((r) => r.data)
export const cambiarPassword = (datos) => api.put('/cuenta/password', datos).then((r) => r.data)
export const obtenerSesiones = () => api.get('/cuenta/sesiones').then((r) => r.data)
export const cerrarSesionRemota = (id) => api.delete(`/cuenta/sesiones/${id}`).then((r) => r.data)
export const iniciarDosPasos = (clave) => api.post('/cuenta/dos-pasos', { password_actual: clave }).then((r) => r.data)
export const confirmarDosPasos = (codigo) => api.post('/cuenta/dos-pasos/confirmar', { codigo }).then((r) => r.data)
export const desactivarDosPasos = (password) => api.delete('/cuenta/dos-pasos', { data: { password } }).then((r) => r.data)
export const obtenerPrivacidad = () => api.get('/cuenta/privacidad').then((r) => r.data)
export const aceptarPrivacidad = () => api.post('/cuenta/privacidad').then((r) => r.data)
export const estadoEliminacion = () => api.get('/cuenta/eliminar').then((r) => r.data)
export const eliminarCuenta = (password, confirmacion) => api.delete('/cuenta', { data: { password, confirmacion } }).then((r) => r.data)
export const obtenerPoliticaPublica = () => api.get('/publico/privacidad').then((r) => r.data)

// WhatsApp (F2-6): número y aceptación para recibir avisos.
export const obtenerWhatsapp = () => api.get('/cuenta/whatsapp').then((r) => r.data)
export const aceptarWhatsapp = (numero) => api.put('/cuenta/whatsapp', { numero, acepto: true }).then((r) => r.data)
export const retirarWhatsapp = () => api.delete('/cuenta/whatsapp').then((r) => r.data)
