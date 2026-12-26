import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useVida } from '../../context/VidaContext'
import { useRutaModulo } from '../../hooks/useRutas'

/** Nombre que se abre: subrayado punteado que se vuelve continuo al pasar. No dispara el clic de la fila que lo contiene. */
function Enlace({ alAbrir, titulo, children, className = '' }) {
  if (!alAbrir) return <span className={className}>{children}</span>
  return (
    <button type="button" title={titulo} className={`nombre-vivo text-left ${className}`} onKeyDown={(e) => e.key === 'Enter' && e.stopPropagation()}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); alAbrir() }}>{children}</button>
  )
}

/** Producto: abre su ficha. Sin id, o si el rol no puede ver fichas, es texto. */
export function NombreProducto({ id, children, className }) {
  const vida = useVida()
  return <Enlace className={className} titulo="Ver la ficha del producto" alAbrir={id && vida?.puedeProducto ? () => vida.abrirProducto(id) : null}>{children}</Enlace>
}

/** Empresa: abre su ventana, sin datos de contacto. La propia empresa del usuario es texto. */
export function NombreEmpresa({ tipo, id, children, className }) {
  const vida = useVida()
  const { usuario } = useAuth()
  const propia = usuario?.empresa?.tipo === tipo
  return <Enlace className={className} titulo="Ver la empresa" alAbrir={id && vida && !propia ? () => vida.abrirEmpresa(tipo, id) : null}>{children}</Enlace>
}

export function NombreOrden({ id, children, className }) {
  const ruta = useRutaModulo('ordenes', 'mis_ordenes')
  const navegar = useNavigate()
  const vida = useVida()
  return <Enlace className={className} titulo="Abrir la orden" alAbrir={id && ruta ? () => { vida?.cerrar(); navegar(`${ruta}/${id}`) } : null}>{children}</Enlace>
}

export function NombreCotizacion({ id, children, className }) {
  const ruta = useRutaModulo('cotizaciones', 'mis_cotizaciones', 'solicitudes')
  const navegar = useNavigate()
  const vida = useVida()
  return <Enlace className={className} titulo="Abrir la cotización" alAbrir={id && ruta ? () => { vida?.cerrar(); navegar(`${ruta}?abrir=${id}`) } : null}>{children}</Enlace>
}
