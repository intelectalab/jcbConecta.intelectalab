import { CalendarClock, CheckCircle2, Clock, Link2, Paperclip, XCircle } from 'lucide-react'
import { useState } from 'react'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import Cargando from '../../components/common/Cargando'
import ConfirmarAccion from '../../components/common/ConfirmarAccion'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Tabla from '../../components/common/Tabla'
import Tarjeta from '../../components/common/Tarjeta'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import BeneficiosPlan from '../../components/membresias/BeneficiosPlan'
import ModalEnlacePago from '../../components/membresias/ModalEnlacePago'
import ModalPagarPlan from '../../components/membresias/ModalPagarPlan'
import { useAuth } from '../../context/AuthContext'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { useMiMembresia } from '../../hooks/useMembresias'
import { COBRO } from '../../utils/estados'
import { fecha, fechaHora, montoCobro, precioPlan } from '../../utils/formato'

const FILTROS = [
  { clave: 'estado', etiqueta: 'Estado', todos: 'Todos los estados', valor: (c) => c.estado, opciones: Object.values(COBRO).map((e) => ({ value: e, label: e })) },
  { clave: 'plan', etiqueta: 'Plan', todos: 'Todos los planes', valor: (c) => c.plan },
]
const TARJETAS = [
  { clave: 'aprobados', prueba: (c) => c.estado === COBRO.APROBADO },
  { clave: 'pendientes', prueba: (c) => c.estado === COBRO.PENDIENTE },
  { clave: 'rechazados', prueba: (c) => c.estado === COBRO.RECHAZADO },
]
const TEXTO = (c) => [c.codigo, c.plan, c.referencia, c.cupon]

