import { CalendarDays, Factory, Megaphone, Send, ShoppingBag } from 'lucide-react'
import { useMemo, useState } from 'react'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import Campo from '../../components/common/Campo'
import Cargando from '../../components/common/Cargando'
import ConfirmarAccion from '../../components/common/ConfirmarAccion'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import MensajeError from '../../components/common/MensajeError'
import Tarjeta from '../../components/common/Tarjeta'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { useComunicados } from '../../hooks/useSoporte'
import { fechaHora, mes } from '../../utils/formato'
import { AUDIENCIA } from '../../utils/estados'

// Audiencias de Comunicado::AUDIENCIAS (no están en utils/estados.js).
const VACIO = { audiencia: AUDIENCIA.TODOS, titulo: '', mensaje: '' }

/* Filtros y tarjetas dinámicas del historial (la API envía todos los comunicados). */
const mesDe = (valor) => new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', timeZone: 'America/Lima' }).format(new Date(valor))
const MES_ACTUAL = mesDe(new Date())
const TARJETAS = [
  { clave: 'este_mes', prueba: (c) => mesDe(c.fecha) === MES_ACTUAL },
  { clave: 'todos', prueba: (c) => c.audiencia === AUDIENCIA.TODOS },
  { clave: 'compradores', prueba: (c) => c.audiencia === AUDIENCIA.COMPRADORES },
  { clave: 'fabricantes', prueba: (c) => c.audiencia === AUDIENCIA.FABRICANTES },
]
const TEXTO = (c) => [c.titulo, c.mensaje, c.autor]

/** Comunicados (JCB): aviso a compradores activos, fabricantes aprobados o a toda la red (P-39). */
export default function Comunicados() {
  const { lista, enviar: enviarComunicado } = useComunicados()
  const [v, setV] = useState(VACIO)
  const [errores, setErrores] = useState({})
  const [confirmando, setConfirmando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const d = lista.datos
  // Los meses del desplegable salen del historial (el más reciente primero).
  const filtros = useMemo(() => {
    const meses = [...new Set((d?.comunicados ?? []).map((c) => mesDe(c.fecha)))].sort().reverse()
    return [
      { clave: 'audiencia', etiqueta: 'Audiencia', todos: 'Todas las audiencias', valor: (c) => c.audiencia, opciones: Object.values(AUDIENCIA).map((a) => ({ value: a, label: a })) },
      { clave: 'mes', etiqueta: 'Mes', todos: 'Todos los meses', valor: (c) => mesDe(c.fecha), opciones: meses.map((m) => ({ value: m, label: mes(m) })) },
      { clave: 'autor', etiqueta: 'Enviado por', todos: 'Todos los autores', valor: (c) => c.autor },
    ]
  }, [d])
  const f = useFiltrosLista(d?.comunicados, { filtros, tarjetas: TARJETAS, texto: TEXTO })
  const tarjeta = (clave) => ({ valor: f.conteos[clave], activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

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
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Este mes" icono={CalendarDays} detalle="Comunicados enviados" {...tarjeta('este_mes')} />
            <TarjetaIndicador etiqueta="A toda la red" icono={Megaphone} detalle="Compradores y fabricantes" {...tarjeta('todos')} />
            <TarjetaIndicador etiqueta="A compradores" icono={ShoppingBag} detalle="Solo compradores activos" {...tarjeta('compradores')} />
            <TarjetaIndicador etiqueta="A fabricantes" icono={Factory} detalle="Solo fabricantes aprobados" {...tarjeta('fabricantes')} />
          </div>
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
              <BarraFiltros f={f} placeholder="Buscar título o mensaje" />
              {!f.filtrados.length ? <EstadoVacio mensaje={f.activos ? 'Ningún comunicado coincide con los filtros.' : 'Aún no se enviaron comunicados.'} /> : (
                <ul className="flex flex-col divide-y divide-borde">
                  {f.filtrados.map((c) => (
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
        </>
      )}
      <ConfirmarAccion abierto={confirmando} titulo="Enviar comunicado" cargando={enviando} alConfirmar={enviar} alCerrar={() => setConfirmando(false)} textoConfirmar="Enviar"
        mensaje={`Se enviará «${v.titulo}» a ${v.audiencia === AUDIENCIA.TODOS ? 'todas las cuentas activas' : `los ${v.audiencia.toLowerCase()} activos`}. No se puede retirar.`} />
    </div>
  )
}
