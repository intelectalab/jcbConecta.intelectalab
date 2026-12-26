import { useState } from 'react'
import { fechaHora, monto } from '../../utils/formato'
import Boton from '../common/Boton'
import ConfirmarAccion from '../common/ConfirmarAccion'
import Tarjeta from '../common/Tarjeta'
import { ModalTexto } from '../ordenes/ModalesOrden'
import { NombreEmpresa, NombreOrden } from '../vida/Enlaces'

/** Pagos del saldo que Finanzas registró y otra persona con nivel «Aprobar» debe confirmar o devolver. */
export default function SaldosPorConfirmar({ saldos, alResolver }) {
  const [confirmando, setConfirmando] = useState(null)
  const [devolviendo, setDevolviendo] = useState(null)
  const [enviando, setEnviando] = useState(false)
  if (!saldos?.length) return null
  const confirmar = async () => { setEnviando(true); await alResolver(confirmando.id, 'confirmar'); setEnviando(false); setConfirmando(null) }
  return (
    <Tarjeta className="mb-4" titulo={`Saldos por confirmar (${saldos.length})`}>
      <p className="mb-2 text-xs text-texto-suave">La mercadería no sale hasta que otra persona, con nivel «Aprobar», confirme que el dinero llegó.</p>
      <ul className="divide-y divide-borde">
        {saldos.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
            <span><NombreOrden id={s.id} className="font-semibold">{s.codigo}</NombreOrden> · <NombreEmpresa tipo="comprador" id={s.comprador_id}>{s.comprador}</NombreEmpresa>
              <span className="block text-xs text-texto-suave">Operación {s.referencia} · registró {s.registrado_por ?? '—'} el {fechaHora(s.fecha)}</span>
              {s.motivo_no_puede && <span className="block text-xs text-aviso">{s.motivo_no_puede}</span>}</span>
            <span className="flex items-center gap-2"><b>{monto(s.monto)}</b>
              {!s.motivo_no_puede && <><Boton tamano="sm" variante="secundario" onClick={() => setDevolviendo(s)}>Devolver</Boton><Boton tamano="sm" onClick={() => setConfirmando(s)}>Confirmar</Boton></>}</span>
          </li>
        ))}
      </ul>
      <ConfirmarAccion abierto={Boolean(confirmando)} titulo={`Confirmar el saldo de ${confirmando?.codigo ?? ''}`} textoConfirmar="Confirmar" cargando={enviando} alConfirmar={confirmar} alCerrar={() => setConfirmando(null)}
        mensaje={confirmando ? `Confirma que ${monto(confirmando.monto)} llegaron a la cuenta de JCB con la operación ${confirmando.referencia}.` : ''} />
      <ModalTexto abierto={Boolean(devolviendo)} titulo={`Devolver el saldo de ${devolviendo?.codigo ?? ''}`} etiqueta="Motivo" maximo={300} textoBoton="Devolver a Finanzas"
        ayuda="El pago se borra de la orden y Finanzas lo registra de nuevo con el dato correcto." alEnviar={(motivo) => alResolver(devolviendo.id, 'devolver', motivo)} alCerrar={() => setDevolviendo(null)} />
    </Tarjeta>
  )
}
