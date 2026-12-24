import api from '../api/axios'
import { descargarArchivo } from './archivos'

export const opcionesRegistro = () => api.get('/registro/opciones').then((r) => r.data)
export const datosInvitacion = (token) => api.get(`/registro/invitacion/${encodeURIComponent(token)}`).then((r) => r.data)
/** Formato en blanco de un documento, para llenar y firmar (D-30). */
export const descargarModelo = (d) => descargarArchivo(d.modelo, `${d.modelo_nombre}.pdf`)
export const enviarRegistro = (formData) => api.post('/registro', formData).then((r) => r.data)
