import Boton from '../../components/common/Boton'
import Cargando from '../../components/common/Cargando'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import Insignia from '../../components/common/Insignia'
import MensajeError from '../../components/common/MensajeError'
import BeneficiosPlan from '../../components/membresias/BeneficiosPlan'
import { useAuth } from '../../context/AuthContext'
import { useMiMembresia } from '../../hooks/useMembresias'
import { fecha, precioPlan } from '../../utils/formato'

export default function MiMembresia() {
  const { usuario } = useAuth()
  const r = useMiMembresia()
  const esFab = usuario.empresa?.tipo === 'fabricante'
  return (
    <div>
      <EncabezadoPagina titulo="Mi membresía"
        descripcion={esFab ? 'El plan define tu límite de productos, la duración del video y tu nivel de recomendación.' : 'Tu plan actual y sus beneficios.'} />
      {r.error && <MensajeError mensaje={r.error} alReintentar={r.recargar} />}
      {!r.datos ? <Cargando /> : (
        <>
          {r.datos.premio_hasta && <p className="mb-4 rounded-control bg-info-fondo p-3 text-sm text-info">Tienes este plan como premio por tus recomendaciones hasta el {fecha(r.datos.premio_hasta)}. Después volverás a tu plan {r.datos.plan_base}.</p>}
          {r.datos.solicitud_pendiente && <p className="mb-4 rounded-control bg-aviso-fondo p-3 text-sm text-aviso">Solicitaste el plan {r.datos.solicitud_pendiente.plan} el {fecha(r.datos.solicitud_pendiente.fecha)}. JCB lo activará al confirmar el pago.</p>}
          <div className="grid gap-4 md:grid-cols-3">
            {r.datos.planes.map((p) => {
              const actual = p.id === r.datos.plan_actual_id
              return (
                <div key={p.id} className={`flex flex-col gap-3 rounded-tarjeta border bg-superficie p-4 ${actual ? 'border-primario' : 'border-borde'}`}>
                  <div className="flex items-center justify-between"><b>{p.nombre}</b>{actual && <Insignia tono="info">Plan actual</Insignia>}</div>
                  <div className="text-xl font-semibold">{precioPlan(p)}</div>
                  <BeneficiosPlan plan={p} />
                  {!actual && <Boton variante="secundario" className="mt-auto" disabled={Boolean(r.datos.solicitud_pendiente)} onClick={() => r.solicitar(p.id)}>Solicitar cambio a {p.nombre}</Boton>}
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
