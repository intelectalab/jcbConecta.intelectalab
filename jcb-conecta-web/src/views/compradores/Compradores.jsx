import { Ban, CalendarPlus, CheckCircle2, Clock, Eye, FileText, ShoppingBag } from 'lucide-react'
import { useState } from 'react'
import BarraFiltros from '../../components/common/BarraFiltros'
import ModalVerComo from '../../components/ModalVerComo'
import { useAuth } from '../../context/AuthContext'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import ConfirmarAccion from '../../components/common/ConfirmarAccion'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Modal from '../../components/common/Modal'
import Tabla from '../../components/common/Tabla'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import DatosPersona from '../../components/empresas/DatosPersona'
import ExpedienteDocumentos from '../../components/empresas/ExpedienteDocumentos'
import ModalPlan from '../../components/empresas/ModalPlan'
import useCompradores from '../../hooks/useCompradores'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { fecha } from '../../utils/formato'
import { COMPRADOR } from '../../utils/estados'

// Estados de Comprador (Comprador::ESTADOS). Falta en utils/estados.js; se define aquí para no tocar archivos compartidos.
const ACCION = { [COMPRADOR.PENDIENTE]: ['aprobar', 'Aprobar'], [COMPRADOR.ACTIVO]: ['suspender', 'Suspender'], [COMPRADOR.SUSPENDIDO]: ['reactivar', 'Reactivar'] }

/* Filtros y tarjetas dinámicas (la API devuelve todos los compradores). */
const FILTROS = [
  { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (x) => x.estado, opciones: Object.values(COMPRADOR).map((e) => ({ value: e, label: e })) },
  { clave: 'plan', etiqueta: 'Plan', todos: 'Todos los planes', valor: (x) => x.plan?.nombre },
  { clave: 'ciudad', etiqueta: 'Ciudad', todos: 'Todas las ciudades', valor: (x) => x.ciudad },
  { clave: 'pais', etiqueta: 'País', todos: 'Todos los países', valor: (x) => x.pais },
]
// Mes actual (AAAA-MM) en la hora de Lima, para la tarjeta de altas del mes.
const MES_ACTUAL = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', timeZone: 'America/Lima' }).format(new Date())
const TARJETAS = [
  { clave: 'pendientes', prueba: (x) => x.estado === COMPRADOR.PENDIENTE },
  { clave: 'activos', prueba: (x) => x.estado === COMPRADOR.ACTIVO },
  { clave: 'suspendidos', prueba: (x) => x.estado === COMPRADOR.SUSPENDIDO },
  { clave: 'nuevos', prueba: (x) => x.fecha_alta?.slice(0, 7) === MES_ACTUAL },
]
const TEXTO = (x) => [x.razon_social, x.rif, x.contacto, x.ciudad]

const FRASE = { [COMPRADOR.PENDIENTE]: 'Espera tu aprobación para comprar.', [COMPRADOR.ACTIVO]: 'Ya puede comprar.', [COMPRADOR.SUSPENDIDO]: 'No puede entrar hasta que lo reactives.' }

