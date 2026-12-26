const CLAVE = 'jcb_token'
// V5: token de «ver como otro usuario». Va aparte y solo en la pestaña: la sesión del administrador queda intacta.
const CLAVE_VER_COMO = 'jcb_ver_como'

/** "Mantener sesión": localStorage; si no, sessionStorage (se borra al cerrar el navegador). */
export function guardarToken(token, mantener) {
  borrarToken()
  ;(mantener ? localStorage : sessionStorage).setItem(CLAVE, token)
}

export function leerToken() {
  return sessionStorage.getItem(CLAVE_VER_COMO) ?? sessionStorage.getItem(CLAVE) ?? localStorage.getItem(CLAVE)
}

export const viendoComo = () => sessionStorage.getItem(CLAVE_VER_COMO) !== null
export const guardarTokenVerComo = (token) => sessionStorage.setItem(CLAVE_VER_COMO, token)
export const borrarTokenVerComo = () => sessionStorage.removeItem(CLAVE_VER_COMO)

export function borrarToken() {
  borrarTokenVerComo()
  sessionStorage.removeItem(CLAVE)
  localStorage.removeItem(CLAVE)
}
