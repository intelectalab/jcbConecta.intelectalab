import { Repeat, ShoppingBag, UserCheck, UserX, Wallet } from 'lucide-react'
import BarraFiltros from '../../components/common/BarraFiltros'
import BotonActualizar from '../../components/common/BotonActualizar'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import MensajeError from '../../components/common/MensajeError'
import Tabla from '../../components/common/Tabla'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { useMisClientes } from '../../hooks/useLogistica'
import { fecha, monto } from '../../utils/formato'

/* Filtros y tarjetas dinámicas: la API envía todos los compradores con órdenes del fabricante. */
const DIAS_ACTIVO = 90
const activo = (c) => Date.now() - new Date(c.ultima_orden).getTime() <= DIAS_ACTIVO * 86400000
const FILTROS = [
  { clave: 'ciudad', etiqueta: 'Ciudad', todos: 'Todas las ciudades', valor: (c) => c.ciudad },
  { clave: 'frecuencia', etiqueta: 'Órdenes', todos: 'Cualquier cantidad de órdenes', valor: (c) => (c.ordenes > 1 ? 'varias' : 'una'),
    opciones: [{ value: 'una', label: 'Una orden' }, { value: 'varias', label: 'Dos órdenes o más' }] },
]
const TARJETAS = [
  { clave: 'activos', prueba: activo },
  { clave: 'sin_pedidos', prueba: (c) => !activo(c) },
  { clave: 'frecuentes', prueba: (c) => c.ordenes > 1 },
  { clave: 'valor', prueba: () => true, suma: (c) => c.valor },
]
const TEXTO = (c) => [c.razon_social, c.ciudad]

/** Mis clientes (fabricante): compradores con operaciones, valor de su mercadería y última orden. */
export default function MisClientes() {
  const lista = useMisClientes()
  const f = useFiltrosLista(lista.datos, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const tarjeta = (clave) => ({ valor: lista.datos ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })
  const columnas = [
    { clave: 'razon_social', titulo: 'Cliente', render: (c) => <b>{c.razon_social}</b> },
  ]
  return (
    <div>
      <EncabezadoPagina titulo="Mis clientes" descripcion="Las tiendas que ya te compraron y cuánto suman sus pedidos."
        acciones={<BotonActualizar alActualizar={lista.recargar} cargando={lista.cargando} />} />
      {lista.error ? <MensajeError mensaje={lista.error} alReintentar={lista.recargar} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Activos" icono={UserCheck} detalle={`Compraron en los últimos ${DIAS_ACTIVO} días`} {...tarjeta('activos')} />
            <TarjetaIndicador etiqueta="Sin pedidos recientes" icono={UserX} detalle={`Más de ${DIAS_ACTIVO} días sin comprar`} {...tarjeta('sin_pedidos')} />
            <TarjetaIndicador etiqueta="Frecuentes" icono={Repeat} detalle="Dos órdenes o más" {...tarjeta('frecuentes')} />
            <TarjetaIndicador etiqueta="Valor de tu mercadería" icono={Wallet} detalle="Según los filtros elegidos" valor={lista.datos ? monto(f.conteos.valor) : '—'} />
          </div>
          <BarraFiltros f={f} placeholder="Buscar cliente o ciudad" />
          <Tabla portada={(c) => ({ icono: ShoppingBag, rol: 'comprador', sub: c.ciudad, cifra: monto(c.valor), detalle: `en ${c.ordenes} ${Number(c.ordenes) === 1 ? 'pedido' : 'pedidos'}`, frase: c.ultima_orden && `Su último pedido fue el ${fecha(c.ultima_orden)}.` })} columnas={columnas} filas={f.filtrados} cargando={lista.cargando}
            vacio={f.activos ? 'Ningún cliente coincide con los filtros.' : 'Sin clientes aún.'} />
        </>
      )}
    </div>
  )
}
