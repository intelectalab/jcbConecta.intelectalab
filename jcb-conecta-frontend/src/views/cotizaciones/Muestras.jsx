import { useState } from 'react'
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
import { MUESTRA } from '../../utils/estados'

const INDICADORES = [MUESTRA.SOLICITADA, MUESTRA.ENVIADA, MUESTRA.RECIBIDA, MUESTRA.APROBADA]

export default function Muestras() {
  const r = useMuestras()
  const { usuario } = useAuth()
  const tipo = usuario.empresa?.tipo
  const [envio, setEnvio] = useState(null)
  const [guia, setGuia] = useState('')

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
    { clave: 'producto', titulo: 'Producto' },
    tipo === 'comprador' ? { clave: 'fabricante', titulo: 'Fabricante' } : { clave: 'comprador', titulo: 'Comprador' },
    ...(tipo ? [] : [{ clave: 'fabricante', titulo: 'Fabricante' }]),
    { clave: 'cotizacion', titulo: 'Cotización' },
    { clave: 'guia', titulo: 'Guía', render: (m) => m.guia || '—' },
    { clave: 'estado', titulo: 'Estado', render: (m) => <Insignia>{m.estado}</Insignia> },
    { clave: 'acciones', titulo: '', className: 'text-right', render: acciones },
  ]

  return (
    <div>
      <EncabezadoPagina titulo="Muestras" descripcion="Seguimiento de las muestras previas a la compra." acciones={<BotonActualizar alActualizar={r.recargar} cargando={r.cargando} />} />
      {r.error && <MensajeError mensaje={r.error} alReintentar={r.recargar} />}
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {INDICADORES.map((e) => <TarjetaIndicador key={e} etiqueta={e} valor={r.datos?.resumen[e] ?? '—'} detalle="muestras" />)}
      </div>
      <Tabla columnas={columnas} filas={r.datos?.muestras} cargando={r.cargando} vacio="Sin muestras" />
      <Modal abierto={Boolean(envio)} titulo={`Enviar muestra ${envio?.codigo ?? ''}`} alCerrar={() => setEnvio(null)}
        pie={<><Boton variante="secundario" onClick={() => setEnvio(null)}>Cancelar</Boton><Boton disabled={!guia.trim()} onClick={() => accion(envio.id, 'enviar', guia)}>Marcar enviada</Boton></>}>
        <Campo etiqueta="Courier y guía de seguimiento" placeholder="Ej.: Olva · 4471288" value={guia} onChange={(e) => setGuia(e.target.value)} />
      </Modal>
    </div>
  )
}
