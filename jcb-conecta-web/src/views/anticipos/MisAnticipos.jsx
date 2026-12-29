import { ArrowRight, Banknote, CheckCircle2, Clock, FileClock, Paperclip, Plus, Wallet } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from '@/navegacion'
import ModalRegistrarAnticipo from '../../components/anticipos/ModalRegistrarAnticipo'
import { PasosPago } from '../../components/anticipos/Pago'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import EstadoVacio from '../../components/common/EstadoVacio'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import CifraViva from '../../components/vida/CifraViva'
import { NombreOrden, NombreProducto } from '../../components/vida/Enlaces'
import ImagenProducto from '../../components/vida/ImagenProducto'
import Nota from '../../components/vida/Nota'
import useAbrir from '../../hooks/useAbrir'
import useAnticipos from '../../hooks/useAnticipos'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { ANTICIPO, ETAPA_ENTREGADA } from '../../utils/estados'
import { fecha, mes, monto } from '../../utils/formato'
import TarjetaVisual, { GRILLA_ANCHA } from '../../components/vida/TarjetaVisual'

/* Filtros y tarjetas dinámicas: la API envía todos los anticipos del comprador. Las tarjetas suman montos. */
const mesPago = (a) => a.fecha_pago?.slice(0, 7)
const TARJETAS = [
  { clave: 'por_verificar', prueba: (a) => a.estado === ANTICIPO.PENDIENTE || a.estado === ANTICIPO.EN_VERIFICACION, suma: (a) => a.monto },
  { clave: 'confirmados', prueba: (a) => a.estado === ANTICIPO.CONFIRMADO, suma: (a) => a.monto },
  { clave: 'aplicados', prueba: (a) => a.estado === ANTICIPO.COMPROMETIDO || a.estado === ANTICIPO.APLICADO, suma: (a) => a.monto },
]
const TEXTO = (a) => [a.codigo, a.referencia, a.orden, a.orden_sugerida, a.producto]

/** Mis anticipos (comprador): qué toca pagar, y en qué paso va cada pago registrado. */
export default function MisAnticipos() {
  const a = useAnticipos()
  const navegar = useNavigate()
  const [registrando, setRegistrando] = useState(null) // { orden?: id }
  const [senalado, setSenalado] = useState(null)
  const d = a.lista.datos
  const filas = d?.anticipos
  const pendientes = d?.ordenes_pendientes ?? []
  const saldos = d?.saldos_por_pagar ?? []
  const toca = saldos.filter((o) => o.toca)
  const luego = saldos.filter((o) => !o.toca)
  const filtros = useMemo(() => [
    { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (x) => x.estado, opciones: (d?.estados ?? []).map((e) => ({ value: e, label: e })) },
    { clave: 'orden', etiqueta: 'Orden', todos: 'Todas las órdenes', valor: (x) => x.orden ?? x.orden_sugerida },
    { clave: 'mes', etiqueta: 'Mes de pago', todos: 'Todos los meses', valor: mesPago,
      opciones: [...new Set((filas ?? []).map(mesPago).filter(Boolean))].sort().reverse().map((m) => ({ value: m, label: mes(m) })) },
  ], [d, filas])
  const f = useFiltrosLista(filas, { filtros, tarjetas: TARJETAS, texto: TEXTO })
  const tarjeta = (clave) => ({ valor: d ? monto(f.conteos[clave]) : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })
  // Un aviso lleva a su pago: se señala y se pone a la vista.
  useAbrir(setSenalado)
  const lista = senalado ? [...f.filtrados].sort((x, y) => (y.id === senalado) - (x.id === senalado)) : f.filtrados

  return (
    <div>
      <EncabezadoPagina titulo="Mis anticipos" descripcion="Pagas por tu medio habitual y subes el comprobante. JCB verifica el dinero y habilita tu orden."
        acciones={<><BotonActualizar alActualizar={a.lista.recargar} cargando={a.lista.cargando} /><Boton icono={Plus} onClick={() => setRegistrando({})}>Registrar anticipo</Boton></>} />
      {a.lista.error ? <MensajeError mensaje={a.lista.error} alReintentar={a.lista.recargar} /> : !d ? <Cargando /> : (
        <>
          {(pendientes.length > 0 || toca.length > 0) && (
            <section className="mb-5 grid gap-3 lg:grid-cols-2" aria-label="Lo que te toca pagar">
              {toca.map((o, i) => (
                <PorPagar key={`s${o.id}`} o={o} i={i} tipo="Saldo" monto={o.monto} motivo={o.por_confirmar ? 'JCB está confirmando este pago.' : o.etapa === ETAPA_ENTREGADA ? 'Ya recibiste esta mercadería y su saldo sigue pendiente.' : 'Tu mercadería ya salió de Gamarra. JCB la entrega con el saldo pagado.'}
                  accion={<Boton variante="acento" icono={ArrowRight} onClick={() => navegar(`/mis-ordenes/${o.id}`)}>Ver la orden</Boton>} />
              ))}
              {pendientes.map((o, i) => (
                <PorPagar key={`a${o.id}`} o={o} i={toca.length + i} tipo="Anticipo" monto={o.sugerido} motivo="Tu producción espera este pago."
                  accion={<Boton variante="acento" icono={Banknote} onClick={() => setRegistrando({ orden: o.id })}>Ya pagué, registrar</Boton>} />
              ))}
            </section>
          )}
          {toca.some((o) => !o.por_confirmar) && <p className="mb-4 text-sm text-texto-suave">El pago del saldo lo registra JCB cuando recibe tu transferencia.</p>}
          {luego.length > 0 && (
            <p className="mb-4 text-sm text-texto-suave">Más adelante, cuando salgan de Gamarra: {luego.map((o, i) => <span key={o.id}>{i > 0 && ', '}<b className="text-texto">{monto(o.monto)}</b> de <NombreOrden id={o.id}>{o.codigo}</NombreOrden></span>)}.</p>
          )}
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaIndicador etiqueta="Órdenes por pagar" icono={FileClock} valor={pendientes.length} detalle={pendientes.length ? 'Esperan tu anticipo' : 'Ninguna orden espera anticipo'} />
            <TarjetaIndicador etiqueta="En verificación" icono={Clock} detalle="JCB revisa tu pago" {...tarjeta('por_verificar')} />
            <TarjetaIndicador etiqueta="Confirmados" icono={Wallet} detalle="Recibidos, por aplicar a la orden" {...tarjeta('confirmados')} />
            <TarjetaIndicador etiqueta="Aplicados a tus órdenes" icono={CheckCircle2} detalle="Comprometidos o aplicados" {...tarjeta('aplicados')} />
          </div>
          <h2 className="mb-2 text-base font-semibold">Tus pagos</h2>
          <BarraFiltros f={f} placeholder="Buscar anticipo, referencia u orden" />
          {!lista.length ? <EstadoVacio mensaje={f.activos ? 'Ningún anticipo coincide con los filtros.' : 'Aún no registraste anticipos.'} /> : (
            <ul className={GRILLA_ANCHA}>
              {lista.map((x, i) => <li key={x.id} className="entra min-w-0" style={{ '--i': i }}><TarjetaPago x={x} senalado={x.id === senalado} alComprobante={a.verComprobante} alCorregir={() => setRegistrando({ orden: pendientes.some((o) => o.id === x.orden_sugerida_id) ? x.orden_sugerida_id : undefined })} /></li>)}
            </ul>
          )}
        </>
      )}
      <ModalRegistrarAnticipo abierto={Boolean(registrando)} ordenes={pendientes} ordenFija={registrando?.orden} alEnviar={a.registrar} alCerrar={() => setRegistrando(null)} />
    </div>
  )
}

