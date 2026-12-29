import { MessageCircle } from 'lucide-react'
import { useState } from 'react'
import { usePreferencias, useWhatsapp } from '../../hooks/useCuenta'
import { erroresCampos, mensajeError } from '../../utils/errores'
import { fecha } from '../../utils/formato'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Cargando from '../common/Cargando'
import Interruptor from '../common/Interruptor'
import MensajeError from '../common/MensajeError'
import Tarjeta from '../common/Tarjeta'

/** Número de WhatsApp y aceptación para recibir avisos (F2-6, D-20). */
function WhatsappCuenta({ w }) {
  const [numero, setNumero] = useState('')
  const [acepto, setAcepto] = useState(false)
  const [error, setError] = useState(null)
  const [guardando, setGuardando] = useState(false)
  if (!w.datos?.activo) return null
  const aceptar = async (e) => {
    e.preventDefault()
    setGuardando(true); setError(null)
    try { await w.aceptar(numero); setNumero(''); setAcepto(false) } catch (x) { setError(erroresCampos(x).numero ?? erroresCampos(x).acepto ?? mensajeError(x)) } finally { setGuardando(false) }
  }
  return (
    <div className="mb-4 rounded-control border border-borde p-3">
      <div className="mb-2 flex items-center gap-2 font-medium"><MessageCircle className="size-4 text-exito" aria-hidden />Avisos por WhatsApp</div>
      {w.datos.aceptado_at ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>Recibes los avisos que marques en la columna WhatsApp en <b>{w.datos.numero}</b> (aceptado el {fecha(w.datos.aceptado_at)}).</span>
          <Boton tamano="sm" variante="secundario" onClick={w.retirar}>Dejar de recibir</Boton>
        </div>
      ) : (
        <form onSubmit={aceptar} className="flex flex-col gap-2">
          <p className="text-sm text-texto-suave">Registra tu número con el código de país y elige abajo qué avisos quieres recibir.</p>
          <div className="flex flex-wrap items-start gap-2">
            <Campo className="min-w-56 flex-1" placeholder="+58 412 1234567" value={numero} onChange={(e) => setNumero(e.target.value)} aria-label="Número de WhatsApp" error={error} />
            <Boton type="submit" cargando={guardando} disabled={!numero.trim() || !acepto}>Guardar</Boton>
          </div>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} />
            Acepto recibir avisos de JCB CONECTA por WhatsApp. Puedo dejar de recibirlos cuando quiera.</label>
        </form>
      )}
      {w.datos.prueba && <p className="mt-2 text-xs text-texto-suave">JCB está terminando de activar WhatsApp: por ahora los mensajes se registran pero todavía no se envían.</p>}
    </div>
  )
}

export default function PreferenciasNotificacion() {
  const p = usePreferencias()
  const w = useWhatsapp()
  if (p.error) return <MensajeError mensaje={p.error} alReintentar={p.recargar} />
  if (!p.datos) return <Cargando />
  const conWhatsapp = Boolean(w.datos?.activo)
  const aceptado = Boolean(w.datos?.aceptado_at)
  return (
    <Tarjeta titulo="Preferencias de notificación">
      <WhatsappCuenta w={w} />
      <table className="w-full text-sm">
        <thead className="text-xs text-texto-suave"><tr><th scope="col" className="py-2 text-left font-medium">Evento</th><th scope="col" className="px-1.5 py-2 font-medium">En la app</th>
          <th scope="col" className="px-1.5 py-2 font-medium">Correo</th>{conWhatsapp && <th scope="col" className="px-1.5 py-2 font-medium">WhatsApp</th>}</tr></thead>
        <tbody>
          {p.datos.map((e) => (
            <tr key={e.evento} className="border-t border-borde">
              <td className="py-2">{e.etiqueta}</td>
              <td className="px-1.5 py-2 text-center"><Interruptor activo={e.app} etiqueta={`${e.etiqueta} en la app`} alCambiar={(v) => p.cambiar(e.evento, 'app', v)} /></td>
              <td className="px-1.5 py-2 text-center"><Interruptor activo={e.correo} etiqueta={`${e.etiqueta} por correo`} alCambiar={(v) => p.cambiar(e.evento, 'correo', v)} /></td>
              {conWhatsapp && <td className="px-1.5 py-2 text-center"><Interruptor activo={e.whatsapp} etiqueta={`${e.etiqueta} por WhatsApp`} deshabilitado={!aceptado}
                alCambiar={(v) => p.cambiar(e.evento, 'whatsapp', v)} /></td>}
            </tr>
          ))}
        </tbody>
      </table>
      {conWhatsapp && !aceptado && <p className="mt-2 text-xs text-texto-suave">La columna WhatsApp se activa cuando registras tu número.</p>}
    </Tarjeta>
  )
}
