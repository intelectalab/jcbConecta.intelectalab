import api from '../api/axios'

// WhatsApp Business (JCB, F2-6).
export const obtenerWhatsappAdmin = () => api.get('/whatsapp').then((r) => r.data)
export const guardarPlantilla = (id, datos) => api.put(`/whatsapp/plantillas/${id}`, datos).then((r) => r.data)
export const enviarPrueba = (datos) => api.post('/whatsapp/prueba', datos).then((r) => r.data)
