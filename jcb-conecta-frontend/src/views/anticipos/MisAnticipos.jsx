import { Plus } from 'lucide-react'
import { useState } from 'react'
import ModalRegistrarAnticipo from '../../components/anticipos/ModalRegistrarAnticipo'
import TablaAnticipos from '../../components/anticipos/TablaAnticipos'
import Boton from '../../components/common/Boton'
import BotonActualizar from '../../components/common/BotonActualizar'
import EncabezadoPagina from '../../components/common/EncabezadoPagina'
import MensajeError from '../../components/common/MensajeError'
import useAnticipos from '../../hooks/useAnticipos'

/** Mis anticipos (comprador): registra los pagos y sigue su verificación en JCB. */
export default function MisAnticipos() {
  const a = useAnticipos()
  const [registrando, setRegistrando] = useState(false)
  return (
    <div>
      <EncabezadoPagina titulo="Mis anticipos" descripcion="Registra la transferencia del anticipo. JCB la verifica y la aplica a tu orden; el dinero queda protegido por TRADE PROTECT."
        acciones={<><BotonActualizar alActualizar={a.lista.recargar} cargando={a.lista.cargando} /><Boton icono={Plus} onClick={() => setRegistrando(true)}>Registrar anticipo</Boton></>} />
      {a.lista.error ? <MensajeError mensaje={a.lista.error} alReintentar={a.lista.recargar} /> : (
        <TablaAnticipos filas={a.filas} cargando={a.lista.cargando} alComprobante={a.verComprobante} vacio="Aún no registraste anticipos." />
      )}
      <ModalRegistrarAnticipo abierto={registrando} ordenes={a.lista.datos?.ordenes_pendientes ?? []} alEnviar={a.registrar} alCerrar={() => setRegistrando(false)} />
    </div>
  )
}
