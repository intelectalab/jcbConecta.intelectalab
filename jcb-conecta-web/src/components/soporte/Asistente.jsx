import { Bot, Send, ThumbsDown, ThumbsUp, UserRound } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import * as api from '../../services/asistente'
import { mensajeError } from '../../utils/errores'
import useRecurso from '../../hooks/useRecurso'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Modal from '../common/Modal'

/**
 * Asistente de ayuda (F2-6, D-16 a D-18): responde por palabras clave con la base de JCB. Cada respuesta se puede
 * valorar y, si no sirve, «Hablar con un asesor» abre un ticket de soporte con la pregunta.
 */
export default function Asistente({ alDerivar }) {
  const temas = useRecurso(api.temasAsistente)
  const [mensajes, setMensajes] = useState([])
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [derivando, setDerivando] = useState(null)
  const [detalle, setDetalle] = useState('')
  const fin = useRef(null)

  useEffect(() => { fin.current?.scrollIntoView?.({ block: 'nearest' }) }, [mensajes])

  const preguntar = async (datos, visible) => {
    setEnviando(true)
    setMensajes((m) => [...m, { de: 'yo', texto: visible }])
    try {
      const r = await api.preguntar(datos)
      setMensajes((m) => [...m, { de: 'bot', ...r }])
    } catch (e) { toast.error(mensajeError(e)) } finally { setEnviando(false) }
  }
  const enviar = (e) => {
    e.preventDefault()
    const t = texto.trim()
    if (!t) return
    setTexto('')
    preguntar({ pregunta: t }, t)
  }
  const valorar = async (m, util) => {
    try { await api.valorarConsulta(m.consulta_id, util) } catch (e) { toast.error(mensajeError(e)); return }
    setMensajes((ms) => ms.map((x) => (x.consulta_id === m.consulta_id ? { ...x, util } : x)))
  }
  const derivar = async () => {
    try {
      const r = await api.derivarConsulta(derivando.consulta_id, detalle.trim() || null)
      toast.success(r.message)
      setMensajes((ms) => ms.map((x) => (x.consulta_id === derivando.consulta_id ? { ...x, derivada: true } : x)))
      setDerivando(null); setDetalle('')
      alDerivar?.()
    } catch (e) { toast.error(mensajeError(e)) }
  }

  return (
    <div className="flex flex-col overflow-hidden rounded-tarjeta border border-borde bg-superficie">
      <div className="flex max-h-[28rem] min-h-72 flex-col gap-3 overflow-y-auto p-4" aria-live="polite">
        <Burbuja de="bot">Hola, soy el asistente de JCB CONECTA. Escribe tu pregunta o elige un tema.</Burbuja>
        <div className="flex flex-wrap gap-2 pl-10">
          {(temas.datos?.temas ?? []).map((t) => (
            <button key={t.id} type="button" disabled={enviando} onClick={() => preguntar({ conocimiento_id: t.id }, t.pregunta)}
              className="rounded-full border border-borde px-3 py-1 text-xs hover:border-primario hover:text-primario">{t.pregunta}</button>
          ))}
        </div>
        {mensajes.map((m, i) => (m.de === 'yo' ? <Burbuja key={i} de="yo">{m.texto}</Burbuja> : (
          <Burbuja key={i} de="bot">
            {m.encontrada && m.pregunta && <div className="mb-1 font-medium">{m.pregunta}</div>}
            <div className="whitespace-pre-line">{m.respuesta}</div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
              {m.encontrada && m.util === undefined && <>
                <span className="text-texto-suave">¿Te sirvió?</span>
                <button type="button" onClick={() => valorar(m, true)} className="inline-flex items-center gap-1 rounded-control px-2 py-1 hover:bg-superficie" aria-label="Sí me sirvió"><ThumbsUp className="size-3.5" />Sí</button>
                <button type="button" onClick={() => valorar(m, false)} className="inline-flex items-center gap-1 rounded-control px-2 py-1 hover:bg-superficie" aria-label="No me sirvió"><ThumbsDown className="size-3.5" />No</button>
              </>}
              {m.util === true && <span className="text-exito">Gracias por tu respuesta.</span>}
              {(!m.encontrada || m.util === false) && !m.derivada && <Boton tamano="sm" variante="secundario" onClick={() => setDerivando(m)}>Hablar con un asesor</Boton>}
              {m.derivada && <span className="text-texto-suave">Abrimos un ticket: lo ves en «Mis tickets».</span>}
            </div>
          </Burbuja>
        )))}
        <div ref={fin} />
      </div>
      <form onSubmit={enviar} className="flex gap-2 border-t border-borde p-3">
        <input className="h-10 min-w-0 flex-1 rounded-control border border-borde bg-superficie px-3 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20"
          placeholder="Escribe tu pregunta, por ejemplo: ¿cómo registro un anticipo?" aria-label="Tu pregunta" maxLength={500} value={texto} onChange={(e) => setTexto(e.target.value)} />
        <Boton type="submit" icono={Send} cargando={enviando} disabled={!texto.trim()}>Preguntar</Boton>
      </form>
      <Modal abierto={Boolean(derivando)} titulo="Hablar con un asesor" alCerrar={() => setDerivando(null)}
        pie={<><Boton variante="secundario" onClick={() => setDerivando(null)}>Cancelar</Boton><Boton onClick={derivar}>Abrir ticket</Boton></>}>
        <p className="mb-3 text-sm">Abriremos un ticket de soporte con tu pregunta: «{lastPregunta(mensajes, derivando)}». Un asesor de JCB te responderá en «Mis tickets».</p>
        <Campo como="textarea" rows={3} etiqueta="Algo más que debamos saber (opcional)" maxLength={2000} value={detalle} onChange={(e) => setDetalle(e.target.value)} />
      </Modal>
    </div>
  )
}

/** Pregunta del usuario que originó la respuesta del asistente. */
function lastPregunta(mensajes, m) {
  const i = mensajes.indexOf(m)
  return i > 0 ? mensajes[i - 1].texto : ''
}

function Burbuja({ de, children }) {
  const yo = de === 'yo'
  const Icono = yo ? UserRound : Bot
  return (
    <div className={`flex items-start gap-2 ${yo ? 'flex-row-reverse' : ''}`}>
      <span className={`flex size-8 shrink-0 items-center justify-center rounded-full ${yo ? 'bg-primario text-primario-texto' : 'bg-superficie-alt text-primario'}`}><Icono className="size-4" aria-hidden /></span>
      <div className={`max-w-[80%] rounded-tarjeta px-3 py-2 text-sm ${yo ? 'bg-primario text-primario-texto' : 'bg-superficie-alt'}`}>{children}</div>
    </div>
  )
}