export default function Compradores() {
  const c = useCompradores()
  const f = useFiltrosLista(c.datos?.compradores, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const tarjeta = (clave) => ({ valor: c.datos ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })
  const [confirmar, setConfirmar] = useState(null)
  const { usuario } = useAuth()
  const [verComo, setVerComo] = useState(null)
  const [planDe, setPlanDe] = useState(null)

  const columnas = [
    { clave: 'c', titulo: 'Comprador', render: (x) => <><div className="font-medium">{x.razon_social}</div></> },
    { clave: 'contacto', titulo: 'Contacto', render: (x) => <>{x.contacto}{x.contacto_cargo && ` (${x.contacto_cargo})`}{x.telefono && <div className="text-xs text-texto-suave">{x.telefono}</div>}</> },
    {
      clave: 'plan', titulo: 'Plan', render: (x) => (
        <>
          <div>{x.plan.nombre}</div>
          {x.plan_hasta && <div className="text-xs text-texto-suave">Hasta {fecha(x.plan_hasta)}</div>}
          {c.datos.puede_cambiar_plan && <button type="button" className="text-xs text-primario underline" aria-label={`Cambiar el plan de ${x.razon_social}`} onClick={() => setPlanDe(x)}>Cambiar</button>}
        </>
      ),
    },
    { clave: 'estado', titulo: 'Estado', render: (x) => <Insignia>{x.estado}</Insignia> },
    {
      clave: 'acciones', titulo: '', className: 'text-right', render: (x) => {
        const [accion, etiqueta] = ACCION[x.estado] ?? []
        return (
          <div className="flex justify-end gap-2">
            {usuario.puede_ver_como && x.estado === COMPRADOR.ACTIVO && <Boton variante="fantasma" tamano="sm" icono={Eye} onClick={() => setVerComo(x.razon_social)}>Ver como</Boton>}
            <Boton variante="fantasma" tamano="sm" icono={FileText} onClick={() => c.verDocumentos(x.id)}>Datos</Boton>
            {accion && <Boton variante={accion === 'aprobar' ? 'primario' : 'secundario'} tamano="sm" onClick={() => setConfirmar({ x, accion, etiqueta })}>{etiqueta}</Boton>}
          </div>
        )
      },
    },
  ]

  return (
    <div>
      {planDe && <ModalPlan empresa={planDe} planes={c.datos.planes} alCerrar={() => setPlanDe(null)} alGuardar={c.cambiarPlan} />}
      {verComo && <ModalVerComo buscar={verComo} alCerrar={() => setVerComo(null)} />}
      <EncabezadoPagina titulo="Compradores" descripcion="Las tiendas que compran. Las nuevas esperan tu aprobación."
        acciones={<BotonActualizar alActualizar={c.recargar} cargando={c.cargando} />} />
      {c.error ? <MensajeError mensaje={c.error} alReintentar={c.recargar} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Por aprobar" icono={Clock} detalle="Pendientes de revisión" {...tarjeta('pendientes')} />
            <TarjetaIndicador etiqueta="Activos" icono={CheckCircle2} detalle="Pueden comprar" {...tarjeta('activos')} />
            <TarjetaIndicador etiqueta="Suspendidos" icono={Ban} detalle="Sin acceso" {...tarjeta('suspendidos')} />
            <TarjetaIndicador etiqueta="Altas del mes" icono={CalendarPlus} detalle="Registrados este mes" {...tarjeta('nuevos')} />
          </div>
          <BarraFiltros f={f} placeholder="Buscar comprador, RIF o contacto" />
          <Tabla portada={(x) => ({ icono: ShoppingBag, rol: 'comprador', sub: [x.ciudad, x.pais].filter(Boolean).join(', '), frase: FRASE[x.estado], pie: `Se registró el ${fecha(x.fecha_alta)}` })} columnas={columnas} filas={f.filtrados} cargando={c.cargando}
            vacio={f.activos ? 'Ningún comprador coincide con los filtros.' : 'Aún no hay compradores registrados.'} />
        </>
      )}
      <Modal abierto={Boolean(c.documentos)} titulo={`Datos · ${c.documentos?.comprador.razon_social ?? ''}`} alCerrar={c.cerrarDocumentos} ancho="max-w-2xl">
        {c.documentos && (
          <>
            <DatosPersona persona={c.documentos.persona} contacto={c.documentos.contacto} direccion={c.documentos.direccion} rubro={c.documentos.rubro} />
            {/* D-54: ya no se piden documentos al comprador; se ven los que adjuntó antes. */}
            {c.documentos.documentos.length > 0 && <><h3 className="mt-4 text-sm font-semibold">Documentos adjuntados antes</h3><ExpedienteDocumentos documentos={c.documentos.documentos} alVerificar={c.verificar} /></>}
          </>
        )}
      </Modal>
      <ConfirmarAccion abierto={Boolean(confirmar)} titulo={`${confirmar?.etiqueta} comprador`}
        mensaje={{
          aprobar: `«${confirmar?.x.razon_social}» quedará activo y recibirá un correo para crear su contraseña.`,
          suspender: `«${confirmar?.x.razon_social}» no podrá ingresar y se cerrarán sus sesiones.`,
          reactivar: `«${confirmar?.x.razon_social}» volverá a estar activo.`,
        }[confirmar?.accion]}
        peligro={confirmar?.accion === 'suspender'} textoConfirmar={confirmar?.etiqueta}
        alCerrar={() => setConfirmar(null)} alConfirmar={async () => { await c.accion(confirmar.x.id, confirmar.accion); setConfirmar(null) }} />
    </div>
  )
}
