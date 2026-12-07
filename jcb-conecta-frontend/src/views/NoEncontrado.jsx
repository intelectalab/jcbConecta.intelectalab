import { Link } from 'react-router-dom'
import EstadoVacio from '../components/common/EstadoVacio'
import { useMenu } from '../context/MenuContext'

export default function NoEncontrado() {
  const { inicio } = useMenu()
  return (
    <div className="flex flex-col items-center">
      <EstadoVacio mensaje="La página no existe o no tienes acceso a ella." />
      <Link to={inicio ?? '/'} className="text-sm text-primario hover:underline">Ir al inicio</Link>
    </div>
  )
}
