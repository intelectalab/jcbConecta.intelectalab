import api from '../api/axios'
import { aFormData } from '../utils/formulario'

// Página pública para pagar la membresía con un enlace (V10).
export const obtenerPago = (token) => api.get(`/pagar/${encodeURIComponent(token)}`).then((r) => r.data)
export const enviarPago = (token, datos) => api.post(`/pagar/${encodeURIComponent(token)}`, aFormData(datos)).then((r) => r.data)
