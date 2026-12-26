import { Paperclip } from 'lucide-react'
import { fecha, monto } from '../../utils/formato'
import Boton from '../common/Boton'
import Insignia from '../common/Insignia'
import Tabla from '../common/Tabla'
import { NombreEmpresa, NombreOrden } from '../vida/Enlaces'

const SECUNDARIAS = ['reembolsar', 'observar', 'cerrar_aplicado', 'cerrar_reembolsado']

/** Tabla de anticipos. jcb: muestra comprador y acciones por estado. */
export default function TablaAnticipos({ filas, cargando, jcb, alAccion, alComprobante, vacio, paginacion, alCambiarPagina }) {
  const columnas = [
    { clave: 'codigo', titulo: 'Anticipo', render: (a) => <><b>{a.codigo}</b><div className="text-xs text-texto-suave">Registrado {fecha(a.fecha)}</div></> },
    ...(jcb ? [{ clave: 'comprador', titulo: 'Comprador', render: (a) => <NombreEmpresa tipo="comprador" id={a.comprador_id}>{a.comprador}</NombreEmpresa> }] : []),
    { clave: 'monto', titulo: 'Monto', className: 'whitespace-nowrap text-right', render: (a) => monto(a.monto) },
    { clave: 'referencia', titulo: 'Operación', render: (a) => <>{a.referencia}<div className="text-xs text-texto-suave">Pago del {fecha(a.fecha_pago)}</div></> },
    { clave: 'orden', titulo: 'Orden', render: (a) => (a.orden ? <NombreOrden id={a.orden_id} className="font-bold">{a.orden}</NombreOrden> : a.orden_sugerida ? <span className="text-texto-suave"><NombreOrden id={a.orden_sugerida_id}>{a.orden_sugerida}</NombreOrden> (indicada)</span> : '—') },
    { clave: 'comprobante', titulo: 'Comprobante', render: (a) => (a.comprobante ? <Boton tamano="sm" variante="fantasma" icono={Paperclip} onClick={() => alComprobante(a)}>Ver</Boton> : <span className="text-xs text-texto-suave">Sin archivo</span>) },
    { clave: 'estado', titulo: 'Estado', render: (a) => (
      <>
        <Insignia>{a.estado}</Insignia>
        {a.motivo_observacion && <div className="mt-1 max-w-60 text-xs text-texto-suave">Corregir: {a.motivo_observacion}</div>}
        {a.verificado_por && <div className="mt-1 text-xs text-texto-suave">Verificó {a.verificado_por}{a.confirmado_por && ` · Confirmó ${a.confirmado_por}`}</div>}
      </>
    ) },
    ...(jcb ? [{
      clave: 'acciones', titulo: '', className: 'text-right', render: (a) => (
        <div className="flex justify-end gap-1">
          {Object.entries(a.acciones).map(([clave, etiqueta]) => (
            <Boton key={clave} tamano="sm" variante={SECUNDARIAS.includes(clave) ? 'secundario' : 'primario'} onClick={() => alAccion(a, clave, etiqueta)}>{etiqueta}</Boton>
          ))}
        </div>
      ),
    }] : []),
  ]
  return <Tabla columnas={columnas} filas={filas} cargando={cargando} vacio={vacio} paginacion={paginacion} alCambiarPagina={alCambiarPagina} />
}
