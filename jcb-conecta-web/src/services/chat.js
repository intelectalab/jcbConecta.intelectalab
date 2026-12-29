import api from '../api/axios'

export const listarHilos = () => api.get('/chat/hilos').then((r) => r.data)
export const abrirHilo = (datos) => api.post('/chat/hilos', datos).then((r) => r.data)
export const obtenerHilo = (id) => api.get(`/chat/hilos/${id}`).then((r) => r.data)
export const enviarMensaje = (id, texto) => api.post(`/chat/hilos/${id}/mensajes`, { texto }).then((r) => r.data)
export const revisarTexto = (texto) => api.post('/chat/revisar', { texto }).then((r) => r.data)
export const apelarMensaje = (id, motivo) => api.post(`/chat/mensajes/${id}/apelar`, { motivo }).then((r) => r.data)

export const obtenerRevision = () => api.get('/chat-revision').then((r) => r.data)
export const hiloSupervision = (id) => api.get(`/chat-revision/hilos/${id}`).then((r) => r.data)
export const revisarMensaje = (id, aprobar) => api.post(`/chat-revision/mensajes/${id}/revisar`, { aprobar }).then((r) => r.data)
export const resolverApelacion = (id, aceptar) => api.post(`/chat-revision/apelaciones/${id}`, { aceptar }).then((r) => r.data)
