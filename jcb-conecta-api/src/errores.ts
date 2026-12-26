/** Error con respuesta para la persona. El cuerpo conserva `message`, `codigo` y `errors`, que leen las pantallas. */
export class ErrorApi extends Error {
  readonly estado: number
  readonly cuerpo: Record<string, unknown>
  constructor(estado: number, mensaje: string, extra: Record<string, unknown> = {}) {
    super(mensaje)
    this.estado = estado
    this.cuerpo = { message: mensaje, ...extra }
  }
}

/** Datos no válidos o regla del negocio (422), con un texto por campo. */
export function errorValidacion(errores: Record<string, string | string[]>): ErrorApi {
  const errors = Object.fromEntries(Object.entries(errores).map(([k, v]) => [k, Array.isArray(v) ? v : [v]]))
  const todos = Object.values(errors).flat()
  const mas = todos.length - 1
  return new ErrorApi(422, todos[0]! + (mas ? ` (and ${mas} more error${mas > 1 ? 's' : ''})` : ''), { errors })
}
