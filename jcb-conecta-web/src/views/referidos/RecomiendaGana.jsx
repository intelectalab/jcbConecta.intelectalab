import { CheckCircle2, Copy, Crown, Gift, Hourglass, Plus, Share2, Star, Users, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import BarraFiltros from '../../components/common/BarraFiltros'
import Boton from '../../components/common/Boton'
import Campo from '../../components/common/Campo'
import Cargando from '../../components/common/Cargando'
import ConfirmarAccion from '../../components/common/ConfirmarAccion'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Modal from '../../components/common/Modal'
import Pestanas from '../../components/common/Pestanas'
import Tabla from '../../components/common/Tabla'
import Tarjeta from '../../components/common/Tarjeta'
import TarjetaIndicador from '../../components/common/TarjetaIndicador'
import AvanceReferido from '../../components/referidos/Avance'
import useFiltrosLista from '../../hooks/useFiltrosLista'
import { useRecomienda } from '../../hooks/useReferidos'
import { REFERIDO } from '../../utils/estados'
import { fecha } from '../../utils/formato'

/* Filtros y tarjetas dinámicas de «Mis referidos» (la API envía todos los referidos de la empresa). */
const FILTROS = [
  { clave: 'estado', etiqueta: 'Avance', todos: 'Todos los avances', valor: (r) => r.estado },
  { clave: 'tipo', etiqueta: 'Tipo', todos: 'Compradores y fabricantes', valor: (r) => r.tipo },
]
const TARJETAS = [
  { clave: 'en_proceso', prueba: (r) => r.estado !== REFERIDO.CALIFICADO && r.estado !== REFERIDO.RECHAZADO },
  { clave: 'calificados', prueba: (r) => r.estado === REFERIDO.CALIFICADO },
  { clave: 'rechazados', prueba: (r) => r.estado === REFERIDO.RECHAZADO },
]
const TEXTO = (r) => [r.nombre, r.contacto, r.tipo]

/** Recomienda y gana (comprador y fabricante): código, referidos, premios y reglas. */
export default function RecomiendaGana() {
  const { lista, recomendar, canjear: canjearPremio } = useRecomienda()
  const [pestana, setPestana] = useState('mis')
  const [recomendando, setRecomendando] = useState(false)
  const [canje, setCanje] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const d = lista.datos
  const f = useFiltrosLista(d?.referidos, { filtros: FILTROS, tarjetas: TARJETAS, texto: TEXTO })
  const tarjeta = (clave) => ({ valor: f.conteos[clave], activa: f.tarjeta === clave, alSeleccionar: () => f.elegirTarjeta(clave) })
  if (lista.error) return <MensajeError mensaje={lista.error} alReintentar={lista.recargar} />
  if (!d) return <Cargando />

  const proximo = d.premios.filter((p) => p.puntos > d.puntos).sort((a, b) => a.puntos - b.puntos)[0]
  const textoCompartir = `Te invito a ${process.env.NEXT_PUBLIC_APP_NAME ?? 'JCB CONECTA'}, la plataforma que conecta compradores con fabricantes verificados de Gamarra. Regístrate con mi código ${d.codigo}: ${d.enlace}`
  const copiar = () => navigator.clipboard?.writeText(d.enlace).then(() => toast.success('Enlace copiado.')).catch(() => toast.error('No se pudo copiar.'))
  const canjear = async () => {
    setEnviando(true)
    await canjearPremio(canje.id)
    setEnviando(false)
    setCanje(null)
  }

  return (
    <div>
      <EncabezadoPagina titulo="Recomienda y gana" descripcion="Recomienda a otras empresas y gana puntos para subir de plan o acceder a beneficios."
        acciones={<Boton icono={Plus} onClick={() => setRecomendando(true)}>Recomendar empresa</Boton>} />
      {d.premio_hasta && (
        <p className="mb-4 rounded-control border border-aviso bg-aviso-fondo px-3 py-2 text-sm text-aviso">
          Tienes el plan <b>{d.plan}</b> como premio por tus recomendaciones hasta el <b>{fecha(d.premio_hasta)}</b>. Después volverás a tu plan <b>{d.plan_base}</b>.
        </p>
      )}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-tarjeta bg-primario p-4 text-primario-texto">
        <div>
          <div className="text-xs opacity-80">Tu código de recomendación</div>
          <div className="text-2xl font-bold tracking-widest">{d.codigo}</div>
          <div className="break-all text-xs opacity-80">{d.enlace}</div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Boton tamano="sm" variante="secundario" icono={Copy} onClick={copiar}>Copiar enlace</Boton>
          <a className="inline-flex h-8 items-center gap-2 rounded-control bg-superficie px-3 text-sm font-medium text-texto" target="_blank" rel="noopener noreferrer"
            href={`https://wa.me/?text=${encodeURIComponent(textoCompartir)}`}><Share2 className="size-4" aria-hidden />Compartir por WhatsApp</a>
        </div>
      </div>
      <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <TarjetaIndicador etiqueta="Puntos disponibles" icono={Gift} valor={d.puntos} detalle="Para canjear" />
        <TarjetaIndicador etiqueta="Referidos calificados" icono={Users} valor={d.nivel.calificados} detalle={`${d.referidos.length} recomendados en total`} />
        <TarjetaIndicador etiqueta="Tu nivel" icono={Star} valor={d.nivel.nivel} detalle={d.nivel.siguiente ? `Siguiente nivel con ${d.nivel.siguiente} calificados` : 'Nivel máximo'} />
        <TarjetaIndicador etiqueta="Próximo premio" icono={Crown} valor={proximo ? `${proximo.puntos - d.puntos} pts` : 'Todo disponible'} detalle={proximo ? proximo.nombre : 'Ya alcanzas todos los premios'} />
      </div>
      {proximo && (
        <div className="mb-4 rounded-tarjeta border border-borde bg-superficie p-4 text-sm">
          <div className="flex justify-between"><span>Progreso hacia «{proximo.nombre}»</span><b>{d.puntos} / {proximo.puntos} pts</b></div>
          <div className="mt-2 h-1.5 rounded-full bg-superficie-alt"><div className="h-full rounded-full bg-aviso" style={{ width: `${Math.min(100, (d.puntos / proximo.puntos) * 100)}%` }} /></div>
        </div>
      )}
      <Pestanas opciones={[{ clave: 'mis', etiqueta: 'Mis referidos' }, { clave: 'premios', etiqueta: 'Premios' }, { clave: 'reglas', etiqueta: 'Cómo funciona' }]} activa={pestana} alCambiar={setPestana} />
      {pestana === 'mis' && (
        <>
          {d.referidos.length > 0 && (
            <>
              <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
                <TarjetaIndicador etiqueta="En proceso" icono={Hourglass} detalle="Aún no suman puntos" {...tarjeta('en_proceso')} />
                <TarjetaIndicador etiqueta="Calificados" icono={CheckCircle2} detalle="Ya te dieron puntos" {...tarjeta('calificados')} />
                <TarjetaIndicador etiqueta="Rechazados" icono={XCircle} detalle="No suman puntos" {...tarjeta('rechazados')} />
              </div>
              <BarraFiltros f={f} placeholder="Buscar empresa o contacto" />
            </>
          )}
          <Tabla filas={f.filtrados} vacio={f.activos ? 'Ningún referido coincide con los filtros.' : 'Aún no recomiendas a nadie. Pulsa «Recomendar empresa» o comparte tu enlace.'} columnas={[
            { clave: 'nombre', titulo: 'Empresa recomendada', render: (r) => <b>{r.nombre}</b> }, { clave: 'tipo', titulo: 'Tipo' },
            { clave: 'estado', titulo: 'Avance', render: (r) => <AvanceReferido estado={r.estado} /> },
            { clave: 'fecha', titulo: 'Fecha', render: (r) => fecha(r.fecha) },
            { clave: 'puntos', titulo: 'Puntos', className: 'text-right', render: (r) => (r.puntos ? <b>+{r.puntos}</b> : '—') },
          ]} />
          <p className="mt-2 text-xs text-texto-suave">Un referido suma puntos cuando JCB lo califica: queda aprobado y cumple su primera condición de actividad.</p>
        </>
      )}
      {pestana === 'premios' && (
        <>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {d.premios.map((p) => {
              const alcanza = d.puntos >= p.puntos
              return (
                <section key={p.id} className={`flex flex-col gap-2 rounded-tarjeta border bg-superficie p-4 ${alcanza ? 'border-aviso' : 'border-borde'}`}>
                  <div className="flex items-start justify-between gap-2"><b>{p.nombre}</b><Insignia tono="aviso">{p.puntos} pts</Insignia></div>
                  <p className="text-xs text-texto-suave">{p.tipo === 'upgrade' ? `Subes al siguiente plan durante ${p.meses} ${p.meses > 1 ? 'meses' : 'mes'} y luego vuelves a tu plan.` : `Beneficio activo durante ${p.dias} días.`}</p>
                  <div className="h-1.5 rounded-full bg-superficie-alt"><div className="h-full rounded-full bg-aviso" style={{ width: `${Math.min(100, (d.puntos / p.puntos) * 100)}%` }} /></div>
                  <Boton disabled={!alcanza} variante={alcanza ? 'primario' : 'secundario'} onClick={() => setCanje(p)}>{alcanza ? 'Canjear premio' : `Te faltan ${p.puntos - d.puntos} pts`}</Boton>
                </section>
              )
            })}
          </div>
          {d.canjes.length > 0 && (
            <Tarjeta titulo="Premios canjeados" className="mt-4">
              <ul className="flex flex-col divide-y divide-borde">
                {d.canjes.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span><b>{c.premio}</b><span className="block text-xs text-texto-suave">{fecha(c.fecha)}{c.vigente_hasta ? ` · hasta ${fecha(c.vigente_hasta)}` : ''}</span></span>
                    <span className="flex items-center gap-2 text-xs text-texto-suave">−{c.puntos} pts <Insignia>{c.estado}</Insignia></span>
                  </li>
                ))}
              </ul>
            </Tarjeta>
          )}
        </>
      )}
      {pestana === 'reglas' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Tarjeta titulo="Cómo se gana">
            <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm">
              <li>Comparte tu código o recomienda directamente a una empresa.</li>
              <li>La empresa se registra y JCB la evalúa y aprueba.</li>
              <li>Cuando cumple su primera condición queda <b>Calificada</b> y recibes puntos: <b>{d.puntos_comprador}</b> por un comprador y <b>{d.puntos_fabricante}</b> por un fabricante.</li>
              <li>Canjea tus puntos por un plan superior temporal u otros beneficios.</li>
            </ol>
          </Tarjeta>
          <Tarjeta titulo="Reglas">
            <ul className="flex list-disc flex-col gap-2 pl-5 text-sm">
              <li>Solo cuentan empresas nuevas, con RUC o RIF distinto al tuyo.</li>
              <li>Condición del comprador: pago de membresía o primer anticipo confirmado.</li>
              <li>Condición del fabricante: aprobado por JCB y con un producto publicado.</li>
              <li>Los puntos vencen a los {d.vencimiento_meses} meses.</li>
              <li>JCB puede rechazar referidos duplicados o artificiales.</li>
            </ul>
          </Tarjeta>
        </div>
      )}
      <ModalRecomendar abierto={recomendando} alCerrar={() => setRecomendando(false)} alEnviar={recomendar} />
      <ConfirmarAccion abierto={Boolean(canje)} titulo="Canjear premio" cargando={enviando} alConfirmar={canjear} alCerrar={() => setCanje(null)} textoConfirmar="Canjear"
        mensaje={canje ? `Se descontarán ${canje.puntos} puntos por «${canje.nombre}».` : ''} />
    </div>
  )
}

