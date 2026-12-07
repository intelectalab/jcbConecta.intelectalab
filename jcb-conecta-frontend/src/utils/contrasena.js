/*
  Fortaleza de contraseña (prototipo): +1 por 10 caracteres o más, +1 por número,
  +1 por símbolo, +1 por mayúscula y minúscula. Resultado de 0 a 4.
*/
export function puntajeContrasena(v = '') {
  return (v.length >= 10) + /\d/.test(v) + /[^\w]/.test(v) + (/[a-z]/.test(v) && /[A-Z]/.test(v))
}
