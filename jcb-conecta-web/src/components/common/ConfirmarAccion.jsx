import { AlertTriangle, CircleHelp } from 'lucide-react'
import Boton from './Boton'
import Modal from './Modal'

/** Confirmación de una acción: qué va a pasar, antes de que pase. */
export default function ConfirmarAccion({ abierto, titulo, mensaje, textoConfirmar = 'Confirmar', peligro = false, cargando, alConfirmar, alCerrar }) {
  const Icono = peligro ? AlertTriangle : CircleHelp
  return (
    <Modal abierto={abierto} titulo={titulo} alCerrar={alCerrar} ancho="max-w-md"
      pie={<><Boton variante="secundario" onClick={alCerrar}>{/^cancelar/i.test(textoConfirmar) ? 'Volver' : 'Cancelar'}</Boton>
        <Boton variante={peligro ? 'peligro' : 'primario'} cargando={cargando} onClick={alConfirmar}>{textoConfirmar}</Boton></>}>
      <div className="flex items-start gap-4 py-1">
        <span className={`late grid size-12 shrink-0 place-items-center rounded-full ${peligro ? 'bg-peligro-fondo text-peligro' : 'bg-acento/15 text-acento-fuerte'}`}><Icono className="size-6" aria-hidden /></span>
        <p className="self-center text-sm leading-relaxed">{mensaje}</p>
      </div>
    </Modal>
  )
}
