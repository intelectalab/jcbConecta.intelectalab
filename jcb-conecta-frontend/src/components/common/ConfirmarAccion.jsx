import Boton from './Boton'
import Modal from './Modal'

/** Confirmación de una acción. */
export default function ConfirmarAccion({ abierto, titulo, mensaje, textoConfirmar = 'Confirmar', peligro = false, cargando, alConfirmar, alCerrar }) {
  return (
    <Modal abierto={abierto} titulo={titulo} alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>{/^cancelar/i.test(textoConfirmar) ? 'Volver' : 'Cancelar'}</Boton>
        <Boton variante={peligro ? 'peligro' : 'primario'} cargando={cargando} onClick={alConfirmar}>{textoConfirmar}</Boton></>}>
      <p className="text-sm">{mensaje}</p>
    </Modal>
  )
}
