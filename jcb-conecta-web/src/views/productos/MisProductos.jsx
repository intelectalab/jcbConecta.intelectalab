import { CheckCircle2, Clock, PauseCircle, Pencil, Plus, Trash2, XCircle } from 'lucide-react'
import { useState } from 'react'
import FichaProducto from '../../components/catalogo/FichaProducto'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import ConfirmarAccion from '../../components/common/ConfirmarAccion'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Tabla from '../../components/common/Tabla'
import { Esqueleto } from '../../components/common/Cargando'
import GrillaProductos from '../../components/catalogo/GrillaProductos'
import { VistaLista } from '../../components/cotizaciones/TablaCotizaciones'
import ImagenProducto from '../../components/vida/ImagenProducto'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import ModalProducto from '../../components/productos/ModalProducto'
import useAbrir from '../../hooks/useAbrir'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import useMisProductos from '../../hooks/useMisProductos'
import { duracion, monto } from '../../utils/formato'
import { PRODUCTO } from '../../utils/estados'

/* La API devuelve todos los productos del fabricante: se filtran en el navegador. */
const FILTROS = [
  { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (p) => p.estado, opciones: Object.values(PRODUCTO).map((e) => ({ value: e, label: e })) },
  { clave: 'categoria', etiqueta: 'Categoría', todos: 'Todas las categorías', valor: (p) => p.categoria },
]
const TARJETAS = [
  { clave: 'publicados', prueba: (p) => p.estado === PRODUCTO.PUBLICADO },
  { clave: 'en_revision', prueba: (p) => p.estado === PRODUCTO.EN_REVISION },
  { clave: 'rechazados', prueba: (p) => p.estado === PRODUCTO.RECHAZADO },
  { clave: 'pausados', prueba: (p) => p.estado === PRODUCTO.PAUSADO },
]
const TEXTO = (p) => [p.nombre, p.categoria]

export default function MisProductos() {
  const m = useMisProductos()
  const f = useFiltrosLista(m.datos?.productos, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const tarjeta = (clave) => ({ valor: m.datos ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })
  const [form, setForm] = useState(null)
  const [ficha, setFicha] = useState(null)
  const [borrar, setBorrar] = useState(null)
  useAbrir((id) => setFicha({ id }))
  const [modo, setModo] = useState('tarjetas')
  const uso = m.datos?.uso
  const vacio = f.activos ? 'Ningún producto coincide con los filtros.' : 'Aún no subes productos. Sube el primero para que JCB lo revise.'

  const acciones = (p) => (
    <>
      <Boton variante="fantasma" tamano="sm" icono={Pencil} onClick={() => setFicha({ id: p.id, editar: true })}>Editar</Boton>
      {p.estado !== PRODUCTO.RECHAZADO && <Boton variante="secundario" tamano="sm" onClick={() => m.pausa(p.id)}>{p.estado === PRODUCTO.PAUSADO ? 'Reactivar' : 'Pausar'}</Boton>}
      <Boton variante="fantasma" tamano="sm" icono={Trash2} className="ml-auto px-2" title="Eliminar" onClick={() => setBorrar(p)} aria-label={`Eliminar ${p.nombre}`} />
    </>
  )
  const columnas = [
    {
      clave: 'p', titulo: 'Producto', render: (p) => (
        <button type="button" className="flex items-center gap-3 text-left" onClick={() => setFicha({ id: p.id })}>
          <ImagenProducto src={p.imagen} nombre={p.nombre} categoria={p.categoria} alt="" className="size-10 shrink-0 rounded-control" />
          <span><span className="nombre-vivo block font-medium">{p.nombre}</span><span className="text-xs text-texto-suave">{p.categoria}</span></span>
        </button>
      ),
    },
    { clave: 'precio', titulo: 'Precio', render: (p) => monto(p.precio) },
    { clave: 'pedido_minimo', titulo: 'MOQ' },
    { clave: 'video', titulo: 'Video', render: (p) => duracion(p.video_segundos) },
    { clave: 'estado', titulo: 'Estado', render: (p) => <><Insignia>{p.estado}</Insignia>{p.motivo_rechazo && <div className="mt-1 max-w-48 text-xs text-peligro">{p.motivo_rechazo}</div>}</> },
    {
      clave: 'acciones', titulo: '', className: 'text-right', render: (p) => <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>{acciones(p)}</div>,
    },
  ]

  const lleno = uso && uso.limite_productos != null && uso.productos >= uso.limite_productos

  return (
    <div>
      <EncabezadoPagina titulo="Mis productos" descripcion="Los productos nuevos pasan por revisión de JCB antes de publicarse."
        acciones={<><BotonActualizar alActualizar={m.recargar} cargando={m.cargando} /><Boton icono={Plus} disabled={!uso || lleno} onClick={() => setForm({ id: null })}>Subir producto</Boton></>} />
      {uso && (
        <p className="mb-3 text-sm text-texto-suave">
          Plan {uso.plan}: {uso.productos}{uso.limite_productos != null ? ` / ${uso.limite_productos}` : ''} productos · video hasta {duracion(uso.video_max_segundos)}
          {lleno && ' · Llegaste al límite de tu plan.'}
        </p>
      )}
      {m.error ? <MensajeError mensaje={m.error} alReintentar={m.recargar} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Publicados" icono={CheckCircle2} detalle="Los compradores ya los ven" {...tarjeta('publicados')} />
            <TarjetaIndicador etiqueta="En revisión" icono={Clock} detalle="JCB los revisa antes de publicarlos" {...tarjeta('en_revision')} />
            <TarjetaIndicador etiqueta="Rechazados" icono={XCircle} detalle="Corrígelos y envíalos de nuevo" {...tarjeta('rechazados')} />
            <TarjetaIndicador etiqueta="Pausados" icono={PauseCircle} detalle="Ocultos del catálogo" {...tarjeta('pausados')} />
          </div>
          <BarraFiltros f={f} placeholder="Buscar producto o categoría" />
          <VistaLista modo={modo} alCambiar={setModo} />
          {modo === 'tabla' ? <Tabla columnas={columnas} filas={f.filtrados} cargando={m.cargando} vacio={vacio} alFila={(p) => setFicha({ id: p.id })} />
            : !m.datos ? <Esqueleto tarjetas /> : <GrillaProductos productos={f.filtrados} vacio={vacio} conEstado alAbrir={(id) => setFicha({ id })} acciones={acciones} />}
        </>
      )}
      {m.datos && form && <ModalProducto key={form.id ?? 'nuevo'} abierto id={form.id} categorias={m.datos.categorias} uso={uso} alCerrar={() => setForm(null)} alCargar={m.obtener} alGuardar={m.guardar} />}
      <FichaProducto id={ficha?.id} editarAlAbrir={ficha?.editar} alCerrar={() => setFicha(null)} alGuardado={m.recargar}
        pie={(p) => p && <Boton variante="secundario" icono={Pencil} onClick={() => { setFicha(null); setForm({ id: p.id }) }}>Editar fotos, video y detalles</Boton>} />
      <ConfirmarAccion abierto={Boolean(borrar)} titulo="Eliminar producto" peligro textoConfirmar="Eliminar"
        mensaje={`¿Eliminar «${borrar?.nombre}»? Dejará de verse en el catálogo. JCB puede restaurarlo desde la papelera.`}
        alCerrar={() => setBorrar(null)} alConfirmar={async () => { await m.eliminar(borrar.id); setBorrar(null) }} />
    </div>
  )
}
