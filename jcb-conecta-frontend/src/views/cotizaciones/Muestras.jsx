import { CheckCircle2, Clock, PackageCheck, Truck } from 'lucide-react'
import { useMemo, useState } from 'react'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Campo from '../../components/common/Campo'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Modal from '../../components/common/Modal'
import Tabla from '../../components/common/Tabla'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import { useAuth } from '../../context/AuthContext'
import { useMuestras } from '../../hooks/useCotizaciones'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { MUESTRA } from '../../utils/estados'
import { NombreEmpresa, NombreProducto } from '../../components/vida/Enlaces'

/* Tarjetas dinámicas por estado (la API envía todas las muestras visibles para el usuario; se filtran en el navegador). */
const TARJETAS = [MUESTRA.SOLICITADA, MUESTRA.ENVIADA, MUESTRA.RECIBIDA, MUESTRA.APROBADA].map((e) => ({ clave: e, prueba: (m) => m.estado === e }))
const DETALLE = {
  [MUESTRA.SOLICITADA]: { icono: Clock, detalle: 'Falta el envío del fabricante' },
  [MUESTRA.ENVIADA]: { icono: Truck, detalle: 'En camino al comprador' },
  [MUESTRA.RECIBIDA]: { icono: PackageCheck, detalle: 'Falta la aprobación del comprador' },
  [MUESTRA.APROBADA]: { icono: CheckCircle2, detalle: 'Listas para la compra' },
}
const ESTADO = { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (m) => m.estado }
const COMPRADOR = { clave: 'comprador', etiqueta: 'Comprador', todos: 'Todos los compradores', valor: (m) => m.comprador }
const FABRICANTE = { clave: 'fabricante', etiqueta: 'Fabricante', todos: 'Todos los fabricantes', valor: (m) => m.fabricante }
const TEXTO = (m) => [m.codigo, m.producto, m.cotizacion, m.comprador, m.fabricante, m.guia]

const COL_FABRICANTE = { clave: 'fabricante', titulo: 'Fabricante', render: (m) => <NombreEmpresa tipo="fabricante" id={m.fabricante_id}>{m.fabricante}</NombreEmpresa> }

export default function Muestras() {
  const r = useMuestras()
  const { usuario } = useAuth()
  const tipo = usuario.empresa?.tipo
  const [envio, setEnvio] = useState(null)
  const [guia, setGuia] = useState('')
  // Cada parte filtra por la contraparte; JCB, por ambas.
  const filtros = useMemo(() => (tipo === 'comprador' ? [ESTADO, FABRICANTE] : tipo === 'fabricante' ? [ESTADO, COMPRADOR] : [ESTADO, COMPRADOR, FABRICANTE]), [tipo])
  const f = useFiltrosLista(r.datos?.muestras, { filtros, tarjetas: TARJETAS, texto: TEXTO })

  const accion = async (id, a, g) => {
    if (await r.accion(id, a, g)) setEnvio(null)
  }

  const acciones = (m) => {
    if (tipo === 'fabricante' && m.estado === MUESTRA.SOLICITADA) return <Boton tamano="sm" onClick={() => { setGuia(''); setEnvio(m) }}>Marcar enviada</Boton>
    if (tipo === 'comprador' && m.estado === MUESTRA.ENVIADA) return <Boton tamano="sm" onClick={() => accion(m.id, 'recibir')}>Recibí la muestra</Boton>
    if (tipo === 'comprador' && m.estado === MUESTRA.RECIBIDA) {
      return <div className="flex justify-end gap-2"><Boton tamano="sm" onClick={() => accion(m.id, 'aprobar')}>Aprobar</Boton><Boton variante="secundario" tamano="sm" onClick={() => accion(m.id, 'rechazar')}>Rechazar</Boton></div>
    }
    return null
  }

  const columnas = [
    { clave: 'codigo', titulo: 'Muestra', render: (m) => <b>{m.codigo}</b> },
    { clave: 'producto', titulo: 'Producto', render: (m) => <NombreProducto id={m.producto_id}>{m.producto}</NombreProducto> },
    tipo === 'comprador' ? COL_FABRICANTE : { clave: 'comprador', titulo: 'Comprador', render: (m) => <NombreEmpresa tipo="comprador" id={m.comprador_id}>{m.comprador}</NombreEmpresa> },
    ...(tipo ? [] : [COL_FABRICANTE]),
    { clave: 'cotizacion', titulo: 'Cotización' },
    { clave: 'guia', titulo: 'Guía', render: (m) => m.guia || '—' },
    { clave: 'estado', titulo: 'Estado', render: (m) => <Insignia>{m.estado}</Insignia> },
    { clave: 'acciones', titulo: '', className: 'text-right', render: acciones },
  ]

  return (
    <div>
      <EncabezadoPagina titulo="Muestras" descripcion="Seguimiento de las muestras previas a la compra." acciones={<BotonActualizar alActualizar={r.recargar} cargando={r.cargando} />} />
      {r.error && <MensajeError mensaje={r.error} alReintentar={r.recargar} />}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {TARJETAS.map(({ clave }) => (
          <TarjetaIndicador key={clave} etiqueta={`${clave}s`} icono={DETALLE[clave].icono} detalle={DETALLE[clave].detalle}
            valor={r.datos ? f.conteos[clave] : '—'} activa={f.tarjeta === clave} alSeleccionar={() => f.elegirTarjeta(clave)} />
        ))}
      </div>
      <BarraFiltros f={f} placeholder="Buscar muestra, producto, cotización o guía" />
      <Tabla columnas={columnas} filas={f.filtrados} cargando={r.cargando} vacio={f.activos ? 'Ninguna muestra coincide con los filtros.' : 'Sin muestras'} />
      <Modal abierto={Boolean(envio)} titulo={`Enviar muestra ${envio?.codigo ?? ''}`} alCerrar={() => setEnvio(null)}
        pie={<><Boton variante="secundario" onClick={() => setEnvio(null)}>Cancelar</Boton><Boton disabled={!guia.trim()} onClick={() => accion(envio.id, 'enviar', guia)}>Marcar enviada</Boton></>}>
        <Campo etiqueta="Courier y guía de seguimiento" placeholder="Ej.: Olva · 4471288" value={guia} onChange={(e) => setGuia(e.target.value)} />
      </Modal>
    </div>
  )
}
