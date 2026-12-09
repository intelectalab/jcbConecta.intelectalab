import { Send } from 'lucide-react'
import { useState } from 'react'
import Boton from '../../components/common/Boton'
import Campo from '../../components/common/Campo'
import Cargando from '../../components/common/Cargando'
import ConfirmarAccion from '../../components/common/ConfirmarAccion'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import MensajeError from '../../components/common/MensajeError'
import Tarjeta from '../../components/common/Tarjeta'
import { useComunicados } from '../../hooks/useSoporte'
import { fechaHora } from '../../utils/formato'

const VACIO = { audiencia: 'Todos', titulo: '', mensaje: '' }

/** Comunicados (JCB): aviso a compradores activos, fabricantes aprobados o a toda la red (P-39). */
export default function Comunicados() {
  const { lista, enviar: enviarComunicado } = useComunicados()
  const [v, setV] = useState(VACIO)
  const [errores, setErrores] = useState({})
  const [confirmando, setConfirmando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const d = lista.datos

  const enviar = async () => {
    setEnviando(true)
    const r = await enviarComunicado(v)
    setEnviando(false)
    setConfirmando(false)
    setErrores(r.errores)
    if (r.ok) setV(VACIO)
  }

  return (
    <div>
      <EncabezadoPagina titulo="Comunicados" descripcion="Envía avisos a compradores, fabricantes o a toda la red. Solo los reciben las cuentas activas." />
      {lista.error ? <MensajeError mensaje={lista.error} alReintentar={lista.recargar} /> : !d ? <Cargando /> : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Tarjeta titulo="Nuevo comunicado">
            <form onSubmit={(e) => { e.preventDefault(); setConfirmando(true) }} className="flex flex-col gap-3">
              <Campo etiqueta="Audiencia" error={errores.audiencia}>
                <select className="w-full rounded-control border border-borde bg-superficie px-3 py-2 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" value={v.audiencia} onChange={(e) => setV((x) => ({ ...x, audiencia: e.target.value }))}>
                  {d.audiencias.map((a) => <option key={a}>{a}</option>)}
                </select>
              </Campo>
              <Campo etiqueta="Título" required maxLength={160} value={v.titulo} onChange={(e) => setV((x) => ({ ...x, titulo: e.target.value }))} error={errores.titulo} />
              <Campo etiqueta="Mensaje" como="textarea" rows={5} required maxLength={2000} value={v.mensaje} onChange={(e) => setV((x) => ({ ...x, mensaje: e.target.value }))} error={errores.mensaje} />
              <div><Boton type="submit" icono={Send}>Enviar comunicado</Boton></div>
            </form>
          </Tarjeta>
          <Tarjeta titulo="Historial">
            {!d.comunicados.length ? <EstadoVacio mensaje="Aún no se enviaron comunicados." /> : (
              <ul className="flex flex-col divide-y divide-borde">
                {d.comunicados.map((c) => (
                  <li key={c.id} className="py-2 text-sm">
                    <b>{c.titulo}</b>
                    <p className="whitespace-pre-line text-texto-suave">{c.mensaje}</p>
                    <div className="text-xs text-texto-suave">{fechaHora(c.fecha)} · {c.audiencia} · {c.cuentas} cuentas{c.autor ? ` · ${c.autor}` : ''}</div>
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>
        </div>
      )}
      <ConfirmarAccion abierto={confirmando} titulo="Enviar comunicado" cargando={enviando} alConfirmar={enviar} alCerrar={() => setConfirmando(false)} textoConfirmar="Enviar"
        mensaje={`Se enviará «${v.titulo}» a ${v.audiencia === 'Todos' ? 'todas las cuentas activas' : `los ${v.audiencia.toLowerCase()} activos`}. No se puede retirar.`} />
    </div>
  )
}
