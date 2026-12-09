import { Image } from 'lucide-react'
import { useEffect, useState } from 'react'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import Campo from '../../components/common/Campo'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import Modal from '../../components/common/Modal'
import Tabla from '../../components/common/Tabla'
import { useEnvios } from '../../hooks/useLogistica'
import { fecha } from '../../utils/formato'
import { AYUDA_ARCHIVO } from '../../utils/limitesArchivo'

const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' })
const CAMPOS = ['bultos', 'peso_kg', 'dimensiones', 'observaciones', 'consignatario', 'destino', 'ruta', 'via', 'transportista', 'guia', 'fecha_salida', 'fecha_entrega']

/** Embalaje y envío (JCB): ficha por orden. La fecha de entrega marca «Entregado al comprador» (P-20). */
export default function EmbalajeEnvio() {
  const { lista, guardar, verFoto } = useEnvios()
  const [orden, setOrden] = useState(null)

  const columnas = [
    { clave: 'codigo', titulo: 'Orden', render: (o) => <><b className="whitespace-nowrap">{o.codigo}</b><div className="text-xs text-texto-suave">{o.comprador}</div></> },
    { clave: 'etapa', titulo: 'Etapa', render: (o) => <span className="text-xs">{o.etapa}</span> },
    { clave: 'destino', titulo: 'Destino', render: (o) => o.envio?.destino || '—' },
    { clave: 'via', titulo: 'Vía', render: (o) => o.envio?.via || '—' },
    { clave: 'transportista', titulo: 'Transportista · guía', render: (o) => (o.envio?.transportista ? `${o.envio.transportista} · ${o.envio.guia ?? ''}` : '—') },
    { clave: 'bultos', titulo: 'Bultos / kg', className: 'text-right whitespace-nowrap', render: (o) => (o.envio?.bultos ? `${o.envio.bultos} / ${Number(o.envio.peso_kg).toLocaleString('es-PE')}` : '—') },
    { clave: 'salida', titulo: 'Salida', render: (o) => fecha(o.envio?.fecha_salida) },
    { clave: 'estado', titulo: 'Estado', render: (o) => <Insignia>{o.estado}</Insignia> },
    {
      clave: 'accion', titulo: '', className: 'text-right', render: (o) => (
        <div className="flex justify-end gap-1">
          {o.envio?.foto && <Boton tamano="sm" variante="fantasma" icono={Image} aria-label="Ver foto del embalaje" onClick={() => verFoto(o.id)} />}
          {o.hito < 6 && <Boton tamano="sm" variante="secundario" onClick={() => setOrden(o)}>{o.envio ? 'Editar' : 'Registrar'}</Boton>}
        </div>
      ),
    },
  ]

  return (
    <div>
      <EncabezadoPagina titulo="Embalaje y envío" descripcion="Embalaje por orden (bultos, peso, dimensiones y foto) y ficha de envío con transportista, guía y fechas. La fecha de entrega registra «Entregado al comprador»."
        acciones={<BotonActualizar alActualizar={lista.recargar} cargando={lista.cargando} />} />
      {lista.error ? <MensajeError mensaje={lista.error} alReintentar={lista.recargar} /> : (
        <Tabla columnas={columnas} filas={lista.datos?.ordenes} cargando={lista.cargando} vacio="Aún no hay órdenes en control de calidad o despachadas." />
      )}
      <ModalEnvio orden={orden} vias={lista.datos?.vias ?? []} alCerrar={() => setOrden(null)} alGuardar={(v) => guardar(orden.id, v)} />
    </div>
  )
}

function ModalEnvio({ orden, vias, alCerrar, alGuardar }) {
  const [v, setV] = useState({})
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    if (!orden) return
    setErrores({})
    const e = orden.envio ?? {}
    setV({ ...Object.fromEntries(CAMPOS.map((k) => [k, e[k] ?? ''])), consignatario: e.consignatario ?? orden.comprador, destino: e.destino ?? orden.ciudad ?? '', via: e.via ?? '', foto: null })
  }, [orden])

  if (!orden) return null
  const cambiar = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }))
  const campo = (k, etiqueta, props = {}) => <Campo etiqueta={etiqueta} value={v[k] ?? ''} onChange={cambiar(k)} error={errores[k]} {...props} />
  const recibida = orden.hito >= 5
  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const r = await alGuardar(v)
    setEnviando(false)
    setErrores(r.errores)
    if (r.ok) alCerrar()
  }

  return (
    <Modal abierto ancho="max-w-2xl" titulo={`Embalaje y envío · ${orden.codigo}`} alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form="form-envio" cargando={enviando}>Guardar</Boton></>}>
      <form id="form-envio" onSubmit={enviar} className="flex flex-col gap-4">
        <section>
          <h3 className="mb-2 text-sm font-semibold">Embalaje</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {campo('bultos', 'Bultos', { type: 'number', min: 1 })}
            {campo('peso_kg', 'Peso total (kg)', { type: 'number', min: 0.01, step: 0.01 })}
            {campo('dimensiones', 'Dimensiones', { maxLength: 60, placeholder: 'Ej.: 60x40x40 cm' })}
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {campo('observaciones', 'Observaciones', { maxLength: 1000 })}
            <Campo etiqueta={orden.envio?.foto ? 'Reemplazar foto del embalaje' : 'Foto del embalaje'} type="file" accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setV((x) => ({ ...x, foto: e.target.files?.[0] ?? null }))} error={errores.foto} ayuda={AYUDA_ARCHIVO.imagen} />
          </div>
        </section>
        <section>
          <h3 className="mb-2 text-sm font-semibold">Ficha de envío</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {campo('consignatario', 'Consignatario', { maxLength: 160 })}
            {campo('destino', 'Destino', { maxLength: 160 })}
            {campo('ruta', 'Ruta', { maxLength: 200 })}
            <Campo etiqueta="Modalidad de transporte" error={errores.via}>
              <select className="w-full rounded-control border border-borde bg-superficie px-3 py-2 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" value={v.via ?? ''} onChange={cambiar('via')}>
                <option value="">Selecciona…</option>{vias.map((x) => <option key={x}>{x}</option>)}
              </select>
            </Campo>
            {campo('transportista', 'Transportista', { maxLength: 160 })}
            {campo('guia', 'N.º de guía o documento', { maxLength: 80 })}
            {campo('fecha_salida', 'Fecha de salida', { type: 'date', max: hoy(), disabled: !recibida, ayuda: recibida ? 'Para registrarla se exige la ficha completa.' : 'Disponible cuando la mercadería se recibe en JCB.' })}
            {campo('fecha_entrega', 'Fecha de entrega', { type: 'date', max: hoy(), disabled: !recibida || !v.fecha_salida,
              ayuda: `Registra «Entregado al comprador». Saldo en almacén: ${orden.saldo_almacen} u.` })}
          </div>
        </section>
      </form>
    </Modal>
  )
}
