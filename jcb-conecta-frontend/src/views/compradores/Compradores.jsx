import { FileText } from 'lucide-react'
import { useState } from 'react'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import ConfirmarAccion from '../../components/common/ConfirmarAccion'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Modal from '../../components/common/Modal'
import Tabla from '../../components/common/Tabla'
import ExpedienteDocumentos from '../../components/empresas/ExpedienteDocumentos'
import useCompradores from '../../hooks/useCompradores'
import { fecha } from '../../utils/formato'

const ACCION = { Pendiente: ['aprobar', 'Aprobar'], Activo: ['suspender', 'Suspender'], Suspendido: ['reactivar', 'Reactivar'] }

export default function Compradores() {
  const c = useCompradores()
  const [confirmar, setConfirmar] = useState(null)

  const columnas = [
    { clave: 'c', titulo: 'Comprador', render: (x) => <><div className="font-medium">{x.razon_social}</div><div className="text-xs text-texto-suave">Alta {fecha(x.fecha_alta)}</div></> },
    { clave: 'ciudad', titulo: 'Ciudad', render: (x) => `${x.ciudad}, ${x.pais}` },
    { clave: 'contacto', titulo: 'Contacto' },
    {
      clave: 'plan', titulo: 'Plan', render: (x) => (
        <select className="rounded-control border border-borde bg-superficie px-2 py-1 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" aria-label={`Plan de ${x.razon_social}`}
          value={x.plan.id} onChange={(e) => c.cambiarPlan(x.id, Number(e.target.value))}>
          {c.datos.planes.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </select>
      ),
    },
    { clave: 'estado', titulo: 'Estado', render: (x) => <Insignia>{x.estado}</Insignia> },
    {
      clave: 'acciones', titulo: '', className: 'text-right', render: (x) => {
        const [accion, etiqueta] = ACCION[x.estado] ?? []
        return (
          <div className="flex justify-end gap-2">
            <Boton variante="fantasma" tamano="sm" icono={FileText} onClick={() => c.verDocumentos(x.id)}>Documentos</Boton>
            {accion && <Boton variante={accion === 'aprobar' ? 'primario' : 'secundario'} tamano="sm" onClick={() => setConfirmar({ x, accion, etiqueta })}>{etiqueta}</Boton>}
          </div>
        )
      },
    },
  ]

  return (
    <div>
      <EncabezadoPagina titulo="Compradores" descripcion="Compradores venezolanos registrados. Los nuevos ingresan en estado pendiente hasta ser aprobados."
        acciones={<BotonActualizar alActualizar={c.recargar} cargando={c.cargando} />} />
      {c.error ? <MensajeError mensaje={c.error} alReintentar={c.recargar} /> : (
        <Tabla columnas={columnas} filas={c.datos?.compradores} cargando={c.cargando} vacio="Aún no hay compradores registrados." />
      )}
      <Modal abierto={Boolean(c.documentos)} titulo={`Documentos · ${c.documentos?.comprador.razon_social ?? ''}`} alCerrar={c.cerrarDocumentos} ancho="max-w-2xl">
        {c.documentos && <ExpedienteDocumentos documentos={c.documentos.documentos} alVerificar={c.verificar} />}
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
