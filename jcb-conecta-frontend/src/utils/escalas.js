/** Precio de la escala que corresponde a una cantidad (null si no llega a la primera). */
export const escalaDe = (escalas, cantidad) => escalas.reduce((v, e) => (cantidad >= e.desde ? e : v), null)
