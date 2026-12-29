/** Precio de la escala que corresponde a una cantidad (null si no llega a la primera). */
export const escalaDe = (escalas, cantidad) => escalas.reduce((v, e) => (cantidad >= e.desde ? e : v), null)

/** Escala siguiente, con mejor precio que la actual (null si ya está en la última). */
export const siguienteEscala = (escalas, cantidad) => {
  const actual = escalaDe(escalas, cantidad)
  return escalas.find((e) => e.desde > cantidad && (!actual || e.precio < actual.precio)) ?? null
}
