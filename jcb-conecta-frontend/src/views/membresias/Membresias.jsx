import { CheckCircle2, Clock, Pencil, XCircle } from 'lucide-react'
import { useState } from 'react'
import useRutas from '../../hooks/useRutas'
import { Link } from 'react-router-dom'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Campo from '../../components/common/Campo'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Modal from '../../components/common/Modal'
import Tabla from '../../components/common/Tabla'
import Tarjeta from '../../components/common/Tarjeta'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import ModalEditarPlan from '../../components/membresias/ModalEditarPlan'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import useMembresias from '../../hooks/useMembresias'
import { duracion, fechaHora, precioPlan } from '../../utils/formato'
import { SOLICITUD_PLAN } from '../../utils/estados'
import Par from '../../components/common/Par'

/* Filtros y tarjetas dinámicas de las solicitudes de cambio de plan (la API envía las últimas 100, pendientes primero). */
const FILTROS = [
  { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (s) => s.estado, opciones: Object.values(SOLICITUD_PLAN).map((e) => ({ value: e, label: e })) },
  { clave: 'tipo', etiqueta: 'Tipo', todos: 'Compradores y fabricantes', valor: (s) => s.tipo },
  { clave: 'plan', etiqueta: 'Plan solicitado', todos: 'Todos los planes', valor: (s) => s.plan },
]
const TARJETAS = [
  { clave: 'pendientes', prueba: (s) => s.estado === SOLICITUD_PLAN.PENDIENTE },
  { clave: 'aplicadas', prueba: (s) => s.estado === SOLICITUD_PLAN.APLICADA },
  { clave: 'rechazadas', prueba: (s) => s.estado === SOLICITUD_PLAN.RECHAZADA },
]
const TEXTO = (s) => [s.empresa, s.plan, s.plan_actual, s.referencia_pago, s.nota]

function ListaPlanes({ titulo, planes, detalle, alEditar }) {
  return (
    <Tarjeta titulo={titulo}>
      <ul className="divide-y divide-borde">
        {planes.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-3 py-2">
            <div><div className="font-medium">{p.nombre}</div><div className="text-xs text-texto-suave">{detalle(p)}</div></div>
            <div className="flex items-center gap-2"><b className="text-sm">{precioPlan(p)}</b>
              <button type="button" onClick={() => alEditar(p)} className="rounded-control p-1.5 text-texto-suave hover:bg-superficie-alt" aria-label={`Editar plan ${p.nombre}`}><Pencil className="size-4" /></button></div>
          </li>
        ))}
      </ul>
    </Tarjeta>
  )
}

