import { Handshake, Lock } from 'lucide-react'
import { useState } from 'react'
import EstimadoImpuestos from '../impuestos/EstimadoImpuestos'
import { monto } from '../../utils/formato'
import Boton from '../common/Boton'
import Modal from '../common/Modal'

const TEXTO = {
  A: ['A · Intermediación', 'JCB intermedia y supervisa; comisión de'],
  B: ['B · Trading', 'JCB compra y te revende la mercadería.'],
}

/** Aceptar cotización eligiendo la modalidad comercial, que queda bloqueada. */
export default function ModalAceptar({ cotizacion: q, alCerrar, alAceptar }) {
  const [modalidad, setModalidad] = useState('A')
  const [enviando, setEnviando] = useState(false)
  const aceptar = async () => { setEnviando(true); try { await alAceptar(q.id, modalidad) } finally { setEnviando(false) } }

  return (
    <Modal abierto icono={Handshake} titulo={`Aceptar cotización ${q.codigo}`} alCerrar={alCerrar}
      pie={<><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton cargando={enviando} onClick={aceptar}>Aceptar y crear orden</Boton></>}>
      <p className="mb-3 text-sm"><b>{q.producto}</b> · {q.cantidad} uds × {monto(q.precio)} = <b>{monto(q.total)}</b> · entrega en {q.plazo_dias} días.</p>
      <p className="mb-2 text-sm font-medium">Elige la modalidad comercial</p>
      <div className="flex flex-col gap-2">
        {['A', 'B'].map((m) => {
          const p = q.modalidades[m]
          return (
            <label key={m} className={`flex cursor-pointer gap-3 rounded-xl border p-4 text-sm transition hover:border-acento ${modalidad === m ? 'border-acento bg-acento/8 ring-1 ring-acento' : 'border-borde'}`}>
              <input type="radio" name="modalidad" checked={modalidad === m} onChange={() => setModalidad(m)} />
              <span>
                <b>{TEXTO[m][0]}</b>
                {/* P-34: en B el margen de reventa es interno; solo se muestra el total a pagar. */}
                <span className="block text-texto-suave">{TEXTO[m][1]}{p.porcentaje != null ? ` ${p.porcentaje} % (aprox. ${monto(p.monto_jcb)}).` : ''}</span>
                <span className="block">Total a pagar: <b>{monto(p.total_comprador)}</b> (sin impuesto)</span>
              </span>
            </label>
          )
        })}
      </div>
      {q.modalidades[modalidad].impuestos && (
        <details className="mt-3 rounded-control border border-borde px-3 py-2">
          <summary className="cursor-pointer text-sm">Impuestos estimados: <b>{monto(q.modalidades[modalidad].impuestos.total)}</b> <span className="text-texto-suave">(se pagan aparte)</span></summary>
          <EstimadoImpuestos d={q.modalidades[modalidad].impuestos} className="mt-2" />
        </details>
      )}
      <p className="mt-3 text-sm"><b>Qué sigue:</b> registras el anticipo, JCB lo verifica y el fabricante empieza a producir.</p>
      <p className="mt-3 flex items-start gap-2 rounded-control bg-aviso-fondo p-2 text-sm text-aviso"><Lock className="mt-0.5 size-4 shrink-0" aria-hidden />Una vez aceptada la cotización, la modalidad queda bloqueada y no podrá modificarse.</p>
    </Modal>
  )
}
