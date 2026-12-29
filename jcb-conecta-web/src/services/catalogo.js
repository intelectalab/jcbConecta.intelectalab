import api from '../api/axios'

// Catálogo del comprador
export const buscarCatalogo = (filtros) => api.get('/catalogo', { params: filtros }).then((r) => r.data)
// origen: 'cotizacion' cuando se consulta para comparar precios: no cuenta como visita al producto.
export const fichaProducto = (id, origen) => api.get(`/catalogo/${id}`, { params: { origen } }).then((r) => r.data)
export const alternarFavorito = (id) => api.post(`/favoritos/${id}`).then((r) => r.data)
export const listarFavoritos = () => api.get('/favoritos').then((r) => r.data)
export const listarRecomendados = () => api.get('/recomendados').then((r) => r.data)
export const listarFabricantesVerificados = () => api.get('/fabricantes-verificados').then((r) => r.data)
export const perfilFabricante = (id) => api.get(`/fabricantes-verificados/${id}`).then((r) => r.data)

// Mis productos (fabricante)
export const listarMisProductos = () => api.get('/mis-productos').then((r) => r.data)
export const obtenerMiProducto = (id) => api.get(`/mis-productos/${id}`).then((r) => r.data)
export const guardarProducto = (id, formData) => (id ? api.post(`/mis-productos/${id}`, formData) : api.post('/mis-productos', formData)).then((r) => r.data)
export const alternarPausa = (id) => api.patch(`/mis-productos/${id}/pausa`).then((r) => r.data)
export const eliminarProducto = (id) => api.delete(`/mis-productos/${id}`).then((r) => r.data)

// Catálogo y videos (JCB)
export const listarModeracion = (params) => api.get('/catalogo-admin', { params }).then((r) => r.data)
export const fichaAdmin = (id) => api.get(`/catalogo-admin/${id}`).then((r) => r.data)
export const moderarProducto = (id, decision, motivo) => api.patch(`/catalogo-admin/${id}/moderar`, { decision, motivo }).then((r) => r.data)

// Recomendaciones (JCB)
export const obtenerRecomendaciones = (compradorId) => api.get('/recomendaciones', { params: { comprador_id: compradorId || undefined } }).then((r) => r.data)
export const guardarPesos = (valores) => api.put('/recomendaciones', { valores }).then((r) => r.data)

// Búsqueda global
export const buscarGlobal = (q) => api.get('/buscar', { params: { q } }).then((r) => r.data)
