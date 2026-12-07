import FichaProducto from './FichaProducto'
import PerfilFabricantePublico from './PerfilFabricantePublico'

/** Ficha del producto y perfil del fabricante, comunes a las pantallas del comprador. */
export default function ModalesExploracion({ exp }) {
  return (
    <>
      <FichaProducto id={exp.fichaId} alCerrar={exp.cerrarFicha} esComprador
        alFavorito={exp.favorito} alVerFabricante={exp.verFabricante} alAbrir={exp.abrir} />
      <PerfilFabricantePublico id={exp.perfilId} alCerrar={exp.cerrarPerfil} alAbrirProducto={exp.abrir} alFavorito={exp.favorito} />
    </>
  )
}
