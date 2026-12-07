import { ImageOff, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import FichaProducto from '../../components/catalogo/FichaProducto'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import ConfirmarAccion from '../../components/common/ConfirmarAccion'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Tabla from '../../components/common/Tabla'
import ModalProducto from '../../components/productos/ModalProducto'
import useMisProductos from '../../hooks/useMisProductos'
import { duracion, monto } from '../../utils/formato'
import { PRODUCTO } from '../../utils/estados'

export default function MisProductos() {
  const m = useMisProductos()
  const [form, setForm] = useState(null)
  const [ficha, setFicha] = useState(null)
  const [borrar, setBorrar] = useState(null)
  const uso = m.datos?.uso

  const columnas = [
    {
      clave: 'p', titulo: 'Producto', render: (p) => (
        <button type="button" className="flex items-center gap-3 text-left" onClick={() => setFicha(p.id)}>
          {p.imagen ? <img src={p.imagen} alt="" className="size-10 rounded-control object-cover" /> : <span className="flex size-10 items-center justify-center rounded-control bg-superficie-alt"><ImageOff className="size-4 text-texto-suave" aria-hidden /></span>}
          <span><span className="block font-medium">{p.nombre}</span><span className="text-xs text-texto-suave">{p.categoria}</span></span>
        </button>
      ),
    },
    { clave: 'precio', titulo: 'Precio', render: (p) => monto(p.precio) },
    { clave: 'pedido_minimo', titulo: 'MOQ' },
    { clave: 'video', titulo: 'Video', render: (p) => duracion(p.video_segundos) },
    { clave: 'estado', titulo: 'Estado', render: (p) => <><Insignia>{p.estado}</Insignia>{p.motivo_rechazo && <div className="mt-1 max-w-48 text-xs text-peligro">{p.motivo_rechazo}</div>}</> },
    {
      clave: 'acciones', titulo: '', className: 'text-right', render: (p) => (
        <div className="flex justify-end gap-1">
          <Boton variante="fantasma" tamano="sm" icono={Pencil} onClick={() => setForm({ id: p.id })}>Editar</Boton>
          {p.estado !== PRODUCTO.RECHAZADO && <Boton variante="secundario" tamano="sm" onClick={() => m.pausa(p.id)}>{p.estado === PRODUCTO.PAUSADO ? 'Reactivar' : 'Pausar'}</Boton>}
          <Boton variante="fantasma" tamano="sm" icono={Trash2} onClick={() => setBorrar(p)} aria-label={`Eliminar ${p.nombre}`}>Eliminar</Boton>
        </div>
      ),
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
        <Tabla columnas={columnas} filas={m.datos?.productos} cargando={m.cargando} vacio="Aún no subes productos. Sube el primero para que JCB lo revise." />
      )}
      {m.datos && form && <ModalProducto key={form.id ?? 'nuevo'} abierto id={form.id} categorias={m.datos.categorias} uso={uso} alCerrar={() => setForm(null)} alCargar={m.obtener} alGuardar={m.guardar} />}
      <FichaProducto id={ficha} alCerrar={() => setFicha(null)} />
      <ConfirmarAccion abierto={Boolean(borrar)} titulo="Eliminar producto" peligro textoConfirmar="Eliminar"
        mensaje={`¿Eliminar «${borrar?.nombre}»? Dejará de verse en el catálogo. JCB puede restaurarlo desde la papelera.`}
        alCerrar={() => setBorrar(null)} alConfirmar={async () => { await m.eliminar(borrar.id); setBorrar(null) }} />
    </div>
  )
}
