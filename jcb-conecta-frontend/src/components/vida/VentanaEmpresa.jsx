import { Factory, Lock, ShoppingBag } from 'lucide-react'
import useEmpresa from '../../hooks/useEmpresa'
import { fecha, monto } from '../../utils/formato'
import Boton from '../common/Boton'
import Cargando from '../common/Cargando'
import { Calificacion } from '../common/Estrellas'
import Insignia from '../common/Insignia'
import MensajeError from '../common/MensajeError'
import Modal from '../common/Modal'
import { NombreCotizacion, NombreOrden } from './Enlaces'

function Lista({ titulo, filas, vacio, render }) {
  return (
    <section>
      <h3 className="mb-1 text-sm font-semibold">{titulo}</h3>
      {filas.length === 0 ? <p className="text-sm text-texto-suave">{vacio}</p> : <ul className="divide-y divide-borde">{filas.map((x) => <li key={x.id} className="flex items-center justify-between gap-3 py-2 text-sm">{render(x)}</li>)}</ul>}
    </section>
  )
}

/** Ventana de una empresa: quién es y lo que el usuario ya puede ver de su trato con ella. Nunca muestra el contacto directo. */
export default function VentanaEmpresa({ tipo, id, alCerrar, alVerCatalogo }) {
  const { datos: e, error, recargar } = useEmpresa(tipo, id)
  const Icono = tipo === 'fabricante' ? Factory : ShoppingBag
  return (
    <Modal abierto titulo={e?.razon_social ?? (tipo === 'fabricante' ? 'Fabricante' : 'Comprador')} alCerrar={alCerrar} ancho="max-w-2xl"
      pie={<>{alVerCatalogo && e && <Boton variante="secundario" onClick={alVerCatalogo}>Ver perfil y productos</Boton>}<Boton onClick={alCerrar}>Cerrar</Boton></>}>
      {error ? <MensajeError mensaje={error} alReintentar={recargar} /> : !e ? <Cargando /> : (
        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-acento/15 text-acento-fuerte"><Icono className="size-5" aria-hidden /></span>
            <div className="min-w-0 text-sm">
              <div>{tipo === 'fabricante' ? 'Fabricante' : 'Comprador'}{e.rubro && ` · ${e.rubro}`}</div>
              <div className="text-xs text-texto-suave">{[e.ciudad, e.desde && `en la plataforma desde el ${fecha(e.desde)}`].filter(Boolean).join(' · ')}</div>
              <div className="mt-1 flex flex-wrap items-center gap-2">{e.plan && <Insignia tono="info">Plan {e.plan}</Insignia>}{e.estado && <Insignia>{e.estado}</Insignia>}{e.calificacion && <Calificacion datos={e.calificacion} compacta />}</div>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-3 rounded-control bg-superficie-alt p-3 text-sm sm:grid-cols-4">
            <div><dt className="text-xs text-texto-suave">Cotizaciones</dt><dd className="cifra text-lg font-semibold">{e.indicadores.cotizaciones}</dd></div>
            <div><dt className="text-xs text-texto-suave">Órdenes</dt><dd className="cifra text-lg font-semibold">{e.indicadores.ordenes}</dd></div>
            <div><dt className="text-xs text-texto-suave">En curso</dt><dd className="cifra text-lg font-semibold">{e.indicadores.en_curso}</dd></div>
            <div><dt className="text-xs text-texto-suave">Monto en órdenes</dt><dd className="cifra text-lg font-semibold">{monto(e.indicadores.monto)}</dd></div>
          </dl>
          <Lista titulo="Últimas órdenes" vacio="Aún no hay órdenes." filas={e.ordenes} render={(o) => (
            <><span className="min-w-0"><NombreOrden id={o.id} className="font-semibold">{o.codigo}</NombreOrden> · {o.producto}<span className="block text-xs text-texto-suave">{o.cantidad.toLocaleString('es-PE')} u. · {o.etapa}</span></span><b className="shrink-0">{monto(o.total)}</b></>
          )} />
          <Lista titulo="Últimas cotizaciones" vacio="Aún no hay cotizaciones." filas={e.cotizaciones} render={(q) => (
            <><span className="min-w-0"><NombreCotizacion id={q.id} className="font-semibold">{q.codigo}</NombreCotizacion> · {q.producto}<span className="block text-xs text-texto-suave">{q.cantidad.toLocaleString('es-PE')} u.</span></span><Insignia>{q.estado}</Insignia></>
          )} />
          <p className="flex items-center gap-1 text-xs text-texto-suave"><Lock className="size-3" aria-hidden />El contacto directo está protegido por JCB.</p>
        </div>
      )}
    </Modal>
  )
}
