import { createElement } from 'react'
import { useLocation } from '@/navegacion'
import { useMenu } from '../../context/MenuContext'
import { iconoPorNombre } from '../../utils/iconos'

/** Título y descripción de la pantalla, con el icono de su módulo (V8) y las acciones a la derecha. */
export default function EncabezadoPagina({ titulo, descripcion, acciones }) {
  const { secciones } = useMenu()
  const { pathname } = useLocation()
  const modulo = secciones.flatMap((s) => s.items).find((i) => pathname === i.ruta || pathname.startsWith(`${i.ruta}/`))
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        {modulo && <span className="hidden size-11 shrink-0 place-items-center rounded-tarjeta bg-primario text-acento-primario sm:grid">{createElement(iconoPorNombre(modulo.icono), { className: 'size-5', 'aria-hidden': true })}</span>}
        <div className="min-w-0">
          <h1 className="titular-pagina text-2xl leading-tight">{titulo}</h1>
          {descripcion && <p className="mt-1.5 max-w-3xl text-sm text-texto-suave">{descripcion}</p>}
        </div>
      </div>
      {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
    </div>
  )
}
