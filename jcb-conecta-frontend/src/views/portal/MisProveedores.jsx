import { MessageSquare, RefreshCcw } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Cargando from '../../components/common/Cargando'
import ConfirmarAccion from '../../components/common/ConfirmarAccion'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import { Calificacion } from '../../components/common/Estrellas'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import useAbrirChat from '../../hooks/useAbrirChat'
import { useMisProveedores } from '../../hooks/useLogistica'
import { monto } from '../../utils/formato'

/** Mis proveedores y recompra (comprador): fabricantes con los que ya operó. */
export default function MisProveedores() {
  const { lista, recomprar } = useMisProveedores()
  const abrirChat = useAbrirChat()
  const navegar = useNavigate()
  const [orden, setOrden] = useState(null)
  const [enviando, setEnviando] = useState(false)

  const confirmar = async () => {
    setEnviando(true)
    const r = await recomprar(orden.id)
    setEnviando(false)
    setOrden(null)
    if (r.ok) navegar('/mis-cotizaciones')
  }

  return (
    <div>
      <EncabezadoPagina titulo="Mis proveedores y recompra" descripcion="Fabricantes con los que ya operaste. Repite una compra: se envía una nueva cotización con la misma cantidad y tallas."
        acciones={<BotonActualizar alActualizar={lista.recargar} cargando={lista.cargando} />} />
      {lista.error ? <MensajeError mensaje={lista.error} alReintentar={lista.recargar} /> : !lista.datos ? <Cargando /> : !lista.datos.length
        ? <EstadoVacio mensaje="Aún no tienes proveedores. Aparecen aquí cuando aceptas una cotización." /> : (
          <div className="grid gap-3 lg:grid-cols-2">
            {lista.datos.map((f) => (
              <section key={f.id} className="flex flex-col gap-2 rounded-tarjeta border border-borde bg-superficie p-4">
                <div className="flex items-center justify-between gap-2"><b>{f.razon_social}</b>{f.plan && <Insignia tono="info">{f.plan}</Insignia>}</div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-texto-suave">{f.rubro}<Calificacion datos={f.calificacion} compacta />· {f.ordenes} orden(es) · {monto(f.total)}</div>
                <ul className="flex flex-col divide-y divide-borde">
                  {f.detalle.map((o) => (
                    <li key={o.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                      <div>{o.producto}<div className="text-xs text-texto-suave">{o.codigo} · {o.cantidad.toLocaleString('es-PE')} u. · {monto(o.precio)} por unidad</div></div>
                      <Boton tamano="sm" icono={RefreshCcw} disabled={!o.puede_recomprar} title={o.puede_recomprar ? undefined : 'El producto ya no está publicado.'}
                        onClick={() => setOrden(o)}>Recomprar</Boton>
                    </li>
                  ))}
                </ul>
                <div><Boton tamano="sm" variante="secundario" icono={MessageSquare} onClick={() => abrirChat({ fabricante_id: f.id })}>Escribir</Boton></div>
              </section>
            ))}
          </div>
        )}
      <ConfirmarAccion abierto={Boolean(orden)} titulo="Recomprar" cargando={enviando} alConfirmar={confirmar} alCerrar={() => setOrden(null)} textoConfirmar="Enviar cotización"
        mensaje={orden ? `Se enviará al fabricante una nueva cotización de «${orden.producto}» por ${orden.cantidad.toLocaleString('es-PE')} u., como en ${orden.codigo}. Cuenta en el límite mensual de tu plan.` : ''} />
    </div>
  )
}
