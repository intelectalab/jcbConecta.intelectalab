import { Check, Factory, ShieldCheck, ShoppingBag } from 'lucide-react'
import { Fragment } from 'react'

const ROLES = { comprador: ['Comprador', ShoppingBag], fabricante: ['Fabricante', Factory], jcb: ['JCB', ShieldCheck] }
const LE_TOCA = { comprador: 'Le toca al comprador: ', fabricante: 'Le toca al fabricante: ', jcb: 'Le toca a JCB: ' }

/** De quién es el turno: las tres partes unidas por una costura y una frase con lo que falta. turno: ver utils/turnos.js. */
export default function HiloTurno({ turno, miRol, cierre }) {
  // Para el equipo de JCB el turno es de la empresa, no de la persona que mira.
  const mio = turno?.rol === miRol && miRol !== 'jcb'
  return (
    <section aria-label="De quién es el turno" className={`flex flex-col gap-3 rounded-tarjeta border p-3 sm:flex-row sm:items-center ${mio ? 'border-acento bg-acento/10' : 'border-borde bg-superficie'}`}>
      <div className="flex items-start justify-center sm:shrink-0" aria-hidden>
        {Object.entries(ROLES).map(([c, [titulo, Icono]], i) => (
          <Fragment key={c}>
            {i > 0 && <span className="avance-pista mt-4 h-0.5 w-8 shrink-0" />}
            <span className="flex w-18 flex-col items-center gap-1 text-xs">
              <span className={`grid size-8 place-items-center rounded-full ${turno?.rol === c ? 'bg-acento text-acento-texto' : 'bg-superficie-alt text-texto-suave'}`}><Icono className="size-4" /></span>
              <span className={turno?.rol === c ? 'font-semibold' : 'text-texto-suave'}>{c === miRol && c !== 'jcb' ? 'Tú' : titulo}</span>
            </span>
          </Fragment>
        ))}
      </div>
      <p className="flex items-center justify-center gap-2 text-center text-sm sm:text-left">
        {turno ? <span><b>{mio ? 'Te toca a ti: ' : LE_TOCA[turno.rol]}</b>{turno.tarea}</span> : <><Check className="size-4 shrink-0 text-exito" aria-hidden />{cierre}</>}
      </p>
    </section>
  )
}
