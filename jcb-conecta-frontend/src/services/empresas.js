import api from '../api/axios'

/** Ventana de una empresa ('comprador' o 'fabricante'), sin datos de contacto. */
export const obtenerEmpresa = (tipo, id) => api.get(`/empresas/${tipo}/${id}`).then((r) => r.data)
