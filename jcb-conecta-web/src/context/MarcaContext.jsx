import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import logoJcb from '../assets/marca/logo-jcb.png'
import { direccionLogo, obtenerDiseno, publicarDiseno } from '../services/diseno'
import { DISENO_JCB, PALETA_JCB, aplicarForma, aplicarPaleta, paletaDesde, procesarLogo } from '../utils/marca'

/*
  Logo, colores y forma de la web (D-52).
  - general: el diseño publicado, igual para todas las personas. Se lee de la API y se guarda una copia en el navegador
    para que la página abra ya con sus colores.
  - borrador: lo que un administrador está probando. Solo lo ve él hasta que lo publica.
*/
const CLAVE = 'jcb.diseno'
const CADA = 5 * 60 * 1000

const leerCopia = () => { try { return { ...DISENO_JCB, ...JSON.parse(localStorage.getItem(CLAVE)) } } catch { return DISENO_JCB } }
const igual = (a, b) => Object.keys(DISENO_JCB).every((k) => k === 'version' || a[k] === b[k])

const MarcaContext = createContext(null)

export function MarcaProvider({ children }) {
  const [general, setGeneral] = useState(leerCopia)
  const [borrador, setBorrador] = useState(null)
  const [logo, setLogo] = useState(null)
  const [error, setError] = useState(null)
  const d = borrador ?? general

  const recibir = useCallback((nuevo) => {
    setGeneral((g) => (g.version === nuevo.version && igual(g, nuevo) ? g : nuevo))
    try { localStorage.setItem(CLAVE, JSON.stringify(nuevo)) } catch { /* sin espacio: se pide de nuevo al abrir */ }
  }, [])

  // Al abrir, al volver a la pestaña y cada cinco minutos: un cambio publicado llega a quien ya estaba dentro.
  useEffect(() => {
    try { localStorage.removeItem('jcb.marca.prueba') } catch { /* la prueba antigua ya no se usa */ }
    const pedir = () => { if (document.visibilityState === 'visible') obtenerDiseno().then(recibir).catch(() => { /* queda el último conocido */ }) }
    pedir()
    document.addEventListener('visibilitychange', pedir)
    const reloj = setInterval(pedir, CADA)
    return () => { document.removeEventListener('visibilitychange', pedir); clearInterval(reloj) }
  }, [recibir])

  const fuente = !d.logo ? logoJcb.src : d.logo.startsWith('data:') ? d.logo : direccionLogo(d.logo)
  const propio = Boolean(d.logo)
  useEffect(() => {
    let vigente = true
    procesarLogo(fuente, { quitarFondo: d.quitar_fondo, base: d.base ?? (propio ? undefined : PALETA_JCB.base) })
      .then((r) => { if (vigente) { setLogo({ ...r, fuente }); setError(null) } })
      .catch((e) => { if (vigente) setError(e.message) })
    return () => { vigente = false }
  }, [fuente, propio, d.quitar_fondo, d.base])
  const listo = logo?.fuente === fuente

  // Colores: los elegidos; si no, los del logo propio; si no, los de JCB.
  const colores = useMemo(() => {
    const sugerido = propio && listo ? logo : PALETA_JCB
    return { acento: d.acento ?? sugerido.acento, base: d.base ?? sugerido.base, lateral: d.lateral, boton: d.boton, fondo: d.fondo }
  }, [d, propio, listo, logo])

  useEffect(() => {
    const deFabrica = !d.logo && !d.acento && !d.base && !d.lateral && !d.boton && !d.fondo
    if (deFabrica) aplicarPaleta(null)
    else if (!propio || listo || d.acento) aplicarPaleta(paletaDesde(colores))
  }, [d, colores, propio, listo])
  useEffect(() => { aplicarForma(d) }, [d])

  const cambiar = useCallback((cambios) => setBorrador((b) => ({ ...(b ?? general), ...cambios })), [general])
  const descartar = useCallback(() => setBorrador(null), [])
  const publicar = async () => {
    const { archivo, logo: ruta, acento, base, lateral, boton, fondo, esquinas, letra, quitar_fondo } = d
    // Con logo propio se guardan los colores que se ven, para que sean los mismos en todos los equipos.
    const r = await publicarDiseno({
      acento: propio ? colores.acento : acento, base: propio ? colores.base : base, lateral, boton, fondo, esquinas, letra,
      quitar_fondo: quitar_fondo ? '1' : '0', logo: archivo, mantener_logo: ruta && !archivo ? '1' : null,
    })
    recibir(r.diseno)
    setBorrador(null)
    return r.message
  }

  // El panel lo abre el menú del usuario (E102): un botón flotante tapaba los de cada pantalla.
  const [panelAbierto, setPanelAbierto] = useState(false)
  const valor = { panelAbierto, setPanelAbierto, logo, error, diseno: d, colores, listo, hayCambios: Boolean(borrador) && !igual(borrador, general), cambiar, descartar, publicar }
  return <MarcaContext.Provider value={valor}>{children}</MarcaContext.Provider>
}

export function useMarca() {
  return useContext(MarcaContext)
}
