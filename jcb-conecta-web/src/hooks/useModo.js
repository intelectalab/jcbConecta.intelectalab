import { useState } from 'react'

/** Vista «simple» o «avanzada» de una configuración. Cada persona conserva la última que eligió en cada pantalla. */
export default function useModo(pantalla) {
  const clave = `jcb.modo.${pantalla}`
  const [modo, setModo] = useState(() => { try { return localStorage.getItem(clave) === 'avanzada' ? 'avanzada' : 'simple' } catch { return 'simple' } })
  const cambiar = (m) => { setModo(m); try { localStorage.setItem(clave, m) } catch { /* sin espacio: solo no se recuerda */ } }
  return { modo, avanzada: modo === 'avanzada', cambiar }
}
