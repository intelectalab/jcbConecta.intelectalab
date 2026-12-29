import { ChevronDown, Eye, LifeBuoy, LogOut, Palette, Undo2, UserCog } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from '@/navegacion'
import { useAuth } from '../context/AuthContext'
import { useMarca } from '../context/MarcaContext'
import { useRutaModulo } from '../hooks/useRutas'
import ModalVerComo from './ModalVerComo'

const ITEM = 'flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm hover:bg-superficie-alt focus-visible:bg-superficie-alt'

/** V6: menú del usuario en la barra superior: sus datos, su cuenta, «Ver como» (administrador) y cerrar sesión. */
export default function MenuUsuario() {
  const { usuario, salir } = useAuth()
  const { hayCambios, setPanelAbierto } = useMarca()
  const cambiaDiseno = usuario.rol?.clave === 'administrador'
  const [abierto, setAbierto] = useState(false)
  const [verComo, setVerComo] = useState(false)
  const caja = useRef(null)
  const rutaCuenta = useRutaModulo('cuenta')
  const rutaAyuda = useRutaModulo('ayuda')
  const iniciales = usuario.nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()
  const cerrar = () => setAbierto(false)

  useEffect(() => {
    if (!abierto) return undefined
    const fuera = (e) => { if (!caja.current?.contains(e.target)) setAbierto(false) }
    const tecla = (e) => { if (e.key === 'Escape') setAbierto(false) }
    document.addEventListener('mousedown', fuera)
    document.addEventListener('keydown', tecla)
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla) }
  }, [abierto])

  return (
    <div ref={caja} className="relative border-l border-borde pl-2">
      <button type="button" onClick={() => setAbierto((v) => !v)} aria-haspopup="true" aria-expanded={abierto} aria-label={`Menú de ${usuario.nombre}`}
        className="flex items-center gap-2.5 rounded-control px-1.5 py-1 hover:bg-superficie-alt">
        <span className="hidden text-right sm:block">
          <span className="block text-sm font-medium leading-tight">{usuario.nombre}</span>
          <span className="block text-xs text-texto-suave">{usuario.rol?.nombre}</span>
        </span>
        <span className="relative grid size-9 place-items-center rounded-full bg-lateral text-xs font-semibold text-acento-lateral" aria-hidden>{iniciales}{cambiaDiseno && hayCambios && <span className="absolute -right-0.5 -top-0.5 size-3 rounded-full border-2 border-superficie bg-aviso" />}</span>
        <ChevronDown className={`size-4 text-texto-suave transition ${abierto ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {abierto && (
        <div className="absolute right-0 top-full z-40 mt-2 w-72 overflow-hidden rounded-tarjeta border border-borde bg-superficie shadow-xl">
          <div className="bg-primario px-4 py-3 text-primario-texto">
            <div className="truncate font-semibold">{usuario.nombre}</div>
            <div className="truncate text-xs opacity-80">{usuario.correo}</div>
            <div className="mt-1 truncate text-xs text-acento-primario">{usuario.empresa?.razon_social ?? 'JCB'} · {usuario.rol?.nombre}</div>
          </div>
          <div className="py-1">
            {rutaCuenta && <Link to={rutaCuenta} onClick={cerrar} className={ITEM}><UserCog className="size-4 text-texto-suave" aria-hidden />Mi cuenta y seguridad</Link>}
            {usuario.puede_ver_como && <button type="button" onClick={() => { cerrar(); setVerComo(true) }} className={ITEM}><Eye className="size-4 text-texto-suave" aria-hidden />Ver como otro usuario</button>}
            {cambiaDiseno && <button type="button" onClick={() => { cerrar(); setPanelAbierto(true) }} className={ITEM}><Palette className="size-4 text-texto-suave" aria-hidden />Diseño{hayCambios && <span className="ml-auto text-xs text-aviso">Sin publicar</span>}</button>}
            {rutaAyuda && <Link to={rutaAyuda} onClick={cerrar} className={ITEM}><LifeBuoy className="size-4 text-texto-suave" aria-hidden />{usuario.empresa ? 'Ayuda y soporte' : 'Soporte (tickets)'}</Link>}
          </div>
          <div className="border-t border-borde py-1">
            <button type="button" onClick={() => { cerrar(); salir() }} className={`${ITEM} ${usuario.ver_como ? '' : 'text-peligro'}`}>
              {usuario.ver_como ? <><Undo2 className="size-4" aria-hidden />Volver a mi cuenta</> : <><LogOut className="size-4" aria-hidden />Cerrar sesión</>}
            </button>
          </div>
        </div>
      )}
      {verComo && <ModalVerComo alCerrar={() => setVerComo(false)} />}
    </div>
  )
}
