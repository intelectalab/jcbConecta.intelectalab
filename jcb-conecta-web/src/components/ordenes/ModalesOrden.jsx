import { useEffect, useState } from 'react'
import { monto } from '../../utils/formato'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Estrellas from '../common/Estrellas'
import Modal from '../common/Modal'

/**
 * Modal con un solo campo de texto (respuesta, resolución, motivo).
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

/** JCB registra el pago del saldo: monto recibido y número de operación (E55). Otra persona lo confirma después (D-34). */
export function ModalSaldo({ abierto, saldo, alEnviar, alCerrar }) {
  const [v, setV] = useState({ monto: '', referencia: '' })
  const [enviando, setEnviando] = useState(false)
  useEffect(() => { if (abierto) setV({ monto: saldo ?? '', referencia: '' }) }, [abierto, saldo])
  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const ok = await alEnviar({ monto: v.monto, referencia: v.referencia.trim() })
    setEnviando(false)
    if (ok) alCerrar()
  }
  return (
    <Modal abierto={abierto} titulo="Registrar pago del saldo" alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form="modal-saldo" cargando={enviando}>Registrar</Boton></>}>
      <form id="modal-saldo" onSubmit={enviar} className="flex flex-col gap-3">
        <p className="text-sm text-texto-suave">Después de registrarlo, lo confirma otra persona con nivel «Aprobar». Hasta entonces la mercadería no sale.</p>
        <Campo etiqueta="Monto recibido (US$)" type="number" min={saldo} step="0.01" required value={v.monto} onChange={(e) => setV((x) => ({ ...x, monto: e.target.value }))} ayuda={`Saldo de la orden: ${monto(saldo)}. Escribe lo que llegó al banco.`} />
        <Campo etiqueta="Número de operación" required maxLength={120} value={v.referencia} onChange={(e) => setV((x) => ({ ...x, referencia: e.target.value }))} ayuda="Cada número se usa una sola vez." />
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
