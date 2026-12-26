import { useMenu } from '../../context/MenuContext'
import { usePrivacidad } from '../../hooks/useCuenta'
import { fecha } from '../../utils/formato'
import Boton from '../common/Boton'
import Insignia from '../common/Insignia'
import Tarjeta from '../common/Tarjeta'

export default function TarjetaPrivacidad() {
  const p = usePrivacidad()
  // La solicitud va por un ticket de soporte: solo si el rol tiene "Ayuda y soporte".
  const conAyuda = useMenu().secciones.some((s) => s.items.some((i) => i.clave === 'ayuda'))
  if (!p.datos) return null
  return (
    <Tarjeta titulo="Privacidad y tratamiento de datos"
      acciones={p.datos.aceptado_at ? <Insignia tono="exito">Aceptada {fecha(p.datos.aceptado_at)}</Insignia> : <Insignia tono="aviso">Pendiente</Insignia>}>
      <p className="text-sm text-texto-suave">{p.datos.texto} <a className="text-primario hover:underline" href="/privacidad" target="_blank" rel="noreferrer">Leer la política completa</a></p>
      <div className="mt-3 flex flex-wrap gap-2">
        {!p.datos.aceptado_at && <Boton onClick={p.aceptar}>Aceptar la política</Boton>}
        {conAyuda && <Boton variante="secundario" onClick={p.solicitarDatos}>Solicitar mis datos</Boton>}
      </div>
    </Tarjeta>
  )
}
