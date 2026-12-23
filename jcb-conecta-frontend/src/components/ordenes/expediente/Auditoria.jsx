import { fechaHora } from '../../../utils/formato'
import Tarjeta from '../../common/Tarjeta'

/** Bitácora de la orden, su cotización, su anticipo y sus casos (solo JCB), dentro de la pestaña Historial. */
export default function Auditoria({ eventos }) {
  return (
    <Tarjeta titulo="Bitácora con cada usuario (solo JCB)" acciones={<span className="text-xs text-texto-suave">{eventos.length} eventos</span>}>
      {!eventos.length ? <p className="text-sm text-texto-suave">Sin eventos registrados.</p> : (
        <ul className="flex flex-col divide-y divide-borde">
          {eventos.map((e, i) => (
            <li key={i} className="py-2 text-sm">
              <div>{e.accion}</div>
              <div className="text-xs text-texto-suave">{fechaHora(e.fecha)} · {e.usuario} · {e.modulo}</div>
            </li>
          ))}
        </ul>
      )}
    </Tarjeta>
  )
}
