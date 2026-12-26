import { fecha, monto } from '../../utils/formato'
import Insignia from '../common/Insignia'
import Tabla from '../common/Tabla'
import { NombreEmpresa, NombreProducto } from '../vida/Enlaces'
import { BarraAvance, InsigniaRiesgo } from './Avance'

/** Tabla de órdenes. parte: null (JCB) | 'comprador' | 'fabricante' (oculta la columna de la propia empresa). */
export default function TablaOrdenes({ o, parte, alAbrir }) {
  const columnas = [
    { clave: 'codigo', titulo: 'Orden', ordenable: true, render: (x) => <><b className="whitespace-nowrap text-primario">{x.codigo}</b><div className="text-xs text-texto-suave">{fecha(x.fecha)}</div></> },
    ...(parte !== 'comprador' ? [{ clave: 'comprador', titulo: 'Comprador', ordenable: true, render: (x) => <NombreEmpresa tipo="comprador" id={x.comprador_id}>{x.comprador}</NombreEmpresa> }] : []),
    ...(parte !== 'fabricante' ? [{ clave: 'fabricante', titulo: 'Fabricante', ordenable: true, render: (x) => <NombreEmpresa tipo="fabricante" id={x.fabricante_id}>{x.fabricante}</NombreEmpresa> }] : []),
    { clave: 'producto', titulo: 'Producto', ordenable: true, render: (x) => <NombreProducto id={x.producto_id}>{x.producto}</NombreProducto> },
    { clave: 'cantidad', titulo: 'Cant.', ordenable: true, className: 'text-right', render: (x) => x.cantidad.toLocaleString('es-PE') },
    { clave: 'total', titulo: parte === 'fabricante' ? 'Valor' : 'Total', ordenable: true, className: 'whitespace-nowrap text-right', render: (x) => monto(x.total) },
    { clave: 'modalidad', titulo: 'Mod.', ordenable: true, render: (x) => <Insignia tono={x.modalidad === 'A' ? 'info' : 'aviso'}>{x.modalidad}</Insignia> },
    { clave: 'avance', titulo: 'Avance', ordenable: true, render: (x) => <BarraAvance hito={x.hito} etapa={x.etapa} ancho="w-36" /> },
    { clave: 'entrega', titulo: 'Entrega prom.', ordenable: true, render: (x) => fecha(x.entrega_prometida) },
    { clave: 'riesgo', titulo: 'Riesgo', ordenable: true, render: (x) => <InsigniaRiesgo riesgo={x.riesgo} /> },
  ]
  return (
    <Tabla columnas={columnas} filas={o.lista.datos?.ordenes} cargando={o.lista.cargando} vacio={o.f.activos ? 'Ninguna orden coincide con los filtros.' : 'Aún no hay órdenes.'}
      paginacion={o.lista.paginacion} alCambiarPagina={o.lista.irAPagina} orden={o.lista.orden} alOrdenar={o.lista.ordenar} alFila={(x) => alAbrir(x.id)} />
  )
}
