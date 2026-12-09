import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import ConfirmarAccion from '../../components/common/ConfirmarAccion'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import { Calificacion } from '../../components/common/Estrellas'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Pestanas from '../../components/common/Pestanas'
import Tabla from '../../components/common/Tabla'
import ModalInvitar from '../../components/empresas/ModalInvitar'
import { useMenu } from '../../context/MenuContext'
import useFabricantes from '../../hooks/useFabricantes'
import { FABRICANTE } from '../../utils/estados'

export default function Fabricantes() {
  const f = useFabricantes()
  const navegar = useNavigate()
  const { secciones } = useMenu()
  const puedeEvaluar = secciones.some((s) => s.items.some((i) => i.clave === 'evaluacion'))
  const [invitando, setInvitando] = useState(false)
  const [confirmar, setConfirmar] = useState(null)

  const acciones = (x) => {
    if (x.estado === FABRICANTE.APROBADO) return <Boton variante="secundario" tamano="sm" onClick={() => setConfirmar({ x, accion: 'suspender' })}>Suspender</Boton>
    if (x.estado === FABRICANTE.SUSPENDIDO) return <Boton variante="secundario" tamano="sm" onClick={() => setConfirmar({ x, accion: 'reactivar' })}>Reactivar</Boton>
    if (x.estado === FABRICANTE.EN_REVISION && puedeEvaluar) return <Boton tamano="sm" onClick={() => navegar('/evaluacion-fabricantes', { state: { id: x.id } })}>Evaluar</Boton>
    return null
  }

  const columnas = [
    { clave: 'f', titulo: 'Fabricante', render: (x) => <><div className="font-medium">{x.razon_social}</div><div className="text-xs text-texto-suave">RUC {x.ruc ?? '—'}{x.punto_produccion ? ` · ${x.punto_produccion}` : ''}</div></> },
    { clave: 'rubro', titulo: 'Rubro' },
    {
      clave: 'plan', titulo: 'Plan', render: (x) => (
        <select className="rounded-control border border-borde bg-superficie px-2 py-1 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" aria-label={`Plan de ${x.razon_social}`}
          value={x.plan.id} onChange={(e) => f.cambiarPlan(x.id, Number(e.target.value))}>
          {f.datos.planes.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </select>
      ),
    },
    { clave: 'productos', titulo: 'Productos' },
    { clave: 'calificacion', titulo: 'Calificación', render: (x) => <Calificacion datos={x.calificacion} compacta /> },
    { clave: 'estado', titulo: 'Estado', render: (x) => <Insignia>{x.estado}</Insignia> },
    { clave: 'acciones', titulo: '', className: 'text-right', render: acciones },
  ]

  const pestanas = [{ clave: '', etiqueta: 'Todos' }, ...(f.datos?.estados ?? []).map((e) => ({ clave: e, etiqueta: e }))]

  return (
    <div>
      <EncabezadoPagina titulo="Fabricantes" descripcion="Ingreso por invitación y aprobación de JCB. El fabricante solo publica una vez aprobado."
        acciones={<><BotonActualizar alActualizar={f.recargar} cargando={f.cargando} /><Boton icono={Plus} onClick={() => setInvitando(true)}>Invitar fabricante</Boton></>} />
      <Pestanas opciones={pestanas} activa={f.estado} alCambiar={f.setEstado} />
      {f.error ? <MensajeError mensaje={f.error} alReintentar={f.recargar} /> : (
        <Tabla columnas={columnas} filas={f.datos?.fabricantes} cargando={f.cargando}
          vacio={f.estado ? `No hay fabricantes en estado «${f.estado}».` : 'Aún no hay fabricantes. Invita al primero.'} />
      )}
      <ModalInvitar abierto={invitando} alCerrar={() => setInvitando(false)} alInvitar={f.invitar} />
      <ConfirmarAccion abierto={Boolean(confirmar)} titulo={confirmar?.accion === 'suspender' ? 'Suspender fabricante' : 'Reactivar fabricante'}
        mensaje={confirmar?.accion === 'suspender'
          ? `«${confirmar?.x.razon_social}» no podrá ingresar y se cerrarán sus sesiones.`
          : `«${confirmar?.x.razon_social}» volverá a estar aprobado y podrá ingresar.`}
        peligro={confirmar?.accion === 'suspender'} textoConfirmar={confirmar?.accion === 'suspender' ? 'Suspender' : 'Reactivar'}
        alCerrar={() => setConfirmar(null)} alConfirmar={async () => { await f.accion(confirmar.x.id, confirmar.accion); setConfirmar(null) }} />
    </div>
  )
}
