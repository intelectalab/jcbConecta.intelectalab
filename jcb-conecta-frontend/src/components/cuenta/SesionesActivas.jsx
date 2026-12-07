import { useSesiones } from '../../hooks/useCuenta'
import { fechaHora } from '../../utils/formato'
import Boton from '../common/Boton'
import Cargando from '../common/Cargando'
import Insignia from '../common/Insignia'
import MensajeError from '../common/MensajeError'
import Tarjeta from '../common/Tarjeta'

export default function SesionesActivas() {
  const s = useSesiones()
  return (
    <Tarjeta titulo="Sesiones activas">
      {s.error && <MensajeError mensaje={s.error} alReintentar={s.recargar} />}
      {!s.datos && !s.error && <Cargando />}
      <ul className="divide-y divide-borde">
        {(s.datos ?? []).map((x) => (
          <li key={x.id} className="flex items-center justify-between gap-3 py-2">
            <div><div className="text-sm font-medium">{x.dispositivo}</div><div className="text-xs text-texto-suave">{x.ip ?? 'IP desconocida'} · última actividad {fechaHora(x.actividad_at)}</div></div>
            {x.actual ? <Insignia tono="info">Esta sesión</Insignia> : <Boton variante="secundario" tamano="sm" onClick={() => s.cerrar(x.id)}>Cerrar</Boton>}
          </li>
        ))}
      </ul>
    </Tarjeta>
  )
}
