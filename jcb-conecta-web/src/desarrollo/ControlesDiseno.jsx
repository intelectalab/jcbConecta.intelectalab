import { Palette, RotateCcw, Upload, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { useMarca } from '../context/MarcaContext'
import { PALETA_JCB, baseSugerida } from '../utils/marca'

/*
  PANEL TEMPORAL DE DISEÑO (solo servidor de desarrollo, NEXT_PUBLIC_CONTROLES_DISENO=true).
  Permite probar otro logo y otros colores. La prueba se guarda solo en este navegador.
  Para quitarlo: borrar la carpeta src/desarrollo, su línea en App.jsx y la variable NEXT_PUBLIC_CONTROLES_DISENO.
*/

const COMBINACIONES = [
  { nombre: 'JCB · dorado y azul noche', acento: PALETA_JCB.acento, base: PALETA_JCB.base },
  { nombre: 'Dorado y grafito', acento: '#b88f51', base: '#1f1f22' },
  { nombre: 'Dorado y verde petróleo', acento: '#c39a55', base: '#12302e' },
  { nombre: 'Dorado y vino', acento: '#c49a5a', base: '#341620' },
  { nombre: 'Cobre y azul acero', acento: '#c0703f', base: '#1c2a3a' },
]
const TIPOS = 'image/png,image/jpeg,image/webp,image/svg+xml'
const MAX_MB = 2

const leerArchivo = (archivo) => new Promise((ok, falla) => {
  const r = new FileReader()
  r.onload = () => ok(r.result)
  r.onerror = () => falla(new Error('No se pudo leer el archivo.'))
  r.readAsDataURL(archivo)
})

function Muestra({ color, titulo, onClick, activa }) {
  return (
    <button type="button" onClick={onClick} title={titulo} aria-label={titulo}
      className={`size-7 rounded-full border-2 ${activa ? 'border-texto' : 'border-white shadow'}`} style={{ background: color }} />
  )
}

export default function ControlesDiseno() {
  const { logo, error, prueba, colores, probar } = useMarca()
  const [abierto, setAbierto] = useState(false)
  const [aviso, setAviso] = useState(null)
  const entrada = useRef(null)

  const subir = async (e) => {
    const archivo = e.target.files?.[0]
    e.target.value = ''
    if (!archivo) return
    if (!TIPOS.split(',').includes(archivo.type)) return setAviso('Usa una imagen PNG, JPG, WEBP o SVG.')
    if (archivo.size > MAX_MB * 1024 * 1024) return setAviso(`La imagen no puede pasar de ${MAX_MB} MB.`)
    setAviso(null)
    // Un logo nuevo toma sus propios colores: se descartan los elegidos a mano.
    probar({ logo: await leerArchivo(archivo), acento: undefined, base: undefined })
  }

  if (!abierto) {
    return (
      <button type="button" onClick={() => setAbierto(true)}
        className="fixed bottom-20 left-4 z-50 inline-flex lg:left-auto lg:right-4 items-center gap-2 rounded-full bg-lateral px-4 py-2.5 text-sm font-medium text-white shadow-lg ring-1 ring-acento/40 hover:bg-lateral-hover lg:bottom-4">
        <Palette className="size-4 text-acento" aria-hidden /> Diseño
      </button>
    )
  }

  const quitar = prueba.quitarFondo ?? true
  return (
    <section className="fixed bottom-4 left-4 z-50 flex lg:left-auto lg:right-4 max-h-[calc(100vh-2rem)] w-80 flex-col overflow-hidden rounded-tarjeta border border-borde bg-superficie text-sm shadow-2xl" aria-label="Controles de diseño">
      <header className="flex items-center gap-2 bg-lateral px-4 py-3 text-white">
        <Palette className="size-4 text-acento" aria-hidden />
        <b className="flex-1">Diseño · temporal</b>
        <button type="button" onClick={() => setAbierto(false)} aria-label="Cerrar" className="rounded-control p-1 hover:bg-lateral-hover"><X className="size-4" /></button>
      </header>

      <div className="space-y-5 overflow-y-auto p-4">
        <p className="rounded-control bg-aviso-fondo px-3 py-2 text-xs text-aviso">Solo para el servidor de desarrollo. Los cambios se guardan únicamente en este navegador.</p>

        <div>
          <div className="mb-2 font-medium">Logo</div>
          <div className="grid grid-cols-2 overflow-hidden rounded-control border border-borde">
            <div className="flex h-16 items-center justify-center bg-lateral p-2">{logo && <img src={logo.claro} alt="Logo sobre fondo oscuro" className="max-h-full max-w-full object-contain" />}</div>
            <div className="flex h-16 items-center justify-center bg-white p-2">{logo && <img src={logo.oscuro} alt="Logo sobre fondo claro" className="max-h-full max-w-full object-contain" />}</div>
          </div>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => entrada.current?.click()} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-control bg-primario px-3 py-2 text-primario-texto hover:bg-primario-hover">
              <Upload className="size-4" aria-hidden /> Subir otro logo
            </button>
            {prueba.logo && <button type="button" onClick={() => probar({ logo: undefined, acento: undefined, base: undefined })} className="rounded-control border border-borde px-3 py-2 hover:bg-superficie-alt">Usar JCB</button>}
          </div>
          <input ref={entrada} type="file" accept={TIPOS} className="hidden" onChange={subir} />
          <label className="mt-2 flex items-center gap-2 text-xs text-texto-suave">
            <input type="checkbox" checked={quitar} onChange={(e) => probar({ quitarFondo: e.target.checked })} className="accent-acento" />
            Quitar el fondo del logo (si es de un solo color)
          </label>
          {(aviso || error) && <p className="mt-2 text-xs text-peligro">{aviso ?? error}</p>}
        </div>

        {logo?.colores?.length > 0 && (
          <div>
            <div className="mb-1 font-medium">Colores del logo</div>
            <p className="mb-2 text-xs text-texto-suave">Clic: usar como acento. Mayús + clic: usar como base.</p>
            <div className="flex flex-wrap gap-2">
              {logo.colores.map((c) => (
                <Muestra key={c} color={c} titulo={c} activa={c === colores.acento || c === colores.base}
                  onClick={(e) => probar(e.shiftKey ? { base: c } : { acento: c })} />
              ))}
            </div>
          </div>
        )}

        <div>
          <div className="mb-2 font-medium">Colores</div>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex items-center gap-2">
              <input type="color" value={colores.acento} onChange={(e) => probar({ acento: e.target.value })} className="size-9 cursor-pointer rounded-control border border-borde bg-transparent" />
              <span><span className="block text-xs text-texto-suave">Acento</span>{colores.acento}</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="color" value={colores.base} onChange={(e) => probar({ base: e.target.value })} className="size-9 cursor-pointer rounded-control border border-borde bg-transparent" />
              <span><span className="block text-xs text-texto-suave">Base</span>{colores.base}</span>
            </label>
          </div>
          <button type="button" onClick={() => probar({ base: baseSugerida(colores.acento) })} className="mt-2 text-xs text-acento-fuerte underline underline-offset-2">Sugerir base para este acento</button>
        </div>

        <div>
          <div className="mb-2 font-medium">Combinaciones</div>
          <div className="space-y-1">
            {COMBINACIONES.map((c) => (
              <button key={c.nombre} type="button" onClick={() => probar({ acento: c.acento, base: c.base })}
                className="flex w-full items-center gap-3 rounded-control px-2 py-1.5 text-left hover:bg-superficie-alt">
                <span className="flex">
                  <span className="size-5 rounded-l-full" style={{ background: c.base }} />
                  <span className="size-5 rounded-r-full" style={{ background: c.acento }} />
                </span>
                {c.nombre}
              </button>
            ))}
          </div>
        </div>

        <button type="button" onClick={() => { probar(null); setAviso(null) }}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-control border border-borde px-3 py-2 hover:bg-superficie-alt">
          <RotateCcw className="size-4" aria-hidden /> Volver al diseño JCB
        </button>
      </div>
    </section>
  )
}
