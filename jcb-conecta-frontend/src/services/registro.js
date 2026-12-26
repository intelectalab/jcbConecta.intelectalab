import api from '../api/axios'
import { abrirArchivo, descargarArchivo } from './archivos'

export const opcionesRegistro = () => api.get('/registro/opciones').then((r) => r.data)
export const datosInvitacion = (token) => api.get(`/registro/invitacion/${encodeURIComponent(token)}`).then((r) => r.data)
/** Formato en blanco de un documento, para llenar y firmar (D-30). */
export const descargarModelo = (d) => descargarArchivo(d.modelo, `${d.modelo_nombre}.pdf`)
/** D-32: términos y condiciones en PDF. */
export const abrirTerminos = () => abrirArchivo('/registro/terminos', 'Términos y condiciones.pdf')
/** D-32: carta con los datos del registro ya escritos, para firmar. No guarda nada en el servidor. */
export const descargarCarta = (datos) => descargarArchivo('/registro/carta', 'Carta de responsabilidad.pdf', datos)
export const enviarRegistro = (formData) => api.post('/registro', formData).then((r) => r.data)