function PorPagar({ o, i, tipo, monto: valor, motivo, accion }) {
  return (
    <article style={{ '--i': i }} className="entra flex flex-col overflow-hidden rounded-tarjeta bg-primario text-primario-texto">
      <div className="flex flex-1 items-center gap-4 p-4 sm:p-5">
        <ImagenProducto src={o.imagen} nombre={o.producto} className="size-20 shrink-0 rounded-control" />
        <div className="min-w-0">
          <div className="text-sm text-lateral-texto">{tipo} de {o.codigo} · {o.producto}</div>
          <div className="cifra text-2xl font-semibold sm:text-3xl"><CifraViva valor={monto(valor)} /></div>
          <div className="text-xs text-lateral-texto">Total de la orden {monto(o.total)}</div>
        </div>
      </div>
      <div className="hilo text-acento-primario" aria-hidden />
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5"><span className="min-w-0 flex-1 basis-40 text-sm">{motivo}</span>{accion}</div>
    </article>
  )
}

const FRASE = {
  [ANTICIPO.PENDIENTE]: 'JCB va a comprobar que el dinero llegó.', [ANTICIPO.EN_VERIFICACION]: 'El dinero llegó. Falta que JCB habilite tu orden.', [ANTICIPO.CONFIRMADO]: 'El dinero llegó. JCB lo unirá a tu orden.',
  [ANTICIPO.COMPROMETIDO]: 'Tu orden está habilitada: ya se puede producir.', [ANTICIPO.APLICADO]: 'Este pago ya se usó en tu orden.', Reembolsado: 'JCB te devolvió este dinero.',
}
function TarjetaPago({ x, senalado, alComprobante, alCorregir }) {
  const orden = x.orden ?? x.orden_sugerida
  return (
    <TarjetaVisual portada={x.producto ? { imagen: x.imagen, nombre: x.producto } : { icono: Banknote, rol: 'comprador' }} destacada={senalado} insignias={<Insignia>{x.estado}</Insignia>}
      titulo={<span className="cifra text-xl">{monto(x.monto)}</span>} sub={x.producto ? <>Anticipo de <NombreProducto id={x.producto_id}>{x.producto}</NombreProducto></> : 'Anticipo sin orden'} frase={FRASE[x.estado]}
      acciones={x.comprobante && <Boton tamano="sm" variante="fantasma" icono={Paperclip} onClick={() => alComprobante(x)}>Ver comprobante</Boton>}>
      {x.estado === ANTICIPO.OBSERVADO
        ? <Nota tono="peligro"><b>JCB pide corregir:</b> {x.motivo_observacion} <button type="button" onClick={alCorregir} className="nombre-vivo font-semibold">Registrarlo de nuevo</button></Nota>
        : <PasosPago estado={x.estado} />}
      <div className="flex flex-col gap-0.5 border-t border-borde pt-2 text-xs text-texto-suave">
        {orden && <span>Orden <NombreOrden id={x.orden_id ?? x.orden_sugerida_id}>{orden}</NombreOrden></span>}
        <span>Operación {x.referencia} · {fecha(x.fecha_pago)}</span>
      </div>
    </TarjetaVisual>
  )
}
