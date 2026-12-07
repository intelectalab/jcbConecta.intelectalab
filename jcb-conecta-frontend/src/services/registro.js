import api from '../api/axios'

export const opcionesRegistro = () => api.get('/registro/opciones').then((r) => r.data)
export const datosInvitacion = (token) => api.get(`/registro/invitacion/${encodeURIComponent(token)}`).then((r) => r.data)
export const enviarRegistro = (formData) => api.post('/registro', formData).then((r) => r.data)
