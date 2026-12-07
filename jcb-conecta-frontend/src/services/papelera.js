import api from '../api/axios'

export const listarEntidadesPapelera = () => api.get('/papelera').then((r) => r.data)
export const listarPapelera = (entidad, params) => api.get(`/papelera/${entidad}`, { params }).then((r) => r.data)
export const restaurarRegistro = (entidad, id) => api.post(`/papelera/${entidad}/${id}/restaurar`).then((r) => r.data)
