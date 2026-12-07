import { Link } from 'react-router-dom'
import useRutas from '../../hooks/useRutas'
import Insignia from '../common/Insignia'
import Tarjeta from '../common/Tarjeta'

export default function PlanActual({ plan }) {
  const tieneRuta = useRutas()
  return (
    <Tarjeta titulo="Plan actual">
      <div className="flex flex-wrap items-center gap-3"><b>{plan.nombre}</b><Insignia tono="info">{plan.descripcion}</Insignia></div>
      {tieneRuta('/mi-membresia') && <Link to="/mi-membresia" className="mt-3 inline-block text-sm text-primario hover:underline">Ver y cambiar plan</Link>}
    </Tarjeta>
  )
}
