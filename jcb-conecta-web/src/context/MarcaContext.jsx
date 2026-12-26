import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import logoJcb from '../assets/marca/logo-jcb.png'
import { CONTROLES_DISENO, PALETA_JCB, aplicarPaleta, paletaDesde, procesarLogo } from '../utils/marca'

/*
  Logo y paleta de la marca.
  Por defecto: logo JCB y paleta JCB.
  Con NEXT_PUBLIC_CONTROLES_DISENO=true (solo en el servidor de desarrollo) se puede probar otro logo y otros colores
  desde el panel temporal de diseño; la prueba se guarda en este navegador (localStorage).
*/
const CLAVE = 'jcb.marca.prueba'

const leerPrueba = () => {
  if (!CONTROLES_DISENO) return {}
  try { return JSON.parse(localStorage.getItem(CLAVE)) ?? {} } catch { return {} }
}

const MarcaContext = createContext(null)

export function MarcaProvider({ children }) {
  // prueba: { logo?: dataURL, quitarFondo?: bool, acento?: '#hex', base?: '#hex' }
  const [prueba, setPrueba] = useState(leerPrueba)
  const [logo, setLogo] = useState(null)
  const [error, setError] = useState(null)

  const fuente = prueba.logo ?? logoJcb.src
  const quitarFondo = prueba.quitarFondo ?? true

  useEffect(() => {
    let vigente = true
    procesarLogo(fuente, { quitarFondo, base: prueba.base ?? (prueba.logo ? undefined : PALETA_JCB.base) })
      .then((r) => { if (vigente) { setLogo(r); setError(null) } })
      .catch((e) => { if (vigente) setError(e.message) })
    return () => { vigente = false }
  }, [fuente, quitarFondo, prueba.base, prueba.logo])

  // Colores: los elegidos a mano; si no, los del logo de prueba; si no hay prueba, la paleta JCB de index.css.
  const colores = useMemo(() => {
    if (!prueba.logo && !prueba.acento && !prueba.base) return null
    const acento = prueba.acento ?? logo?.acento ?? PALETA_JCB.acento
    return { acento, base: prueba.base ?? logo?.base ?? PALETA_JCB.base }
  }, [prueba, logo])

  useEffect(() => { aplicarPaleta(colores ? paletaDesde(colores) : null) }, [colores])

  const valor = useMemo(() => ({
    logo, error, prueba, colores: colores ?? PALETA_JCB,
    /** Solo para el panel de diseño. Combina los cambios con la prueba guardada; null la borra. */
    probar: (cambios) => setPrueba((p) => {
      const nueva = cambios === null ? {} : Object.fromEntries(Object.entries({ ...p, ...cambios }).filter(([, v]) => v !== undefined))
      try { localStorage.setItem(CLAVE, JSON.stringify(nueva)) } catch { setError('El navegador no tiene espacio para guardar este logo. Prueba con una imagen más liviana.') }
      return nueva
    }),
  }), [logo, error, prueba, colores])

  return <MarcaContext.Provider value={valor}>{children}</MarcaContext.Provider>
}

export function useMarca() {
  return useContext(MarcaContext)
}
