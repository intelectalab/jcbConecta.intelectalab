import BotonActualizar from '../../components/common/BotonActualizar'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import MensajeError from '../../components/common/MensajeError'
import Tabla from '../../components/common/Tabla'
import { useMisClientes } from '../../hooks/useLogistica'
import { fecha, monto } from '../../utils/formato'

/** Mis clientes (fabricante): compradores con operaciones, valor de su mercadería y última orden. */
export default function MisClientes() {
  const lista = useMisClientes()
  const columnas = [
    { clave: 'razon_social', titulo: 'Cliente', render: (c) => <b>{c.razon_social}</b> },
    { clave: 'ciudad', titulo: 'Ciudad', render: (c) => c.ciudad ?? '—' },
    { clave: 'ordenes', titulo: 'Órdenes', className: 'text-right' },
    { clave: 'valor', titulo: 'Valor', className: 'whitespace-nowrap text-right', render: (c) => monto(c.valor) },
    { clave: 'ultima', titulo: 'Última orden', render: (c) => fecha(c.ultima_orden) },
  ]
  return (
    <div>
      <EncabezadoPagina titulo="Mis clientes" descripcion="Compradores con los que tienes operaciones. El valor es el de tu mercadería."
        acciones={<BotonActualizar alActualizar={lista.recargar} cargando={lista.cargando} />} />
      {lista.error ? <MensajeError mensaje={lista.error} alReintentar={lista.recargar} />
        : <Tabla columnas={columnas} filas={lista.datos} cargando={lista.cargando} vacio="Sin clientes aún." />}
    </div>
  )
}
