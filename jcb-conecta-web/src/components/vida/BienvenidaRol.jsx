import { ArrowRight, Check } from 'lucide-react'
import { useNavigate } from '@/navegacion'
import CifraViva from './CifraViva'

const saludo = () => { const h = Number(new Date().toLocaleString('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Lima' })); return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches' }

/** Las tareas ocupan todo el ancho, sin huecos: hasta 4 en una fila. */
const COLUMNAS = { 0: 'sm:grid-cols-1', 1: 'sm:grid-cols-1', 3: 'sm:grid-cols-3', 4: 'xl:grid-cols-4' }

/**
 * Portada de cada rol: saludo, lo que tiene pendiente hoy y el camino más corto para atenderlo.
 * tareas: [{ n, uno, varios, ruta, tarjeta?, icono, informativa? }]; las que están en cero no se muestran.
 * informativa: conviene verla, pero no espera una acción del usuario (no suma a los pendientes). libre: qué hacer si no hay pendientes.
 */
export default function BienvenidaRol({ rol, nombre, detalle, tareas, libre }) {
  const navegar = useNavigate()
  const pendientes = tareas.filter((t) => t.n > 0)
  const total = pendientes.filter((t) => !t.informativa).reduce((s, t) => s + t.n, 0)
  const Libre = libre.icono
  return (
    <section className={`rol-${rol} overflow-hidden rounded-xl bg-primario text-primario-texto`}>
      <div className="flex flex-wrap items-end justify-between gap-3 px-5 pb-4 pt-5 sm:px-6">
        <div>
          <h1 className="titular-marca text-2xl sm:text-3xl">{saludo()}{nombre ? `, ${nombre}` : ''}</h1>
          <p className="mt-1 text-sm text-lateral-texto">{detalle}</p>
        </div>
        <p className="text-sm text-lateral-texto">{total ? <><b className="cifra text-2xl text-acento"><CifraViva valor={total} /></b> {total === 1 ? 'pendiente espera' : 'pendientes esperan'} por ti</> : <span className="inline-flex items-center gap-1.5"><Check className="size-4 text-acento" aria-hidden />Estás al día</span>}</p>
      </div>
      <div className="hilo text-acento" aria-hidden />
      <ul className={`grid gap-px bg-lateral-borde sm:grid-cols-2 ${COLUMNAS[pendientes.length] ?? ''}`}>
        {(pendientes.length ? pendientes : [{ libre: true }]).map((t, i) => {
          const Icono = t.libre ? Libre : t.icono
          return (
            <li key={t.ruta ?? 'libre'} className="entra bg-primario" style={{ '--i': i }}>
              <button type="button" onClick={() => navegar(t.libre ? libre.ruta : t.ruta, t.tarjeta ? { state: { tarjeta: t.tarjeta } } : undefined)} className="group flex size-full items-center gap-3 px-5 py-4 text-left transition hover:bg-lateral-hover sm:px-6">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-acento text-acento-texto transition group-hover:scale-110"><Icono className="size-5" aria-hidden /></span>
                <span className="min-w-0 flex-1 text-sm">{t.libre ? <><b className="block text-base">{libre.titulo}</b><span className="text-lateral-texto">{libre.texto}</span></> : <><b className="cifra text-lg">{t.n}</b> {t.n === 1 ? t.uno : t.varios}</>}</span>
                <ArrowRight className="size-5 shrink-0 text-acento transition group-hover:translate-x-1" aria-hidden />
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
