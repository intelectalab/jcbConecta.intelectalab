import { Check, Factory, ShieldCheck, ShoppingBag } from 'lucide-react'
import { Fragment } from 'react'

const ROLES = { comprador: ['Comprador', ShoppingBag], fabricante: ['Fabricante', Factory], jcb: ['JCB', ShieldCheck] }

const LE_TOCA = { comprador: 'Le toca al comprador: ', fabricante: 'Le toca al fabricante: ', jcb: 'Le toca a JCB: ' }

/**
 * Quién tiene el turno. Une a las tres partes con un hilo que corre hacia quien debe actuar.
 * turno: { rol, tarea } de utils/turnos.js, o null si ya terminó. miRol: quien mira.
 */
export default function HiloTurno({ nombres = {}, turno, miRol, cierre = 'Este proceso ya terminó.' }) {
  const claves = Object.keys(ROLES)
  const mio = turno?.rol === miRol
  return (
    <section className={`rounded-tarjeta border p-4 ${mio ? 'border-acento bg-acento/8' : 'border-borde bg-superficie'}`} aria-label="De quién es el turno">
      <div className="flex items-start">
        {claves.map((c, i) => {
          const [titulo, Icono] = ROLES[c]
          const activo = turno?.rol === c
          return (
            <Fragment key={c}>
              {i > 0 && <span className={`hilo mt-5 min-w-4 flex-1 ${turno && (activo || turno.rol === claves[i - 1]) ? 'hilo-corre text-acento' : 'text-borde'}`} aria-hidden />}
              <div className={`rol-${c} flex w-20 min-w-0 flex-col items-center gap-1 text-center sm:w-28`}>
                <span className={`grid size-10 place-items-center rounded-full transition ${activo ? 'pulso scale-110 bg-(--rol) text-white' : 'bg-(--rol-fondo) text-(--rol)'}`}><Icono className="size-5" aria-hidden /></span>
                <span className="text-xs font-semibold">{titulo}{c === miRol && <span className="font-normal text-texto-suave"> (tú)</span>}</span>
                {nombres[c] && <span className="line-clamp-2 text-xs text-texto-suave">{nombres[c]}</span>}
              </div>
            </Fragment>
          )
        })}
      </div>
      <p className="mt-3 flex items-center justify-center gap-2 text-center text-sm" aria-live="polite">
        {turno ? <span><b>{mio ? 'Te toca a ti: ' : LE_TOCA[turno.rol]}</b>{turno.tarea}</span>
          : <><Check className="size-4 text-exito" aria-hidden />{cierre}</>}
      </p>
    </section>
  )
}
