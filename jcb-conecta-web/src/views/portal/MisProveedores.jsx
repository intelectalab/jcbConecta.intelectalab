import { Factory, MessageSquare, RefreshCcw, Star, Wallet } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from '@/navegacion'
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
import { NombreEmpresa, NombreProducto } from '../../components/vida/Enlaces'
import TarjetaVisual, { GRILLA_ANCHA } from '../../components/vida/TarjetaVisual'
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
      <EncabezadoPagina titulo="Mis proveedores y recompra" descripcion="Los talleres a los que ya compraste. Repite un pedido con un toque."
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
              <div className={GRILLA_ANCHA}>
                {f.filtrados.map((p, i) => (
                  <TarjetaVisual key={p.id} indice={i} portada={{ icono: Factory, rol: 'fabricante' }} insignias={p.plan && <Insignia tono="info">{p.plan}</Insignia>} titulo={<NombreEmpresa tipo="fabricante" id={p.id}>{p.razon_social}</NombreEmpresa>}
                    sub={<span className="flex flex-wrap items-center gap-2">{p.rubro}<Calificacion datos={p.calificacion} compacta /></span>} cifra={monto(p.total)} detalle={`le compraste en ${p.ordenes} ${p.ordenes === 1 ? 'pedido' : 'pedidos'}`}
                    acciones={<Boton className="w-full" variante="secundario" icono={MessageSquare} onClick={() => abrirChat({ fabricante_id: p.id })}>Escribirle</Boton>}>
                    <ul className="flex flex-col divide-y divide-borde border-t border-borde">
                      {p.detalle.map((o) => (
                        <li key={o.id} className="flex items-center justify-between gap-2 py-2">
                          <div className="min-w-0"><NombreProducto id={o.producto_id}>{o.producto}</NombreProducto><div className="text-xs text-texto-suave">{o.cantidad.toLocaleString('es-PE')} unidades · {monto(o.precio)} cada una</div></div>
                          {o.puede_recomprar ? <Boton tamano="sm" className="shrink-0" icono={RefreshCcw} onClick={() => setOrden(o)}>Recomprar</Boton> : <span className="shrink-0 text-xs text-texto-suave">Ya no se vende</span>}
                        </li>
                      ))}
                    </ul>
                  </TarjetaVisual>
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
