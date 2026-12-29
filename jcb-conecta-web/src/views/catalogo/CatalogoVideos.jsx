import { CheckCircle2, Clock, PauseCircle, XCircle } from 'lucide-react'
import { useState } from 'react'
import FichaProducto from '../../components/catalogo/FichaProducto'
import GrillaProductos from '../../components/catalogo/GrillaProductos'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import { Esqueleto } from '../../components/common/Cargando'
import Paginacion from '../../components/common/Paginacion'
import Campo from '../../components/common/Campo'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Modal from '../../components/common/Modal'
import Tarjeta from '../../components/common/Tarjeta'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import useAbrir from '../../hooks/useAbrir'
import { useModeracion } from '../../hooks/useCatalogoAdmin'
import { PRODUCTO } from '../../utils/estados'

/* Filtros y tarjetas dinámicas de «Todos los productos»: los aplica y los cuenta la API. */
const LISTA = {
  filtros: [
    { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', opciones: Object.values(PRODUCTO).map((e) => ({ value: e, label: e })) },
    { clave: 'fabricante', etiqueta: 'Fabricante', todos: 'Todos los fabricantes' },
    { clave: 'categoria', etiqueta: 'Categoría', todos: 'Todas las categorías' },
  ],
  tarjetas: ['en_revision', 'publicados', 'rechazados', 'pausados'],
}

const MOTIVOS = ['Las fotos no se ven con claridad', 'Falta la composición de la tela', 'El video no muestra la prenda', 'Revisa las tallas y el stock']

export default function CatalogoVideos() {
  const r = useModeracion(LISTA)
  const [ficha, setFicha] = useState(null)
  const [rechazo, setRechazo] = useState(null)
  const [motivo, setMotivo] = useState('')
  useAbrir(setFicha)
  const { f } = r
  const vacio = f.activos ? 'Ningún producto coincide con los filtros.' : 'Aún no hay productos.'
  const tarjeta = (clave) => ({ valor: r.datos ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })

  const moderar = async (id, decision, mot) => {
    if (await r.moderar(id, decision, mot)) { setFicha(null); setRechazo(null) }
  }

  const accionesModeracion = (f) => f?.estado === PRODUCTO.EN_REVISION && (
    <><Boton variante="secundario" onClick={() => { setMotivo(''); setRechazo(f.id) }}>Pedir cambios</Boton><Boton onClick={() => moderar(f.id, 'publicar')}>Publicar</Boton></>
  )

  return (
    <div className="flex flex-col gap-5">
      <EncabezadoPagina titulo="Catálogo y videos" descripcion="Revisa las prendas que suben los fabricantes antes de mostrarlas a los compradores."
        acciones={<BotonActualizar alActualizar={r.recargar} cargando={r.cargando} />} />
      {r.error && <MensajeError mensaje={r.error} alReintentar={r.recargar} />}
      <Tarjeta titulo="Pendientes de moderación" acciones={<Insignia tono="aviso">{r.datos?.pendientes.length ?? 0}</Insignia>}>
        {!r.datos?.pendientes.length ? <EstadoVacio mensaje="Todo el catálogo está moderado" /> : (
          <GrillaProductos productos={r.datos.pendientes} alAbrir={setFicha} conEstado acciones={(p) => (
            <><Boton tamano="sm" onClick={() => moderar(p.id, 'publicar')}>Publicar</Boton><Boton variante="secundario" tamano="sm" onClick={() => { setMotivo(''); setRechazo(p.id) }}>Pedir cambios</Boton></>
          )} />
        )}
      </Tarjeta>
      <Tarjeta titulo="Todos los productos">
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <TarjetaIndicador etiqueta="En revisión" icono={Clock} detalle="Por moderar" {...tarjeta('en_revision')} />
          <TarjetaIndicador etiqueta="Publicados" icono={CheckCircle2} detalle="Visibles para compradores" {...tarjeta('publicados')} />
          <TarjetaIndicador etiqueta="Rechazados" icono={XCircle} detalle="El fabricante debe corregir" {...tarjeta('rechazados')} />
          <TarjetaIndicador etiqueta="Pausados" icono={PauseCircle} detalle="Ocultos del catálogo" {...tarjeta('pausados')} />
        </div>
        <BarraFiltros f={f} placeholder="Buscar producto, categoría o fabricante" />
        {!r.datos ? <Esqueleto tarjetas /> : (
            <><GrillaProductos productos={r.datos.productos} vacio={vacio} conEstado alAbrir={setFicha} /><Paginacion paginacion={r.paginacion} alCambiar={r.irAPagina} /></>
          )}
      </Tarjeta>
      <FichaProducto id={ficha} admin alCerrar={() => setFicha(null)} pie={accionesModeracion} />
      <Modal abierto={Boolean(rechazo)} titulo="Pedir cambios al fabricante" alCerrar={() => setRechazo(null)}
        pie={<><Boton variante="secundario" onClick={() => setRechazo(null)}>Cancelar</Boton><Boton variante="peligro" onClick={() => moderar(rechazo, 'rechazar', motivo || null)}>Devolver al fabricante</Boton></>}>
        <div className="mb-3 flex flex-wrap gap-1.5">{MOTIVOS.map((x) => <button key={x} type="button" onClick={() => setMotivo(x)} className="rounded-full border border-borde px-3 py-1 text-sm transition hover:border-acento hover:bg-acento/8">{x}</button>)}</div>
        <Campo etiqueta="Motivo (lo verá el fabricante)" como="textarea" rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
      </Modal>
    </div>
  )
}
