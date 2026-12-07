import api from '../api/axios'

export const obtenerMiEmpresa = () => api.get('/mi-empresa').then((r) => r.data)
export const actualizarMiEmpresa = (datos) => api.put('/mi-empresa', datos).then((r) => r.data)
export const subirDocumento = (tipo, archivo) => {
  const fd = new FormData()
  fd.append('tipo', tipo)
  fd.append('archivo', archivo)
  return api.post('/mi-empresa/documentos', fd).then((r) => r.data)
}
export const obtenerVerificacion = () => api.get('/mi-empresa/verificacion').then((r) => r.data)
export const listarDirecciones = () => api.get('/mi-empresa/direcciones').then((r) => r.data)
export const agregarDireccion = (datos) => api.post('/mi-empresa/direcciones', datos).then((r) => r.data)
export const hacerPrincipal = (id) => api.patch(`/mi-empresa/direcciones/${id}/principal`).then((r) => r.data)
