import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { erroresCampos, mensajeError } from '../../utils/errores'
import { fecha, precioPlan } from '../../utils/formato'
import Boton from '../common/Boton'
import Campo from '../common/Campo'
import Modal from '../common/Modal'
import Selector from '../common/Selector'

/**
 * Enlace para pagar la membresía sin ingresar a la plataforma (V10). JCB elige la empresa; la empresa solo elige los meses.
 * empresas: null para la propia empresa. planes: { comprador: [], fabricante: [] } o la lista de planes propios.
 */
export default function ModalEnlacePago({ empresas = null, planes, meses, planInicial = null, alCrear, alCerrar }) {
  const [empresa, setEmpresa] = useState(null)
  const [d, setD] = useState({ plan_id: planInicial, meses: meses[0] })
  const [r, setR] = useState(null)
  const [copiado, setCopiado] = useState(false)
  const [errores, setErrores] = useState({})
  const [mensaje, setMensaje] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const elegida = empresas?.find((e) => `${e.tipo}-${e.id}` === empresa)
  const opciones = (empresas ? (elegida ? planes[elegida.tipo] : []) : planes).filter((p) => Number(p.precio_sin_impuesto) > 0)
  const elegirEmpresa = (v) => {
    setEmpresa(v)
    const e = empresas.find((x) => `${x.tipo}-${x.id}` === v)
    setD((x) => ({ ...x, plan_id: e?.plan_id ?? null }))
  }
  const crear = async (ev) => {
    ev.preventDefault()
    setEnviando(true); setErrores({}); setMensaje(null)
    try { setR(await alCrear({ ...d, ...(elegida ? { tipo: elegida.tipo, empresa_id: elegida.id } : {}) })) } catch (x) { setErrores(erroresCampos(x)); setMensaje(mensajeError(x)) } finally { setEnviando(false) }
  }
  const copiar = async () => {
    // Sin permiso para el portapapeles queda el texto seleccionado para copiarlo a mano.
    try { await navigator.clipboard.writeText(r.url); setCopiado(true) } catch { document.getElementById('enlace-pago')?.select() }
  }

  return (
    <Modal abierto titulo="Enlace de pago de la membresía" alCerrar={alCerrar}
      pie={r ? <Boton onClick={alCerrar}>Listo</Boton> : <><Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form="form-enlace" cargando={enviando} disabled={!d.plan_id}>Generar enlace</Boton></>}>
      {r ? (
        <div className="flex flex-col gap-3 text-sm">
          <p>Envía este enlace a quien hará el pago. Podrá ver el monto y subir el voucher sin ingresar a la plataforma.</p>
          <div className="flex gap-2">
            <input id="enlace-pago" readOnly value={r.url} aria-label="Enlace de pago" onFocus={(e) => e.target.select()} className="min-w-0 flex-1 rounded-control border border-borde bg-superficie-alt px-3 py-2 text-sm" />
            <Boton variante="secundario" icono={copiado ? Check : Copy} onClick={copiar}>{copiado ? 'Copiado' : 'Copiar'}</Boton>
          </div>
          <p className="text-xs text-texto-suave">Sirve para un solo pago y vence el {fecha(r.expira_at)}. Si generas otro, este deja de funcionar. Cópialo ahora: por seguridad no se vuelve a mostrar.</p>
        </div>
      ) : (
        <form id="form-enlace" onSubmit={crear} className="flex flex-col gap-3">
          {empresas && (
            <Campo etiqueta="Empresa" error={errores.empresa_id}>
              <Selector opciones={empresas.map((e) => ({ value: `${e.tipo}-${e.id}`, label: `${e.razon_social} · ${e.plan}${e.plan_hasta ? ` hasta el ${fecha(e.plan_hasta)}` : ''}` }))} valor={empresa} alCambiar={elegirEmpresa}
                placeholder="Busca la empresa" aria-label="Empresa" menuPosition="fixed" />
            </Campo>
          )}
          <Campo etiqueta="Plan" value={d.plan_id ?? ''} disabled={!opciones.length} onChange={(e) => setD((x) => ({ ...x, plan_id: Number(e.target.value) || null }))} error={errores.plan_id}
            opciones={[{ value: '', label: 'Elige el plan' }, ...opciones.map((p) => ({ value: p.id, label: `${p.nombre} · ${precioPlan(p)}` }))]} />
          <Campo etiqueta="Meses" value={d.meses} onChange={(e) => setD((x) => ({ ...x, meses: Number(e.target.value) }))} error={errores.meses}
            opciones={meses.map((m) => ({ value: m, label: m === 1 ? '1 mes' : `${m} meses` }))} />
          {mensaje && <p className="text-sm text-peligro" role="alert">{mensaje}</p>}
        </form>
      )}
    </Modal>
  )
}
