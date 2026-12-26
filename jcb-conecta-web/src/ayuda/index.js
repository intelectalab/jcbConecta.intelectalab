import empresas from './contenido/empresas'
import jcbOperacion from './contenido/jcbOperacion'
import jcbPlataforma from './contenido/jcbPlataforma'

/**
 * Autoayuda de cada pantalla: { proposito, tareas: [{ titulo, pasos }], preguntas: [{ pregunta, respuesta }] }.
 * La clave es la del módulo (tabla modulos). Una pantalla que usan varios tipos de usuario tiene
 * una variante por tipo: { comprador, fabricante, jcb }.
 */
const CONTENIDO = { ...jcbOperacion, ...jcbPlataforma, ...empresas }

/** tipo: 'comprador' | 'fabricante' | 'jcb'. Devuelve null si la pantalla aún no tiene ayuda. */
export function ayudaDe(clave, tipo) {
  const c = CONTENIDO[clave]
  if (!c) return null
  if (c.proposito) return c
  return c[tipo] ?? c.jcb ?? c.comprador ?? c.fabricante ?? null
}

/** Claves con ayuda (para comprobar que ninguna pantalla quede sin ella). */
export const CLAVES_CON_AYUDA = Object.keys(CONTENIDO)
