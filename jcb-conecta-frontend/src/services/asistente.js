import api from '../api/axios'

// Asistente de ayuda (F2-6): preguntas de las empresas.
export const temasAsistente = () => api.get('/asistente/temas').then((r) => r.data)
export const preguntar = (datos) => api.post('/asistente/preguntar', datos).then((r) => r.data)
export const valorarConsulta = (id, util) => api.post(`/asistente/consultas/${id}/valorar`, { util }).then((r) => r.data)
export const derivarConsulta = (id, detalle) => api.post(`/asistente/consultas/${id}/derivar`, { detalle }).then((r) => r.data)

// JCB: base de conocimiento y consultas.
export const listarBase = () => api.get('/asistente/base').then((r) => r.data)
export const guardarRespuesta = (id, datos) => (id ? api.put(`/asistente/base/${id}`, datos) : api.post('/asistente/base', datos)).then((r) => r.data)
export const eliminarRespuesta = (id) => api.delete(`/asistente/base/${id}`).then((r) => r.data)
export const probarAsistente = (datos) => api.post('/asistente/probar', datos).then((r) => r.data)
export const listarConsultas = () => api.get('/asistente/consultas').then((r) => r.data)
