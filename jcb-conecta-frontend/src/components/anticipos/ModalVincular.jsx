import { useState } from 'react'
import { useOrdenesVinculables } from '../../hooks/useAnticipos'
import { monto } from '../../utils/formato'
import Boton from '../common/Boton'
import Cargando from '../common/Cargando'
import Modal from '../common/Modal'

/** Vincula un anticipo Confirmado a una orden del mismo comprador, sin anticipo y sin iniciar. */
export default function ModalVincular({ anticipo, alVincular, alCerrar }) {
  const { ordenes, elegida, setElegida } = useOrdenesVinculables(anticipo)
  const [enviando, setEnviando] = useState(false)

  if (!anticipo) return null

  const vincular = async () => {
    setEnviando(true)
    const ok = await alVincular(anticipo.id, 'vincular', elegida)
    setEnviando(false)
    if (ok) alCerrar()
  }

  return (
    <Modal abierto titulo={`Vincular ${anticipo.codigo} a una orden`} alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton disabled={!elegida} cargando={enviando} onClick={vincular}>Vincular</Boton></>}>
      {!ordenes ? <Cargando /> : !ordenes.length ? <p className="text-sm text-texto-suave">El comprador no tiene órdenes pendientes de anticipo.</p> : (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm">Anticipo de {monto(anticipo.monto)} · {anticipo.comprador}<span className="block text-texto-suave">Al vincularlo, la orden pasa a «Anticipo confirmado».</span></legend>
          {ordenes.map((o) => (
            <label key={o.id} className={`flex cursor-pointer items-center gap-3 rounded-control border p-3 text-sm ${elegida === o.id ? 'border-primario' : 'border-borde'}`}>
              <input type="radio" name="orden" disabled={!o.cubre} checked={elegida === o.id} onChange={() => setElegida(o.id)} />
              <span className="flex-1"><b>{o.codigo}</b> · {o.producto}{o.sugerida && <span className="ml-2 text-xs text-info">Indicada por el comprador</span>}
                <span className="block text-xs text-texto-suave">Total {monto(o.total)} · anticipo sugerido {monto(o.sugerido)}</span>
                {!o.cubre && <span className="block text-xs text-peligro">El anticipo no cubre lo que pide la condición de pago.</span>}</span>
            </label>
          ))}
        </fieldset>
      )}
    </Modal>
  )
}
