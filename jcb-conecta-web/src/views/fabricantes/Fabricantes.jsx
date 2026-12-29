import { Ban, CheckCircle2, ClipboardCheck, Eye, Factory, MailQuestion, Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from '@/navegacion'
import BarraFiltros from '../../components/common/BarraFiltros'
import ModalVerComo from '../../components/ModalVerComo'
import { useAuth } from '../../context/AuthContext'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import ConfirmarAccion from '../../components/common/ConfirmarAccion'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import { Calificacion } from '../../components/common/Estrellas'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Tabla from '../../components/common/Tabla'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import ModalInvitar from '../../components/empresas/ModalInvitar'
import ModalPlan from '../../components/empresas/ModalPlan'
import { useMenu } from '../../context/MenuContext'
import useFabricantes from '../../hooks/useFabricantes'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { FABRICANTE } from '../../utils/estados'
import { fecha } from '../../utils/formato'

/* Filtros y tarjetas dinámicas (la API devuelve todos los fabricantes y se filtran en el navegador). */
const FILTROS = [
  { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (x) => x.estado, opciones: Object.values(FABRICANTE).map((e) => ({ value: e, label: e })) },
  { clave: 'rubro', etiqueta: 'Rubro', todos: 'Todos los rubros', valor: (x) => x.rubro },
  { clave: 'plan', etiqueta: 'Plan', todos: 'Todos los planes', valor: (x) => x.plan?.nombre },
]
const TARJETAS = [
  { clave: 'en_revision', prueba: (x) => x.estado === FABRICANTE.EN_REVISION },
  { clave: 'invitados', prueba: (x) => x.estado === FABRICANTE.INVITADO },
  { clave: 'aprobados', prueba: (x) => x.estado === FABRICANTE.APROBADO },
  { clave: 'fuera', prueba: (x) => x.estado === FABRICANTE.SUSPENDIDO || x.estado === FABRICANTE.RECHAZADO },
]
const TEXTO = (x) => [x.razon_social, x.ruc, x.rubro, x.punto_produccion]

const FRASE = {
  [FABRICANTE.INVITADO]: 'Falta que complete su registro.', [FABRICANTE.EN_REVISION]: 'Espera que revises sus documentos.', [FABRICANTE.APROBADO]: 'Ya puede publicar y vender.',
  [FABRICANTE.SUSPENDIDO]: 'No puede vender hasta que lo reactives.', [FABRICANTE.RECHAZADO]: 'JCB no aprobó su ingreso.',
}

export default function Fabricantes() {
  const f = useFabricantes()
  const fl = useFiltrosLista(f.datos?.fabricantes, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const tarjeta = (clave) => ({ valor: f.datos ? fl.conteos[clave] : '—', activa: fl.tarjeta === clave, alSeleccionar: () => fl.elegirTarjeta(clave) })
  const navegar = useNavigate()
  const { secciones } = useMenu()
  const puedeEvaluar = secciones.some((s) => s.items.some((i) => i.clave === 'evaluacion'))
  const [invitando, setInvitando] = useState(false)
  const [confirmar, setConfirmar] = useState(null)
  const { usuario } = useAuth()
  const [verComo, setVerComo] = useState(null)
  const [planDe, setPlanDe] = useState(null)

  const acciones = (x) => {
    if (x.estado === FABRICANTE.APROBADO) return (
      <div className="flex justify-end gap-2">
        {usuario.puede_ver_como && <Boton variante="fantasma" tamano="sm" icono={Eye} onClick={() => setVerComo(x.razon_social)}>Ver como</Boton>}
        <Boton variante="secundario" tamano="sm" onClick={() => setConfirmar({ x, accion: 'suspender' })}>Suspender</Boton>
      </div>
    )
    if (x.estado === FABRICANTE.SUSPENDIDO) return <Boton variante="secundario" tamano="sm" onClick={() => setConfirmar({ x, accion: 'reactivar' })}>Reactivar</Boton>
    if (x.estado === FABRICANTE.EN_REVISION && puedeEvaluar) return <Boton tamano="sm" onClick={() => navegar('/evaluacion-fabricantes', { state: { id: x.id } })}>Evaluar</Boton>
    return null
  }

  const columnas = [
    { clave: 'f', titulo: 'Fabricante', render: (x) => <><div className="font-medium">{x.razon_social}</div></> },
    {
      clave: 'plan', titulo: 'Plan', render: (x) => (
        <>
          <div>{x.plan.nombre}</div>
          {x.plan_hasta && <div className="text-xs text-texto-suave">Hasta {fecha(x.plan_hasta)}</div>}
          {f.datos.puede_cambiar_plan && <button type="button" className="text-xs text-primario underline" aria-label={`Cambiar el plan de ${x.razon_social}`} onClick={() => setPlanDe(x)}>Cambiar</button>}
        </>
      ),
    },
    { clave: 'productos', titulo: 'Productos' },
    { clave: 'calificacion', titulo: 'Calificación', render: (x) => <Calificacion datos={x.calificacion} compacta /> },
    { clave: 'estado', titulo: 'Estado', render: (x) => <Insignia>{x.estado}</Insignia> },
    { clave: 'acciones', titulo: '', className: 'text-right', render: acciones },
  ]

  return (
    <div>
      {planDe && <ModalPlan empresa={planDe} planes={f.datos.planes} alCerrar={() => setPlanDe(null)} alGuardar={f.cambiarPlan} />}
      {verComo && <ModalVerComo buscar={verComo} alCerrar={() => setVerComo(null)} />}
      <EncabezadoPagina titulo="Fabricantes" descripcion="Los talleres que venden. Pueden publicar cuando JCB los aprueba."
        acciones={<><BotonActualizar alActualizar={f.recargar} cargando={f.cargando} /><Boton icono={Plus} onClick={() => setInvitando(true)}>Invitar fabricante</Boton></>} />
      {f.error ? <MensajeError mensaje={f.error} alReintentar={f.recargar} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="En revisión" icono={ClipboardCheck} detalle={puedeEvaluar ? 'Por evaluar su expediente' : 'Esperan la evaluación'} {...tarjeta('en_revision')} />
            <TarjetaIndicador etiqueta="Invitados" icono={MailQuestion} detalle="Aún no completan su registro" {...tarjeta('invitados')} />
            <TarjetaIndicador etiqueta="Aprobados" icono={CheckCircle2} detalle="Pueden publicar" {...tarjeta('aprobados')} />
            <TarjetaIndicador etiqueta="Suspendidos o rechazados" icono={Ban} detalle="Sin acceso" {...tarjeta('fuera')} />
          </div>
          <BarraFiltros f={fl} placeholder="Buscar fabricante, RUC o rubro" />
          <Tabla portada={(x) => ({ icono: Factory, rol: 'fabricante', sub: x.rubro, frase: FRASE[x.estado], pie: x.ruc && `RUC ${x.ruc}${x.punto_produccion ? ` · ${x.punto_produccion}` : ''}` })} columnas={columnas} filas={fl.filtrados} cargando={f.cargando}
            vacio={fl.activos ? 'Ningún fabricante coincide con los filtros.' : 'Aún no hay fabricantes. Invita al primero.'} />
        </>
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
