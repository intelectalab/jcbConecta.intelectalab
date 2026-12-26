import { useCallback, useMemo, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { VidaContext } from '../../context/VidaContext'
import useExploracion from '../../hooks/useExploracion'
import useRutas from '../../hooks/useRutas'
import FichaProducto from '../catalogo/FichaProducto'
import ModalesExploracion from '../catalogo/ModalesExploracion'
import VentanaEmpresa from './VentanaEmpresa'

/** Da a todas las pantallas la ficha del producto y la ventana de empresa; la ficha es la que corresponde al rol. */
export default function AnfitrionVida({ children }) {
  const { usuario } = useAuth()
  const tieneRuta = useRutas()
  const tipo = usuario?.empresa?.tipo ?? null
  const comprador = useExploracion()
  const { abrir: abrirComprador, verFabricante, cerrarFicha, cerrarPerfil } = comprador
  const [ficha, setFicha] = useState(null)
  const [empresa, setEmpresa] = useState(null)
  // JCB abre la ficha de moderación; el fabricante, la del catálogo (la API solo le entrega las que puede ver).
  const puedeProducto = Boolean(tipo) || tieneRuta('/catalogo-videos')
  const cerrarProducto = useCallback(() => setFicha(null), [])
  const cerrarEmpresa = useCallback(() => setEmpresa(null), [])

  const valor = useMemo(() => ({
    puedeProducto,
    abrirProducto: (id) => { setEmpresa(null); if (tipo === 'comprador') abrirComprador(id); else setFicha(id) },
    abrirEmpresa: (t, id) => { setFicha(null); cerrarFicha(); cerrarPerfil(); setEmpresa({ tipo: t, id }) },
    cerrar: () => { setFicha(null); setEmpresa(null); cerrarFicha(); cerrarPerfil() },
  // eslint-disable-next-line react-hooks/exhaustive-deps -- las funciones de useExploracion solo cambian estado
  }), [puedeProducto, tipo])

  return (
    <VidaContext.Provider value={valor}>
      {children}
      {tipo === 'comprador' ? <ModalesExploracion exp={comprador} /> : <FichaProducto id={ficha} admin={!tipo} alCerrar={cerrarProducto} />}
      {empresa && <VentanaEmpresa key={`${empresa.tipo}-${empresa.id}`} {...empresa} alCerrar={cerrarEmpresa}
        alVerCatalogo={tipo === 'comprador' && empresa.tipo === 'fabricante' ? () => { cerrarEmpresa(); verFabricante(empresa.id) } : null} />}
    </VidaContext.Provider>
  )
}
