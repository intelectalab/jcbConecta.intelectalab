import { useEffect, useState } from 'react'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Estrellas from '../common/Estrellas'
import Modal from '../common/Modal'

/**
 * Modal con un solo campo de texto (incidencia, respuesta, resolución, referencia del saldo).
 * alEnviar(texto) devuelve true si salió bien; entonces se cierra.
 */
export function ModalTexto({ abierto, titulo, etiqueta, ayuda, textoBoton = 'Enviar', multilinea = true, maximo = 1000, alEnviar, alCerrar }) {
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  useEffect(() => { if (abierto) setTexto('') }, [abierto])
  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const ok = await alEnviar(texto.trim())
    setEnviando(false)
    if (ok) alCerrar()
  }
  return (
    <Modal abierto={abierto} titulo={titulo} alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form="modal-texto" cargando={enviando} disabled={!texto.trim()}>{textoBoton}</Boton></>}>
      <form id="modal-texto" onSubmit={enviar}>
        <Campo etiqueta={etiqueta} ayuda={ayuda} como={multilinea ? 'textarea' : 'input'} rows={4} maxLength={maximo} value={texto} onChange={(e) => setTexto(e.target.value)} autoFocus />
      </form>
    </Modal>
  )
}

/** Calificación del fabricante: 1 a 5 estrellas y comentario opcional (una vez por orden). */
export function ModalCalificar({ abierto, fabricante, alEnviar, alCerrar }) {
  const [estrellas, setEstrellas] = useState(0)
  const [comentario, setComentario] = useState('')
  const [enviando, setEnviando] = useState(false)
  const enviar = async () => {
    setEnviando(true)
    const ok = await alEnviar(estrellas, comentario.trim() || null)
    setEnviando(false)
    if (ok) alCerrar()
  }
  return (
    <Modal abierto={abierto} titulo="Calificar al fabricante" alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton cargando={enviando} disabled={!estrellas} onClick={enviar}>Enviar calificación</Boton></>}>
      <div className="flex flex-col gap-3">
        <p className="text-sm">¿Cómo fue tu experiencia con <b>{fabricante}</b> en esta orden?</p>
        <Estrellas valor={estrellas} alCambiar={setEstrellas} tamano="size-8" />
        <Campo etiqueta="Comentario (opcional)" como="textarea" rows={3} maxLength={1000} value={comentario} onChange={(e) => setComentario(e.target.value)}
          ayuda="Se publica en el perfil del fabricante sin tu razón social. No incluyas datos de contacto." />
      </div>
    </Modal>
  )
}
