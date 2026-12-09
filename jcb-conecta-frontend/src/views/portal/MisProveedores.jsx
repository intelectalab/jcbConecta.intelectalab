import { Factory, MessageSquare, RefreshCcw, Star, Wallet } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Cargando from '../../components/common/Cargando'
import ConfirmarAccion from '../../components/common/ConfirmarAccion'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import { Calificacion } from '../../components/common/Estrellas'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import useAbrirChat from '../../hooks/useAbrirChat'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { useMisProveedores } from '../../hooks/useLogistica'
import { monto } from '../../utils/formato'

/* Filtros y tarjetas dinámicas: la API envía todos los fabricantes con los que el comprador operó. */
const BIEN_CALIFICADO = 4
const FILTROS = [
  { clave: 'rubro', etiqueta: 'Rubro', todos: 'Todos los rubros', valor: (f) => f.rubro },
  { clave: 'plan', etiqueta: 'Plan', todos: 'Todos los planes', valor: (f) => f.plan },
]
/* «todos» y «total» solo cuentan (tarjetas sin filtro); «recomprar» y «calificados» filtran la lista. */
const TARJETAS = [
  { clave: 'todos', prueba: () => true },
  { clave: 'recomprar', prueba: (f) => f.detalle.some((o) => o.puede_recomprar) },
  { clave: 'calificados', prueba: (f) => (f.calificacion?.promedio ?? 0) >= BIEN_CALIFICADO },
  { clave: 'total', prueba: () => true, suma: (f) => f.total },
]
const TEXTO = (f) => [f.razon_social, f.rubro, ...f.detalle.flatMap((o) => [o.producto, o.codigo])]

/** Mis proveedores y recompra (comprador): fabricantes con los que ya operó. */
export default function MisProveedores() {
  const { lista, recomprar } = useMisProveedores()
  const abrirChat = useAbrirChat()
  const navegar = useNavigate()
  const [orden, setOrden] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const f = useFiltrosLista(lista.datos, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const tarjeta = (clave) => ({ valor: lista.datos ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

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
          <>
            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <TarjetaIndicador etiqueta="Proveedores" icono={Factory} detalle="Fabricantes con los que ya compraste" valor={f.conteos.todos} />
              <TarjetaIndicador etiqueta="Para recomprar" icono={RefreshCcw} detalle="Con productos aún publicados" {...tarjeta('recomprar')} />
              <TarjetaIndicador etiqueta="Bien calificados" icono={Star} detalle={`${BIEN_CALIFICADO} estrellas o más`} {...tarjeta('calificados')} />
              <TarjetaIndicador etiqueta="Total comprado" icono={Wallet} detalle="Suma de tus órdenes" valor={monto(f.conteos.total)} />
            </div>
            <BarraFiltros f={f} placeholder="Buscar fabricante, producto u orden" />
            {!f.filtrados.length ? <EstadoVacio mensaje="Ningún proveedor coincide con los filtros." /> : (
              <div className="grid gap-3 lg:grid-cols-2">
                {f.filtrados.map((p) => (
                  <section key={p.id} className="flex flex-col gap-2 rounded-tarjeta border border-borde bg-superficie p-4">
                    <div className="flex items-center justify-between gap-2"><b>{p.razon_social}</b>{p.plan && <Insignia tono="info">{p.plan}</Insignia>}</div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-texto-suave">{p.rubro}<Calificacion datos={p.calificacion} compacta />· {p.ordenes} orden(es) · {monto(p.total)}</div>
                    <ul className="flex flex-col divide-y divide-borde">
                      {p.detalle.map((o) => (
                        <li key={o.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                          <div>{o.producto}<div className="text-xs text-texto-suave">{o.codigo} · {o.cantidad.toLocaleString('es-PE')} u. · {monto(o.precio)} por unidad</div></div>
                          <Boton tamano="sm" icono={RefreshCcw} disabled={!o.puede_recomprar} title={o.puede_recomprar ? undefined : 'El producto ya no está publicado.'}
                            onClick={() => setOrden(o)}>Recomprar</Boton>
                        </li>
                      ))}
                    </ul>
                    <div><Boton tamano="sm" variante="secundario" icono={MessageSquare} onClick={() => abrirChat({ fabricante_id: p.id })}>Escribir</Boton></div>
                  </section>
                ))}
              </div>
            )}
          </>
        )}
      <ConfirmarAccion abierto={Boolean(orden)} titulo="Recomprar" cargando={enviando} alConfirmar={confirmar} alCerrar={() => setOrden(null)} textoConfirmar="Enviar cotización"
        mensaje={orden ? `Se enviará al fabricante una nueva cotización de «${orden.producto}» por ${orden.cantidad.toLocaleString('es-PE')} u., como en ${orden.codigo}. Cuenta en el límite mensual de tu plan.` : ''} />
    </div>
  )
}
