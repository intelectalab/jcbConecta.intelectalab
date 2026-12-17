import { useState } from 'react'
import { erroresCampos, mensajeError } from '../../utils/errores'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Modal from '../common/Modal'

/**
 * E44 (D-25): anular una cotización sin orden. No se borra ni se edita: queda «Anulada» con el motivo, que ven el
 * comprador y el fabricante.
 */
export default function ModalAnular({ cotizacion, alCerrar, alAnular }) {
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState(null)
  const [enviando, setEnviando] = useState(false)
  if (!cotizacion) return null

  const confirmar = async () => {
    setEnviando(true); setError(null)
    try { await alAnular(cotizacion.id, motivo.trim()); alCerrar() } catch (e) { setError(erroresCampos(e).motivo ?? mensajeError(e)) } finally { setEnviando(false) }
  }

  return (
    <Modal abierto titulo={`Anular la cotización ${cotizacion.codigo}`} alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Volver</Boton>
        <Boton variante="peligro" cargando={enviando} disabled={motivo.trim().length < 5} onClick={confirmar}>Anular cotización</Boton></>}>
      <div className="flex flex-col gap-3 text-sm">
        <p>La cotización queda <b>Anulada</b> en el historial y ya no se puede responder ni aceptar. El comprador y el fabricante reciben un aviso con el motivo. No cuenta en el límite mensual del comprador.</p>
        <Campo como="textarea" rows={3} etiqueta="Motivo" placeholder="Ej.: duplicada por error del comprador" maxLength={500}
          value={motivo} onChange={(e) => setMotivo(e.target.value)} error={error} autoFocus />
      </div>
    </Modal>
  )
}
