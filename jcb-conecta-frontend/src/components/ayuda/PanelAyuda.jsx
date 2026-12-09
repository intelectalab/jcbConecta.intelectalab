import { ChevronDown, LifeBuoy, Send, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import useAyudaPantalla from '../../hooks/useAyudaPantalla'
import Boton from '../common/Boton'
import Campo from '../common/Campo'

/**
 * Autoayuda de la pantalla actual (panel lateral): para qué sirve, cómo hacer sus tareas principales,
 * preguntas frecuentes y contacto con soporte. pantalla: { clave, titulo } del menú.
 */
export default function PanelAyuda({ abierto, pantalla, alCerrar }) {
  const cerrarRef = useRef(null)
  useEffect(() => {
    if (!abierto) return undefined
    const previo = document.activeElement
    cerrarRef.current?.focus()
    const tecla = (e) => e.key === 'Escape' && alCerrar()
    window.addEventListener('keydown', tecla)
    return () => { window.removeEventListener('keydown', tecla); previo?.focus?.() }
  }, [abierto, alCerrar])

  if (!abierto) return null
  return (
    <div className="fixed inset-0 z-[60] flex justify-end bg-black/30" onMouseDown={(e) => e.target === e.currentTarget && alCerrar()}>
      <aside role="dialog" aria-modal="true" aria-labelledby="ayuda-titulo"
        className="panel-ayuda flex h-full w-full max-w-md flex-col bg-superficie shadow-xl">
        <header className="flex items-start justify-between gap-3 border-b border-borde px-5 py-4">
          <div>
            <p className="text-sm text-texto-suave">Ayuda de esta pantalla</p>
            <h2 id="ayuda-titulo" className="titular-pagina text-xl leading-tight">{pantalla?.titulo ?? 'Inicio'}</h2>
          </div>
          <button ref={cerrarRef} type="button" onClick={alCerrar} aria-label="Cerrar la ayuda" className="rounded-control p-1.5 text-texto-suave hover:bg-superficie-alt hover:text-texto">
            <X className="size-5" />
          </button>
        </header>
        {/* key: al cambiar de pantalla el contenido empieza de nuevo (secciones cerradas, formulario vacío). */}
        <Contenido key={pantalla?.clave} pantalla={pantalla} alCerrar={alCerrar} />
      </aside>
    </div>
  )
}

function Contenido({ pantalla, alCerrar }) {
  const a = useAyudaPantalla(pantalla?.clave)
  const c = a.contenido
  const [tarea, setTarea] = useState(0)
  const [pregunta, setPregunta] = useState(-1)

  return (
    <div className="flex-1 overflow-y-auto px-5 py-5 text-sm">
      {!c ? (
        <p className="text-texto-suave">Esta pantalla todavía no tiene una guía. Si necesitas apoyo, escríbenos.</p>
      ) : (
        <>
          <p className="leading-relaxed">{c.proposito}</p>

          {c.tareas?.length > 0 && (
            <section className="mt-6" aria-labelledby="ayuda-tareas">
              <h3 id="ayuda-tareas" className="mb-2 font-semibold">Cómo hacerlo</h3>
              <ul className="flex flex-col divide-y divide-borde rounded-tarjeta border border-borde">
                {c.tareas.map((t, i) => (
                  <li key={t.titulo}>
                    <button type="button" aria-expanded={tarea === i} onClick={() => setTarea(tarea === i ? -1 : i)}
                      className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left font-medium hover:bg-superficie-alt">
                      {t.titulo}<ChevronDown className={`size-4 shrink-0 text-texto-suave transition-transform motion-reduce:transition-none ${tarea === i ? 'rotate-180' : ''}`} aria-hidden />
                    </button>
                    {tarea === i && (
                      <ol className="pasos-ayuda flex flex-col gap-2 px-3 pb-3 pt-1">
                        {t.pasos.map((p) => <li key={p} className="leading-snug">{p}</li>)}
                      </ol>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {c.preguntas?.length > 0 && (
            <section className="mt-6" aria-labelledby="ayuda-preguntas">
              <h3 id="ayuda-preguntas" className="mb-2 font-semibold">Preguntas frecuentes</h3>
              <ul className="flex flex-col divide-y divide-borde">
                {c.preguntas.map((p, i) => (
                  <li key={p.pregunta}>
                    <button type="button" aria-expanded={pregunta === i} onClick={() => setPregunta(pregunta === i ? -1 : i)}
                      className="flex w-full items-center justify-between gap-3 py-2.5 text-left">
                      {p.pregunta}<ChevronDown className={`size-4 shrink-0 text-texto-suave transition-transform motion-reduce:transition-none ${pregunta === i ? 'rotate-180' : ''}`} aria-hidden />
                    </button>
                    {pregunta === i && <p className="pb-3 leading-relaxed text-texto-suave">{p.respuesta}</p>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <section className="mt-8 rounded-tarjeta bg-superficie-alt p-4" aria-labelledby="ayuda-soporte">
        <h3 id="ayuda-soporte" className="flex items-center gap-2 font-semibold"><LifeBuoy className="size-4 text-acento-fuerte" aria-hidden />¿Necesitas más apoyo?</h3>
        {a.puedeAbrirTicket ? (
          <ContactoSoporte pantalla={pantalla} alEnviar={a.enviarTicket} />
        ) : (
          <p className="mt-1.5 text-texto-suave">Si te falta un permiso o algo no funciona como esperas, consulta al administrador de JCB.</p>
        )}
        {a.rutaAyuda && (
          <Link to={a.rutaAyuda} onClick={alCerrar} className="mt-3 inline-block text-acento-fuerte underline underline-offset-2">
            Ver todas las preguntas frecuentes{a.puedeAbrirTicket ? ' y tus tickets' : ''}
          </Link>
        )}
      </section>
    </div>
  )
}

function ContactoSoporte({ pantalla, alEnviar }) {
  const [abierto, setAbierto] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado] = useState(false)
  const [errores, setErrores] = useState({})
  const asunto = `Ayuda con «${pantalla?.titulo ?? 'Inicio'}»`

  if (enviado) return <p className="mt-1.5 text-texto-suave">Enviamos tu consulta. Te avisaremos cuando soporte responda; la verás en Ayuda y soporte.</p>
  if (!abierto) {
    return (
      <>
        <p className="mt-1.5 text-texto-suave">Escríbele al equipo de soporte de JCB. Tu consulta queda registrada como un ticket.</p>
        <Boton tamano="sm" variante="secundario" className="mt-3" onClick={() => setAbierto(true)}>Escribir a soporte</Boton>
      </>
    )
  }
  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const r = await alEnviar(asunto, mensaje.trim())
    setEnviando(false)
    setErrores(r.errores)
    if (r.ok) setEnviado(true)
  }
  return (
    <form onSubmit={enviar} className="mt-3 flex flex-col gap-3">
      <p className="text-texto-suave">Asunto: <span className="text-texto">{asunto}</span></p>
      <Campo como="textarea" rows={4} maxLength={2000} etiqueta="¿Qué necesitas?" value={mensaje} onChange={(e) => setMensaje(e.target.value)}
        error={errores.mensaje} ayuda="Cuéntanos qué intentabas hacer y qué pasó." autoFocus />
      <div className="flex gap-2">
        <Boton tamano="sm" variante="secundario" onClick={() => setAbierto(false)}>Cancelar</Boton>
        <Boton tamano="sm" type="submit" icono={Send} cargando={enviando} disabled={!mensaje.trim()}>Enviar a soporte</Boton>
      </div>
    </form>
  )
}
