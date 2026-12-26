import api from '../api/axios'

export const listarBitacora = (params) => api.get('/bitacora', { params }).then((r) => r.data)
