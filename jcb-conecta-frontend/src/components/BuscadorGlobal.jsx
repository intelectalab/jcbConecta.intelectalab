import { Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import useBuscador, { useBusquedaGlobal } from '../hooks/useBuscador'
import useExploracion from '../hooks/useExploracion'
import FichaProducto from './catalogo/FichaProducto'
import ModalesExploracion from './catalogo/ModalesExploracion'
import PerfilFabricantePublico from './catalogo/PerfilFabricantePublico'
import EstadoVacio from './common/EstadoVacio'
import Modal from './common/Modal'

const SECCIONES = { ordenes: 'Órdenes', cotizaciones: 'Cotizaciones', productos: 'Productos', fabricantes: 'Fabricantes', compradores: 'Compradores' }

/** Búsqueda global (Ctrl+K). Cada sección muestra solo lo que el usuario puede ver. */
export default function BuscadorGlobal() {
  const { usuario } = useAuth()
  const navegar = useNavigate()
  const [abierto, setAbierto] = useState(false)
  const buscador = useBuscador(300)
  const resultados = useBusquedaGlobal(buscador.aplicado)
  const [ficha, setFicha] = useState(null)
  const [perfil, setPerfil] = useState(null)
  const interno = usuario.rol?.tipo === 'interno'
  const comprador = usuario.empresa?.tipo === 'comprador'
  // E17: el comprador abre la ficha completa (cotizar, favoritos, perfil del fabricante).
  const exp = useExploracion()

  useEffect(() => {
    const tecla = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setAbierto(true) } }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [])

  const elegir = (seccion, item) => {
    setAbierto(false)
    if (item.ruta) navegar(item.ruta)
    else if (seccion === 'productos' && comprador) exp.abrir(item.id)
    else if (seccion === 'productos') setFicha(item.id)
    else if (seccion === 'fabricantes' && interno) navegar('/fabricantes')
    else if (seccion === 'fabricantes' && comprador) exp.verFabricante(item.id)
    else if (seccion === 'fabricantes') setPerfil(item.id)
    else navegar('/compradores')
  }

  const lista = buscador.aplicado.length >= 2 ? resultados : null
  const hay = lista && Object.values(lista).some((x) => x.length)

  return (
    <>
      <button type="button" onClick={() => setAbierto(true)} className="hidden items-center gap-2 rounded-control border border-borde px-3 py-1.5 text-sm text-texto-suave hover:bg-superficie-alt sm:inline-flex" title="Buscar (Ctrl+K)">
        <Search className="size-4" aria-hidden />Buscar <kbd className="text-xs">Ctrl+K</kbd>
      </button>
      <button type="button" onClick={() => setAbierto(true)} className="rounded-control p-2 text-texto-suave hover:bg-superficie-alt sm:hidden" aria-label="Buscar"><Search className="size-5" /></button>
      <Modal abierto={abierto} titulo="Buscar" alCerrar={() => setAbierto(false)}>
        <input type="search" autoFocus className="mb-3 h-10 w-full rounded-control border border-borde px-3 text-sm" placeholder="Orden, cotización, producto, fabricante…"
          aria-label="Buscar en la plataforma" value={buscador.texto} onChange={(e) => buscador.setTexto(e.target.value)} />
        {!lista ? <p className="text-sm text-texto-suave">Escribe al menos 2 letras.</p> : !hay ? <EstadoVacio mensaje="Sin resultados" /> : (
          Object.entries(lista).filter(([, items]) => items.length).map(([seccion, items]) => (
            <section key={seccion} className="mb-3">
              <h3 className="mb-1 text-xs font-semibold uppercase text-texto-suave">{SECCIONES[seccion]}</h3>
              <ul>
                {items.map((it) => (
                  <li key={it.id}>
                    <button type="button" onClick={() => elegir(seccion, it)} className="w-full rounded-control px-2 py-1.5 text-left hover:bg-superficie-alt">
                      <span className="block text-sm">{it.titulo}</span><span className="text-xs text-texto-suave">{it.detalle}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </Modal>
      {comprador && <ModalesExploracion exp={exp} />}
      <FichaProducto id={ficha} admin={interno} alCerrar={() => setFicha(null)} />
      <PerfilFabricantePublico id={perfil} alCerrar={() => setPerfil(null)} alAbrirProducto={(id) => { setPerfil(null); setFicha(id) }} />
    </>
  )
}
