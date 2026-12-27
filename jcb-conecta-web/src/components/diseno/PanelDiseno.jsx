import { Palette, RotateCcw, Upload, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { useMarca } from '../../context/MarcaContext'
import useModo from '../../hooks/useModo'
import { mensajeError } from '../../utils/errores'
import { DISENO_JCB, PALETA_JCB, baseSugerida, imagenAPng, paletaDesde } from '../../utils/marca'
import Boton from '../common/Boton'
import SelectorModo from '../common/SelectorModo'

/*
  Diseño de la plataforma (D-52). Solo se monta para administradores (ver Proveedores) y la API también lo exige.
  Los cambios se ven al instante como vista previa; las demás personas los ven al pulsar «Publicar para todos».
*/
const COMBINACIONES = [
  { nombre: 'JCB · dorado y azul noche', ...PALETA_JCB },
  { nombre: 'Dorado y grafito', acento: '#b88f51', base: '#1f1f22' },
  { nombre: 'Dorado y verde petróleo', acento: '#c39a55', base: '#12302e' },
  { nombre: 'Dorado y vino', acento: '#c49a5a', base: '#341620' },
  { nombre: 'Cobre y azul acero', acento: '#c0703f', base: '#1c2a3a' },
]
const PARTES = [
  { clave: 'lateral', etiqueta: 'Menú lateral', token: 'lateral' },
  { clave: 'boton', etiqueta: 'Botones', token: 'primario' },
  { clave: 'fondo', etiqueta: 'Fondo de la página', token: 'fondo' },
]
const ESQUINAS = [['rectas', 'Rectas'], ['suaves', 'Suaves'], ['redondeadas', 'Redondeadas']]
const LETRA = [['compacta', 'Compacta'], ['normal', 'Normal'], ['grande', 'Grande']]
const TIPOS = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
const MAX_MB = 2

function Color({ etiqueta, valor, alCambiar, children }) {
  return (
    <div className="flex items-center gap-2">
      <input type="color" aria-label={etiqueta} value={valor} onChange={(e) => alCambiar(e.target.value)} className="size-9 shrink-0 cursor-pointer rounded-control border border-borde bg-transparent" />
      <span className="min-w-0 flex-1"><span className="block text-xs text-texto-suave">{etiqueta}</span>{valor}</span>
      {children}
    </div>
  )
}

function Opciones({ titulo, opciones, valor, alElegir }) {
  return (
    <div>
      <div className="mb-2 font-medium">{titulo}</div>
      <div role="group" aria-label={titulo} className="grid grid-cols-3 gap-1">
        {opciones.map(([clave, etiqueta]) => (
          <button key={clave} type="button" aria-pressed={valor === clave} onClick={() => alElegir(clave)}
            className={`rounded-control border px-1 py-1.5 text-xs ${valor === clave ? 'border-primario bg-primario text-primario-texto' : 'border-borde hover:bg-superficie-alt'}`}>{etiqueta}</button>
        ))}
      </div>
    </div>
  )
}

export default function PanelDiseno() {
  const { logo, error, diseno, colores, listo, hayCambios, cambiar, descartar, publicar } = useMarca()
  const { modo, avanzada, cambiar: cambiarModo } = useModo('diseno')
  const [abierto, setAbierto] = useState(false)
  const [aviso, setAviso] = useState(null)
  const [publicando, setPublicando] = useState(false)
  const entrada = useRef(null)

  // Al cerrar la sesión no queda a la vista una prueba sin publicar.
  useEffect(() => descartar, [descartar])

  const subir = async (e) => {
    const archivo = e.target.files?.[0]
    e.target.value = ''
    if (!archivo) return
    if (!TIPOS.includes(archivo.type)) return setAviso('Usa una imagen PNG, JPG, WEBP o SVG.')
    if (archivo.size > MAX_MB * 1024 * 1024) return setAviso(`La imagen no puede pasar de ${MAX_MB} MB.`)
    setAviso(null)
    // Un logo nuevo toma sus propios colores: se descartan los elegidos a mano.
    try { cambiar({ ...(await imagenAPng(archivo)), acento: null, base: null }) } catch (x) { setAviso(x.message) }
  }

  const alPublicar = async () => {
    setPublicando(true)
    try { toast.success(await publicar()) } catch (e) { toast.error(mensajeError(e)) } finally { setPublicando(false) }
  }

  if (!abierto) {
    return (
      <button type="button" onClick={() => setAbierto(true)}
        className="fixed bottom-20 left-4 z-50 inline-flex items-center gap-2 rounded-full bg-lateral px-4 py-2.5 text-sm font-medium text-white shadow-lg ring-1 ring-acento/40 hover:bg-lateral-hover lg:bottom-4 lg:left-auto lg:right-4">
        <Palette className="size-4 text-acento-lateral" aria-hidden /> Diseño{hayCambios && ' · sin publicar'}
      </button>
    )
  }

  const paleta = paletaDesde(colores)
  return (
    <section className="fixed bottom-4 left-4 z-50 flex max-h-[calc(100vh-2rem)] w-80 flex-col overflow-hidden rounded-tarjeta border border-borde bg-superficie text-sm shadow-2xl lg:left-auto lg:right-4" aria-label="Diseño de la plataforma">
      <header className="flex items-center gap-2 bg-lateral px-4 py-3 text-white">
        <Palette className="size-4 text-acento-lateral" aria-hidden />
        <b className="flex-1">Diseño de la plataforma</b>
        <button type="button" onClick={() => setAbierto(false)} aria-label="Cerrar" className="rounded-control p-1 hover:bg-lateral-hover"><X className="size-4" /></button>
      </header>

      <div className="space-y-5 overflow-y-auto p-4">
        <SelectorModo modo={modo} alCambiar={cambiarModo} className="flex w-full" />

        <div>
          <div className="mb-2 font-medium">Logo</div>
          <div className="grid grid-cols-2 overflow-hidden rounded-control border border-borde">
            <div className="flex h-16 items-center justify-center bg-lateral p-2">{logo && <img src={logo.claro} alt="Logo sobre fondo oscuro" className="max-h-full max-w-full object-contain" />}</div>
            <div className="flex h-16 items-center justify-center bg-white p-2">{logo && <img src={logo.oscuro} alt="Logo sobre fondo claro" className="max-h-full max-w-full object-contain" />}</div>
          </div>
          <div className="mt-2 flex gap-2">
            <Boton tamano="sm" icono={Upload} className="flex-1" onClick={() => entrada.current?.click()}>Subir otro logo</Boton>
            {diseno.logo && <Boton tamano="sm" variante="secundario" onClick={() => cambiar({ logo: null, archivo: null, acento: null, base: null })}>Usar JCB</Boton>}
          </div>
          <input ref={entrada} type="file" accept={TIPOS.join(',')} aria-label="Archivo del logo" className="hidden" onChange={subir} />
          {avanzada && (
            <label className="mt-2 flex items-center gap-2 text-xs text-texto-suave">
              <input type="checkbox" checked={diseno.quitar_fondo} onChange={(e) => cambiar({ quitar_fondo: e.target.checked })} />
              Quitar el fondo del logo (si es de un solo color)
            </label>
          )}
          {(aviso || error) && <p className="mt-2 text-xs text-peligro" role="alert">{aviso ?? error}</p>}
        </div>

        <div>
          <div className="mb-2 font-medium">Combinaciones</div>
          <div className="space-y-1">
            {COMBINACIONES.map((c) => {
              const activa = c.acento === colores.acento && c.base === colores.base
              return (
                <button key={c.nombre} type="button" aria-pressed={activa} onClick={() => cambiar({ acento: c.acento, base: c.base, lateral: null, boton: null, fondo: null })}
                  className={`flex w-full items-center gap-3 rounded-control px-2 py-1.5 text-left hover:bg-superficie-alt ${activa ? 'bg-superficie-alt font-medium' : ''}`}>
                  <span className="flex">
                    <span className="size-5 rounded-l-full" style={{ background: c.base }} />
                    <span className="size-5 rounded-r-full" style={{ background: c.acento }} />
                  </span>
                  {c.nombre}
                </button>
              )
            })}
          </div>
        </div>

        {avanzada && (
          <>
            <div>
              <div className="mb-2 font-medium">Colores principales</div>
              <div className="grid grid-cols-2 gap-3">
                <Color etiqueta="Acento" valor={colores.acento} alCambiar={(v) => cambiar({ acento: v })} />
                <Color etiqueta="Base" valor={colores.base} alCambiar={(v) => cambiar({ base: v })} />
              </div>
              <button type="button" onClick={() => cambiar({ base: baseSugerida(colores.acento) })} className="mt-2 text-xs text-acento-fuerte underline underline-offset-2">Sugerir base para este acento</button>
              {logo?.colores?.length > 0 && (
                <div className="mt-3">
                  <p className="mb-1.5 text-xs text-texto-suave">Colores del logo. Pulsa uno para usarlo como acento.</p>
                  <div className="flex flex-wrap gap-2">
                    {logo.colores.map((c) => (
                      <button key={c} type="button" title={c} aria-label={`Usar ${c} como acento`} onClick={() => cambiar({ acento: c })}
                        className={`size-7 rounded-full border-2 ${c === colores.acento ? 'border-texto' : 'border-white shadow'}`} style={{ background: c }} />
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div>
              <div className="font-medium">Colores por parte</div>
              <p className="mb-2 text-xs text-texto-suave">Salen de la base si no los cambias. Si un color no deja leer el texto, se ajusta solo.</p>
              <div className="space-y-2">
                {PARTES.map((p) => (
                  <Color key={p.clave} etiqueta={p.etiqueta} valor={diseno[p.clave] ?? paleta[p.token]} alCambiar={(v) => cambiar({ [p.clave]: v })}>
                    {diseno[p.clave] && <button type="button" onClick={() => cambiar({ [p.clave]: null })} className="text-xs text-acento-fuerte underline underline-offset-2">Automático</button>}
                  </Color>
                ))}
              </div>
            </div>
            <Opciones titulo="Esquinas" opciones={ESQUINAS} valor={diseno.esquinas ?? 'suaves'} alElegir={(v) => cambiar({ esquinas: v === 'suaves' ? null : v })} />
            <Opciones titulo="Tamaño de letra" opciones={LETRA} valor={diseno.letra ?? 'normal'} alElegir={(v) => cambiar({ letra: v === 'normal' ? null : v })} />
          </>
        )}

        <Boton tamano="sm" variante="secundario" icono={RotateCcw} className="w-full" onClick={() => { cambiar({ ...DISENO_JCB, archivo: null }); setAviso(null) }}>Volver al diseño JCB</Boton>
      </div>

      <footer className="border-t border-borde p-4">
        <p className={`mb-2 text-xs ${hayCambios ? 'text-aviso' : 'text-texto-suave'}`} role="status">
          {hayCambios ? 'Vista previa: por ahora solo la ves tú.' : 'Este es el diseño que ven todos.'}
        </p>
        <div className="flex gap-2">
          <Boton tamano="sm" className="flex-1" disabled={!hayCambios || !listo} cargando={publicando} onClick={alPublicar}>Publicar para todos</Boton>
          <Boton tamano="sm" variante="secundario" disabled={!hayCambios || publicando} onClick={() => { descartar(); setAviso(null) }}>Descartar</Boton>
        </div>
      </footer>
    </section>
  )
}
