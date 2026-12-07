import { FileText, Upload, Video } from 'lucide-react'
import { useRef, useState } from 'react'
import { fecha, fechaHora } from '../../../utils/formato'
import Boton from '../../common/Boton'
import Insignia from '../../common/Insignia'
import Tabla from '../../common/Tabla'
import Tarjeta from '../../common/Tarjeta'
import { AYUDA_ARCHIVO } from '../../../utils/limitesArchivo'

/** Pestaña Producción: plan de hitos (plan, real, desvío) y evidencias del fabricante. */
export default function Produccion({ o, alSubir }) {
  const entrada = useRef(null)
  const [subiendo, setSubiendo] = useState(false)
  const columnas = [
    { clave: 'nombre', titulo: 'Hito', render: (h) => <b>{h.numero}. {h.nombre}</b> },
    { clave: 'responsable', titulo: 'Responsable' },
    { clave: 'plan', titulo: 'Plan', render: (h) => fecha(h.plan) },
    { clave: 'real', titulo: 'Real', render: (h) => fecha(h.real) },
    { clave: 'desvio', titulo: 'Desvío', render: (h) => (h.desvio == null ? '' : <span className={h.desvio > 0 ? 'text-peligro' : 'text-exito'}>{h.desvio > 0 ? '+' : ''}{h.desvio} d</span>) },
    { clave: 'estado', titulo: 'Estado', render: (h) => <Insignia>{h.estado}</Insignia> },
  ]
  const elegir = async (e) => {
    const archivo = e.target.files?.[0]
    e.target.value = ''
    if (!archivo) return
    setSubiendo(true)
    await alSubir(archivo)
    setSubiendo(false)
  }
  return (
    <div className="flex flex-col gap-4">
      <Tarjeta titulo="Plan de producción y entrega" acciones={<span className="text-xs text-texto-suave">{o.hito}/6 completados</span>}>
        <Tabla columnas={columnas} filas={o.hitos} claveFila="numero" />
      </Tarjeta>
      <Tarjeta titulo="Evidencias de producción" acciones={o.permisos.subir_evidencia && (
        <>
          <input ref={entrada} type="file" className="hidden" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,application/pdf" onChange={elegir} />
          <Boton tamano="sm" icono={Upload} cargando={subiendo} onClick={() => entrada.current?.click()}>Cargar evidencia</Boton>
        </>
      )}>
        {o.permisos.subir_evidencia && <p className="mb-3 text-xs text-texto-suave">{AYUDA_ARCHIVO.evidencia}</p>}
        {!o.evidencias.length ? <p className="text-sm text-texto-suave">{o.hito >= 1 ? 'El fabricante aún no carga evidencias.' : 'Disponibles desde «Anticipo confirmado».'}</p> : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-3">
            {o.evidencias.map((e) => (
              <a key={e.id} href={e.url} target="_blank" rel="noreferrer" className="flex flex-col gap-1 text-xs">
                {e.tipo === 'foto' ? <img src={e.url} alt={e.nombre} className="h-28 w-full rounded-control object-cover" />
                  : <span className="flex h-28 w-full items-center justify-center rounded-control bg-superficie-alt">{e.tipo === 'video' ? <Video className="size-8 text-texto-suave" aria-hidden /> : <FileText className="size-8 text-texto-suave" aria-hidden />}</span>}
                <span className="truncate" title={e.nombre}>{e.nombre}</span>
                <span className="text-texto-suave">{o.hitos.find((h) => h.numero === e.hito)?.nombre} · {fechaHora(e.fecha)}</span>
              </a>
            ))}
          </div>
        )}
      </Tarjeta>
    </div>
  )
}