function ModalRecomendar({ abierto, alCerrar, alEnviar }) {
  const [v, setV] = useState({})
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)
  useEffect(() => { if (abierto) { setV({ nombre: '', tipo: 'Comprador', contacto: '' }); setErrores({}) } }, [abierto])
  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const r = await alEnviar(v)
    setEnviando(false)
    setErrores(r.errores)
    if (r.ok) alCerrar()
  }
  return (
    <Modal abierto={abierto} titulo="Recomendar una empresa" alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form="form-referido" cargando={enviando}>Enviar recomendación</Boton></>}>
      <form id="form-referido" onSubmit={enviar} className="flex flex-col gap-3">
        <p className="text-sm text-texto-suave">Ingresa los datos de la empresa que quieres invitar. JCB la contactará y la evaluará.</p>
        <Campo etiqueta="Nombre de la empresa" required maxLength={160} value={v.nombre ?? ''} onChange={(e) => setV((x) => ({ ...x, nombre: e.target.value }))} error={errores.nombre} />
        <Campo etiqueta="¿Qué tipo de cuenta tendrá?" error={errores.tipo}>
          <select className="w-full rounded-control border border-borde bg-superficie px-3 py-2 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" value={v.tipo ?? 'Comprador'} onChange={(e) => setV((x) => ({ ...x, tipo: e.target.value }))}>
            <option>Comprador</option><option>Fabricante</option>
          </select>
        </Campo>
        <Campo etiqueta="Correo o teléfono de contacto" maxLength={160} value={v.contacto ?? ''} onChange={(e) => setV((x) => ({ ...x, contacto: e.target.value }))} error={errores.contacto}
          ayuda="Solo lo ve JCB para invitar a la empresa." />
      </form>
    </Modal>
  )
}
