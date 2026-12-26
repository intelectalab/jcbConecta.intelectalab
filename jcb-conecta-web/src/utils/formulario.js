/**
 * Datos a FormData. Los textos vacíos se envían (el backend los guarda como null), así un campo que se vacía
 * al editar queda vacío (E19). null y undefined no se envían (archivos no elegidos, opciones sin valor).
 */
export function aFormData(datos) {
  const f = new FormData()
  Object.entries(datos).forEach(([k, v]) => { if (v !== null && v !== undefined) f.append(k, typeof v === 'boolean' ? (v ? '1' : '0') : v) })
  return f
}
