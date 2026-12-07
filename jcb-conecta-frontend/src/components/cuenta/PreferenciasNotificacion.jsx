import { usePreferencias } from '../../hooks/useCuenta'
import Cargando from '../common/Cargando'
import Interruptor from '../common/Interruptor'
import MensajeError from '../common/MensajeError'
import Tarjeta from '../common/Tarjeta'

export default function PreferenciasNotificacion() {
  const p = usePreferencias()
  if (p.error) return <MensajeError mensaje={p.error} alReintentar={p.recargar} />
  if (!p.datos) return <Cargando />
  return (
    <Tarjeta titulo="Preferencias de notificación">
      <table className="w-full text-sm">
        <thead className="text-xs text-texto-suave"><tr><th scope="col" className="py-2 text-left font-medium">Evento</th><th scope="col" className="py-2 font-medium">En la app</th><th scope="col" className="py-2 font-medium">Correo</th></tr></thead>
        <tbody>
          {p.datos.map((e) => (
            <tr key={e.evento} className="border-t border-borde">
              <td className="py-2">{e.etiqueta}</td>
              <td className="py-2 text-center"><Interruptor activo={e.app} etiqueta={`${e.etiqueta} en la app`} alCambiar={(v) => p.cambiar(e.evento, 'app', v)} /></td>
              <td className="py-2 text-center"><Interruptor activo={e.correo} etiqueta={`${e.etiqueta} por correo`} alCambiar={(v) => p.cambiar(e.evento, 'correo', v)} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Tarjeta>
  )
}
