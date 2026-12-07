import { fecha, monto } from '../../utils/formato'
import Insignia from '../common/Insignia'
import Tabla from '../common/Tabla'
import { BarraAvance, InsigniaRiesgo } from './Avance'

/** Tabla de órdenes. parte: null (JCB) | 'comprador' | 'fabricante' (oculta la columna de la propia empresa). */
export default function TablaOrdenes({ o, parte, alAbrir }) {
  const columnas = [
    { clave: 'codigo', titulo: 'Orden', ordenable: true, render: (x) => <><b className="whitespace-nowrap text-primario">{x.codigo}</b><div className="text-xs text-texto-suave">{fecha(x.fecha)}</div></> },
    ...(parte !== 'comprador' ? [{ clave: 'comprador', titulo: 'Comprador', ordenable: true }] : []),
    ...(parte !== 'fabricante' ? [{ clave: 'fabricante', titulo: 'Fabricante', ordenable: true }] : []),
    { clave: 'producto', titulo: 'Producto', ordenable: true },
    { clave: 'cantidad', titulo: 'Cant.', ordenable: true, className: 'text-right', render: (x) => x.cantidad.toLocaleString('es-PE') },
    { clave: 'total', titulo: parte === 'fabricante' ? 'Valor' : 'Total', ordenable: true, className: 'whitespace-nowrap text-right', render: (x) => monto(x.total) },
    { clave: 'modalidad', titulo: 'Mod.', ordenable: true, render: (x) => <Insignia tono={x.modalidad === 'A' ? 'info' : 'aviso'}>{x.modalidad}</Insignia> },
    { clave: 'avance', titulo: 'Avance', ordenable: true, render: (x) => <BarraAvance hito={x.hito} etapa={x.etapa} ancho="w-36" /> },
    { clave: 'entrega', titulo: 'Entrega prom.', ordenable: true, render: (x) => fecha(x.entrega_prometida) },
    { clave: 'riesgo', titulo: 'Riesgo', ordenable: true, render: (x) => <InsigniaRiesgo riesgo={x.riesgo} /> },
  ]
  return (
    <Tabla columnas={columnas} filas={o.filas} cargando={o.lista.cargando} vacio={o.texto || o.vista !== 'todas' ? 'Ninguna orden coincide con el filtro.' : 'Aún no hay órdenes.'}
      paginacion={o.paginacion} alCambiarPagina={o.irAPagina} orden={o.orden} alOrdenar={o.ordenar} alFila={(x) => alAbrir(x.id)} />
  )
}
