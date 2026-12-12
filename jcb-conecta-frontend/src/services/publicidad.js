import api from '../api/axios'
import { aFormData } from '../utils/formulario'

// Publicidad (JCB, F2-5).
export const listarPublicidad = () => api.get('/publicidad').then((r) => r.data)
export const actualizarEspacio = (id, datos) => api.put(`/publicidad/espacios/${id}`, datos).then((r) => r.data)
export const aprobarPublicidad = (id) => api.post(`/publicidad/${id}/aprobar`).then((r) => r.data)
export const rechazarPublicidad = (id, nota) => api.post(`/publicidad/${id}/rechazar`, { nota }).then((r) => r.data)
export const ordenarPublicidad = (id, orden) => api.patch(`/publicidad/${id}/orden`, { orden }).then((r) => r.data)

// Mi publicidad (fabricante).
export const miPublicidad = () => api.get('/mi-publicidad').then((r) => r.data)
export const calcularPublicidad = (datos) => api.post('/mi-publicidad/calcular', datos).then((r) => r.data)
export const solicitarPublicidad = (datos) => api.post('/mi-publicidad', aFormData(datos)).then((r) => r.data)
export const cancelarPublicidad = (id) => api.post(`/mi-publicidad/${id}/cancelar`).then((r) => r.data)
