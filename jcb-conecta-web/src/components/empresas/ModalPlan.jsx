import { useState } from 'react'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Modal from '../common/Modal'

/** Cambia el plan de una empresa sin cobro (nivel «Aprobar» en Membresías). Todo plan distinto del inicial lleva fecha de vencimiento. */
export default function ModalPlan({ empresa, planes, alGuardar, alCerrar }) {
  const inicial = planes[0]?.id
  const [d, setD] = useState({ plan_id: empresa.plan.id, plan_hasta: empresa.plan_hasta?.slice(0, 10) ?? '', motivo: '' })
  const [errores, setErrores] = useState({})
  const [guardando, setGuardando] = useState(false)
  const vence = d.plan_id !== inicial

  const guardar = async () => {
    setGuardando(true)
    const e = await alGuardar(empresa.id, { ...d, plan_hasta: vence ? d.plan_hasta || null : null })
    setGuardando(false)
    if (e) setErrores(e)
    else alCerrar()
  }

  return (
    <Modal abierto titulo={`Plan de ${empresa.razon_social}`} alCerrar={alCerrar}
      pie={<Boton cargando={guardando} disabled={d.motivo.trim().length < 5 || (vence && !d.plan_hasta)} onClick={guardar}>Cambiar plan</Boton>}>
      <p className="mb-3 text-sm text-texto-suave">Este cambio no genera un cobro. Queda en la bitácora con tu nombre y el motivo.</p>
      <label className="mb-3 block text-sm">
        <span className="mb-1 block font-medium">Plan</span>
        <select className="h-10 w-full rounded-control border border-borde bg-superficie px-2 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20" value={d.plan_id} onChange={(e) => setD({ ...d, plan_id: Number(e.target.value) })}>
          {planes.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </select>
        {errores.plan_id && <span className="text-xs text-peligro">{errores.plan_id}</span>}
      </label>
      {vence && <Campo className="mb-3" etiqueta="Vigente hasta" type="date" value={d.plan_hasta} onChange={(e) => setD({ ...d, plan_hasta: e.target.value })} error={errores.plan_hasta} ayuda="Hasta 12 meses. Al vencer vuelve al plan inicial." />}
      <Campo etiqueta="Motivo" maxLength={200} value={d.motivo} onChange={(e) => setD({ ...d, motivo: e.target.value })} error={errores.motivo} />
    </Modal>
  )
}