export default function Membresias() {
  const tieneRuta = useRutas()
  const m = useMembresias()
  const [editando, setEditando] = useState(null)
  const [resolviendo, setResolviendo] = useState(null)
  const [texto, setTexto] = useState('')
  const f = useFiltrosLista(m.solicitudes.datos, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const tarjeta = (clave) => ({ valor: m.solicitudes.datos ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

  const columnas = [
    { clave: 'empresa', titulo: 'Empresa', render: (s) => <><div className="font-medium">{s.empresa}</div><div className="text-xs text-texto-suave">{s.tipo} · {fechaHora(s.fecha)}</div></> },
    { clave: 'cambio', titulo: 'Cambio', render: (s) => <Par desde={s.plan_actual} hasta={s.plan} tipo="hacia" /> },
    { clave: 'estado', titulo: 'Estado', render: (s) => <><Insignia>{s.estado}</Insignia>{s.referencia_pago && <div className="text-xs text-texto-suave">{s.referencia_pago}</div>}{s.nota && <div className="text-xs text-texto-suave">{s.nota}</div>}</> },
    {
      clave: 'acciones', titulo: '', className: 'text-right', render: (s) => s.estado !== SOLICITUD_PLAN.PENDIENTE ? null : (
        <div className="flex justify-end gap-2">
          <Boton variante="secundario" tamano="sm" onClick={() => { setTexto(''); setResolviendo({ s, tipo: 'rechazar' }) }}>Rechazar</Boton>
          <Boton tamano="sm" onClick={() => { setTexto(''); setResolviendo({ s, tipo: 'aplicar' }) }}>Aplicar</Boton>
        </div>
      ),
    },
  ]

  const confirmar = async () => {
    const ok = resolviendo.tipo === 'aplicar' ? await m.aplicar(resolviendo.s.id, texto) : await m.rechazar(resolviendo.s.id, texto)
    if (ok) setResolviendo(null)
  }

  return (
    <div className="flex flex-col gap-5">
      <EncabezadoPagina titulo="Membresías" descripcion="Planes, límites y nivel de recomendación. Los precios se muestran sin impuesto."
        acciones={<BotonActualizar alActualizar={() => { m.planes.recargar(); m.solicitudes.recargar() }} cargando={m.planes.cargando} />} />
      {m.planes.error && <MensajeError mensaje={m.planes.error} alReintentar={m.planes.recargar} />}
      {!m.planes.datos ? <Cargando /> : (
        <div className="grid gap-4 lg:grid-cols-2">
          <ListaPlanes titulo="Planes de comprador" planes={m.planes.datos.comprador} alEditar={setEditando}
            detalle={(p) => `${p.descripcion} · recomendaciones ${String(p.recomendaciones ?? '').toLowerCase()}`} />
          <ListaPlanes titulo="Planes de fabricante" planes={m.planes.datos.fabricante} alEditar={setEditando}
            detalle={(p) => `${p.limite_productos ?? 'Sin límite de'} productos · video hasta ${duracion(p.video_max_segundos)} · nivel de recomendación ${p.nivel_recomendacion}/3`} />
        </div>
      )}
      <p className="text-sm text-texto-suave">Los límites de video se validan al subir cada producto.
        {(tieneRuta('/fabricantes') || tieneRuta('/compradores')) && <> El plan de cada cuenta se cambia desde {[tieneRuta('/fabricantes') && <Link key="f" className="text-primario hover:underline" to="/fabricantes">Fabricantes</Link>,
          tieneRuta('/compradores') && <Link key="c" className="text-primario hover:underline" to="/compradores">Compradores</Link>].filter(Boolean).reduce((a, b) => [a, ' y ', b])}.</>}</p>
      <Tarjeta titulo="Solicitudes de cambio de plan">
        {m.solicitudes.error ? <MensajeError mensaje={m.solicitudes.error} alReintentar={m.solicitudes.recargar} /> : (
          <>
            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
              <TarjetaIndicador etiqueta="Por resolver" icono={Clock} detalle="Esperan el pago o tu decisión" {...tarjeta('pendientes')} />
              <TarjetaIndicador etiqueta="Aplicadas" icono={CheckCircle2} detalle="Plan ya cambiado" {...tarjeta('aplicadas')} />
              <TarjetaIndicador etiqueta="Rechazadas" icono={XCircle} detalle="Sin cambio de plan" {...tarjeta('rechazadas')} />
            </div>
            <BarraFiltros f={f} placeholder="Buscar empresa, plan o referencia" />
            <Tabla columnas={columnas} filas={f.filtrados} cargando={m.solicitudes.cargando}
              vacio={f.activos ? 'Ninguna solicitud coincide con los filtros.' : 'No hay solicitudes de cambio de plan.'} />
          </>
        )}
      </Tarjeta>
      {editando && <ModalEditarPlan plan={editando} alCerrar={() => setEditando(null)} alGuardar={m.guardarPlan} />}
      <Modal abierto={Boolean(resolviendo)} titulo={resolviendo?.tipo === 'aplicar' ? 'Aplicar plan' : 'Rechazar solicitud'} alCerrar={() => setResolviendo(null)}
        pie={<><Boton variante="secundario" onClick={() => setResolviendo(null)}>Cancelar</Boton>
          <Boton variante={resolviendo?.tipo === 'aplicar' ? 'primario' : 'peligro'} onClick={confirmar} disabled={resolviendo?.tipo === 'aplicar' && !texto.trim()}>
            {resolviendo?.tipo === 'aplicar' ? 'Aplicar plan' : 'Rechazar'}</Boton></>}>
        <p className="mb-3 text-sm">{resolviendo?.s.empresa}: <Par desde={resolviendo?.s.plan_actual} hasta={resolviendo?.s.plan} tipo="hacia" /></p>
        {resolviendo?.tipo === 'aplicar'
          ? <Campo etiqueta="Referencia del pago" placeholder="N.º de transferencia, Zelle, pago móvil…" value={texto} onChange={(e) => setTexto(e.target.value)} />
          : <Campo etiqueta="Motivo (opcional)" value={texto} onChange={(e) => setTexto(e.target.value)} />}
      </Modal>
    </div>
  )
}
