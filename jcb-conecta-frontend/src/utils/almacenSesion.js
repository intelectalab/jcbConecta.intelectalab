const CLAVE = 'jcb_token'

/** "Mantener sesión": localStorage; si no, sessionStorage (se borra al cerrar el navegador). */
export function guardarToken(token, mantener) {
  borrarToken()
  ;(mantener ? localStorage : sessionStorage).setItem(CLAVE, token)
}

export function leerToken() {
  return sessionStorage.getItem(CLAVE) ?? localStorage.getItem(CLAVE)
}

export function borrarToken() {
  sessionStorage.removeItem(CLAVE)
  localStorage.removeItem(CLAVE)
}
