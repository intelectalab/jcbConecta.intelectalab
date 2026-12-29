import { ArrowRight } from 'lucide-react'
import { fecha, monto } from '../../utils/formato'
import Boton from '../common/Boton'
import { Esqueleto } from '../common/Cargando'
import EstadoVacio from '../common/EstadoVacio'
import Paginacion from '../common/Paginacion'
import { OrdenarPor } from '../common/Tabla'
import { NombreEmpresa } from '../vida/Enlaces'
import TarjetaVisual, { GRILLA } from '../vida/TarjetaVisual'
import { InsigniaRiesgo } from './Avance'

const ORDEN = [['codigo', 'Orden'], ['producto', 'Producto'], ['cantidad', 'Cantidad'], ['total', 'Monto'], ['avance', 'Avance'], ['entrega', 'Entrega prometida'], ['riesgo', 'Riesgo']]
  .map(([clave, titulo]) => ({ clave, titulo, ordenable: true }))

/** Órdenes en tarjetas, para los tres roles (D-60). parte: null (JCB) | 'comprador' | 'fabricante' (no repite la propia empresa). */
export default function ListaOrdenes({ o, parte, alAbrir }) {
  const filas = o.lista.datos?.ordenes
  if (!filas) return <Esqueleto tarjetas />
  if (!filas.length) return <EstadoVacio mensaje={o.f.activos ? 'Ninguna orden coincide con los filtros.' : 'Aún no hay órdenes.'} />
  return (
    <>
      <OrdenarPor columnas={ORDEN} orden={o.lista.orden} alOrdenar={o.lista.ordenar} />
      <div className={`${GRILLA} ${o.lista.cargando ? 'opacity-70' : ''}`}>{filas.map((x, i) => <TarjetaOrden key={x.id} x={x} parte={parte} indice={i} alAbrir={() => alAbrir(x.id)} />)}</div>
      <Paginacion paginacion={o.lista.paginacion} alCambiar={o.lista.irAPagina} />
    </>
  )
}

/** Qué pasa ahora con la orden, sin nombres internos. */
const FRASE = ['Falta confirmar el anticipo para empezar.', 'El dinero está confirmado. Ya se puede producir.', 'El fabricante está produciendo.', 'Se está revisando la calidad.', 'Va camino al almacén de JCB.', 'Está en el almacén de JCB, lista para el envío.', 'El comprador ya la recibió.']

function TarjetaOrden({ x, parte, indice, alAbrir }) {
  return (
    <TarjetaVisual indice={indice} portada={{ imagen: x.imagen, nombre: x.producto }} alAbrir={alAbrir} abrir="Abrir orden" insignias={<InsigniaRiesgo riesgo={x.riesgo} />}
      titulo={x.producto} sub={`${x.cantidad.toLocaleString('es-PE')} unidades`} cifra={monto(x.total)} detalle={parte === 'fabricante' ? 'Valor de tu mercadería' : 'Total de la orden'} frase={x.cancelada ? 'Esta orden se canceló.' : FRASE[x.hito]}
      acciones={<Boton className="w-full" variante="secundario" onClick={alAbrir}>Ver la orden<ArrowRight className="size-4" aria-hidden /></Boton>}>
      {!x.cancelada && <div>
        <div className="flex gap-1" role="img" aria-label={`Paso ${x.hito} de 6: ${x.etapa}`}>{[1, 2, 3, 4, 5, 6].map((n) => <span key={n} className={`h-2 flex-1 rounded-full ${n <= x.hito ? 'bg-acento' : 'bg-borde'}`} />)}</div>
        <div className="mt-1 text-xs text-texto-suave">Paso {x.hito} de 6 · {x.etapa}</div>
      </div>}
      <div className="flex flex-col gap-0.5 border-t border-borde pt-2 text-xs text-texto-suave">
        {parte !== 'comprador' && <span>Compra: <NombreEmpresa tipo="comprador" id={x.comprador_id}>{x.comprador}</NombreEmpresa></span>}
        {parte !== 'fabricante' && <span>Fabrica: <NombreEmpresa tipo="fabricante" id={x.fabricante_id}>{x.fabricante}</NombreEmpresa></span>}
        <span>{x.codigo}{!x.cancelada && x.hito < 6 && ` · entrega el ${fecha(x.entrega_prometida)}`}</span>
      </div>
    </TarjetaVisual>
  )
}
