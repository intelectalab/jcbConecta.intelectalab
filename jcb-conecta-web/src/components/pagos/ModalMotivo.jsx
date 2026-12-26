import { useState } from 'react'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Modal from '../common/Modal'

/**
 * Pide el motivo de un rechazo (solicitud de pago o ajuste) o de un reverso de Kardex. alConfirmar(motivo) devuelve { ok, errores }.
 * etiqueta, ayuda, boton y variante cambian los textos del rechazo.
 */
export default function ModalMotivo({ titulo, descripcion, alConfirmar, alCerrar, etiqueta = 'Motivo del rechazo', ayuda = 'Lo verá quien lo solicitó.',
  boton = 'Rechazar', variante = 'peligro', minimo }) {
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const r = await alConfirmar(motivo)
    setEnviando(false)
    if (r.ok) alCerrar()
    else setError(r.errores.motivo ?? null)
  }
  return (
    <Modal abierto titulo={titulo} alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton variante={variante} type="submit" form="form-motivo" cargando={enviando}>{boton}</Boton></>}>
      <form id="form-motivo" onSubmit={enviar} className="flex flex-col gap-3">
        {descripcion && <p className="text-sm text-texto-suave">{descripcion}</p>}
        <Campo como="textarea" rows={3} etiqueta={etiqueta} required minLength={minimo} maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)}
          error={error} ayuda={ayuda} />
      </form>
    </Modal>
  )
}
