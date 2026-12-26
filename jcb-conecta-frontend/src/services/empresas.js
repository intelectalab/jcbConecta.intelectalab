import api from '../api/axios'

// Fabricantes
export const listarFabricantes = (estado) => api.get('/fabricantes', { params: { estado: estado || undefined } }).then((r) => r.data)
export const invitarFabricante = (datos) => api.post('/fabricantes/invitar', datos).then((r) => r.data)
export const accionFabricante = (id, accion) => api.patch(`/fabricantes/${id}/estado`, { accion }).then((r) => r.data)
export const planFabricante = (id, planId) => api.patch(`/fabricantes/${id}/plan`, { plan_id: planId }).then((r) => r.data)

// Evaluación de fabricantes
export const listarEvaluacion = () => api.get('/evaluacion').then((r) => r.data)
export const detalleEvaluacion = (id) => api.get(`/evaluacion/${id}`).then((r) => r.data)
export const verificarDocumentoFabricante = (id, docId, verificado) => api.patch(`/evaluacion/${id}/documentos/${docId}`, { verificado }).then((r) => r.data)
export const guardarPuntajes = (id, puntajes) => api.put(`/evaluacion/${id}/puntajes`, { puntajes }).then((r) => r.data)
export const decidirFabricante = (id, decision) => api.post(`/evaluacion/${id}/decision`, { decision }).then((r) => r.data)

// Compradores
export const listarCompradores = () => api.get('/compradores').then((r) => r.data)
export const documentosComprador = (id) => api.get(`/compradores/${id}/documentos`).then((r) => r.data)
export const verificarDocumentoComprador = (id, docId, verificado) => api.patch(`/compradores/${id}/documentos/${docId}`, { verificado }).then((r) => r.data)
export const subirDocumentoComprador = (id, tipo, archivo) => {
  const fd = new FormData()
  fd.append('tipo', tipo)
  fd.append('archivo', archivo)
  return api.post(`/compradores/${id}/documentos`, fd).then((r) => r.data)
}
export const accionComprador = (id, accion) => api.patch(`/compradores/${id}/estado`, { accion }).then((r) => r.data)
export const planComprador = (id, planId) => api.patch(`/compradores/${id}/plan`, { plan_id: planId }).then((r) => r.data)

/** Ventana de una empresa ('comprador' o 'fabricante'), sin datos de contacto. */
export const obtenerEmpresa = (tipo, id) => api.get(`/empresas/${tipo}/${id}`).then((r) => r.data)
