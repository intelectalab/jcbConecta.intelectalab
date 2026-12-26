/** Mensaje legible de un error de la API (primer error de validación o mensaje general). */
export function mensajeError(error, porDefecto = 'Ocurrió un error. Inténtalo de nuevo.') {
  const data = error?.response?.data
  if (data?.errors) {
    const primero = Object.values(data.errors)[0]
    if (Array.isArray(primero) && primero[0]) return primero[0]
  }
  if (data?.message) return data.message
  if (error?.request && !error?.response) return 'No hay conexión con el servidor.'
  return porDefecto
}

/** Errores de validación por campo: { campo: 'mensaje' }. */
export function erroresCampos(error) {
  const errores = error?.response?.data?.errors ?? {}
  return Object.fromEntries(Object.entries(errores).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]))
}