export default function MiMembresia() {
  const { usuario } = useAuth()
  const r = useMiMembresia()
  const [pagando, setPagando] = useState(null)
  const [enlace, setEnlace] = useState(null)
  const [anulando, setAnulando] = useState(null)
  const esFab = usuario.empresa?.tipo === 'fabricante'
  const f = useFiltrosLista(r.datos?.cobros, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const tarjeta = (clave) => ({ valor: r.datos ? f.conteos[clave] : '—', activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })
  const d = r.datos
  const pagado = d?.planes.find((p) => p.id === d.plan_pagado_id)

  const columnas = [
    { clave: 'codigo', titulo: 'Pago', render: (c) => <><div className="font-medium">{c.codigo}</div><div className="text-xs text-texto-suave">{fechaHora(c.fecha)}</div></> },
    { clave: 'plan', titulo: 'Plan', render: (c) => <>{c.plan} · {c.meses === 1 ? '1 mes' : `${c.meses} meses`}{c.vigente_hasta && <div className="text-xs text-texto-suave">Del {fecha(c.vigente_desde)} al {fecha(c.vigente_hasta)}</div>}</> },
    { clave: 'monto', titulo: 'Monto', render: (c) => <>{montoCobro(c)}{c.cupon && <div className="text-xs text-exito">Cupón {c.cupon}</div>}</> },
    { clave: 'estado', titulo: 'Estado', render: (c) => <><Insignia>{c.estado}</Insignia>{c.nota && c.estado === COBRO.RECHAZADO && <div className="text-xs text-texto-suave">{c.nota}</div>}</> },
    {
      clave: 'acciones', titulo: '', className: 'text-right', render: (c) => (
        <div className="flex justify-end gap-2">
          {c.comprobante && <Boton tamano="sm" variante="fantasma" icono={Paperclip} onClick={() => r.verVoucher(c)}>Voucher</Boton>}
          {c.estado === COBRO.PENDIENTE && <Boton tamano="sm" variante="secundario" onClick={() => setAnulando(c)}>Anular</Boton>}
        </div>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-5">
      <EncabezadoPagina titulo="Mi membresía"
        descripcion={esFab ? 'El plan define tu límite de productos, la duración del video y tu nivel de recomendación.' : 'Tu plan, sus beneficios y tus pagos.'} />
      {r.error && <MensajeError mensaje={r.error} alReintentar={r.recargar} />}
      {!d ? <Cargando /> : (
        <>
          {d.premio_hasta && <p className="rounded-control bg-info-fondo p-3 text-sm text-info">Tienes este plan como premio por tus recomendaciones hasta el {fecha(d.premio_hasta)}. Después volverás a tu plan {d.plan_base}.</p>}
          {d.plan_hasta && (
            <p className="flex items-center gap-2 rounded-control bg-superficie-alt p-3 text-sm"><CalendarClock className="size-4 text-texto-suave" aria-hidden />
              Tu plan {pagado?.nombre} rige hasta el <b>{fecha(d.plan_hasta)}</b>. Si no lo renuevas, vuelves al plan {d.plan_inicial} sin perder tus datos.</p>
          )}
          {d.cobro_pendiente && <p className="rounded-control bg-aviso-fondo p-3 text-sm text-aviso">Registraste el pago {d.cobro_pendiente.codigo} del plan {d.cobro_pendiente.plan} el {fecha(d.cobro_pendiente.fecha)}. JCB lo activará al verificarlo.</p>}
          <div className="grid gap-4 md:grid-cols-3">
            {d.planes.map((p) => {
              const esActual = p.id === d.plan_actual_id
              const gratis = !(Number(p.precio_sin_impuesto) > 0)
              return (
                <div key={p.id} className={`flex flex-col gap-3 rounded-tarjeta border bg-superficie p-4 ${esActual ? 'border-primario' : 'border-borde'}`}>
                  <div className="flex items-center justify-between"><b>{p.nombre}</b>{esActual && <Insignia tono="info">Plan actual</Insignia>}</div>
                  <div className="text-xl font-semibold">{precioPlan(p)}</div>
                  <BeneficiosPlan plan={p} />
                  {gratis
                    ? (!esActual && <p className="mt-auto text-xs text-texto-suave">Es el plan al que vuelves cuando vence tu plan pagado.</p>)
                    : <div className="mt-auto flex flex-col gap-1"><Boton variante={p.id === d.plan_pagado_id ? 'primario' : 'secundario'} disabled={Boolean(d.cobro_pendiente)} onClick={() => setPagando(p)}>
                      {p.id === d.plan_pagado_id ? 'Renovar' : `Pagar el plan ${p.nombre}`}</Boton>
                      <Boton variante="fantasma" tamano="sm" icono={Link2} disabled={Boolean(d.cobro_pendiente)} onClick={() => setEnlace(p)}>Que pague otra persona</Boton></div>}
                </div>
              )
            })}
          </div>
          <Tarjeta titulo="Mis pagos de membresía">
            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
              <TarjetaIndicador etiqueta="Aprobados" icono={CheckCircle2} detalle="Plan aplicado" {...tarjeta('aprobados')} />
              <TarjetaIndicador etiqueta="Por verificar" icono={Clock} detalle="JCB revisa el voucher" {...tarjeta('pendientes')} />
              <TarjetaIndicador etiqueta="Rechazados" icono={XCircle} detalle="Con el motivo" {...tarjeta('rechazados')} />
            </div>
            <BarraFiltros f={f} placeholder="Buscar pago, plan, referencia o cupón" />
            <Tabla columnas={columnas} filas={f.filtrados} cargando={r.cargando}
              vacio={f.activos ? 'Ningún pago coincide con los filtros.' : 'Todavía no registraste pagos.'} />
          </Tarjeta>
        </>
      )}
      {enlace && <ModalEnlacePago planes={d.planes} meses={d.meses} planInicial={enlace.id} alCrear={r.crearEnlace} alCerrar={() => setEnlace(null)} />}
      {pagando && <ModalPagarPlan plan={pagando} datos={d} alCalcular={r.calcular} alPagar={r.pagar} alCerrar={() => setPagando(null)} />}
      <ConfirmarAccion abierto={Boolean(anulando)} titulo="Anular el pago" peligro textoConfirmar="Anular"
        mensaje={`Se anula el pago ${anulando?.codigo}. Si usaste un cupón, queda libre para otro pago.`}
        alConfirmar={async () => { if (await r.anularPago(anulando.id)) setAnulando(null) }} alCerrar={() => setAnulando(null)} />
    </div>
  )
}
