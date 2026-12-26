import toast from 'react-hot-toast'
import * as api from '../services/membresias'
import { mensajeError } from '../utils/errores'
import useRecurso from './useRecurso'

/** Ejecuta la acción, avisa el resultado y recarga. Devuelve true si salió bien. */
const accion = (recargar) => async (fn) => {
  try { toast.success((await fn()).message); recargar(); return true } catch (e) { toast.error(mensajeError(e)); return false }
}

/** Membresías (JCB): planes, cobros, cupones y tipo de cambio (F2-5). */
export default function useMembresias() {
  const planes = useRecurso(api.listarPlanes)
  const cobros = useRecurso(api.listarCobros)
  const cupones = useRecurso(api.listarCupones)
  const tiposCambio = useRecurso(api.listarTiposCambio)
  const enCobros = accion(cobros.recargar)
  const enCupones = accion(cupones.recargar)

  return {
    planes, cobros, cupones, tiposCambio,
    guardarPlan: async (id, datos) => { const r = await api.actualizarPlan(id, datos); toast.success(r.message); planes.recargar() },
    aprobar: (id) => enCobros(() => api.aprobarCobro(id)),
    rechazar: (id, nota) => enCobros(() => api.rechazarCobro(id, nota)),
    verVoucher: (c) => api.abrirVoucher(c).catch((e) => toast.error(mensajeError(e))),
    /** Lanza el error para que el formulario muestre los errores por campo. */
    guardarCupon: async (id, datos) => { const r = await api.guardarCupon(id, datos); toast.success(r.message); cupones.recargar() },
    eliminarCupon: (id) => enCupones(() => api.eliminarCupon(id)),
    registrarTipoCambio: async (datos) => { const r = await api.registrarTipoCambio(datos); toast.success(r.message); tiposCambio.recargar() },
  }
}

/** Enlace de pago para una empresa (JCB, V10): empresas a las que se puede enviar y su creación. */
export function useEnlacesPago() {
  return { empresas: useRecurso(api.empresasConPlan), crear: api.crearEnlacePago }
}

/** Planes de membresía (solo lectura). */
export function usePlanes() {
  return useRecurso(api.listarPlanes)
}

/** Mi membresía: plan actual, pago con voucher e historial de pagos. */
export function useMiMembresia() {
  const r = useRecurso(api.miMembresia)
  return {
    ...r,
    calcular: api.calcularMembresia,
    crearEnlace: api.miEnlacePago,
    /** Lanza el error para que el formulario muestre los errores por campo. */
    pagar: async (datos) => { const x = await api.pagarMembresia(datos); toast.success(x.message); r.recargar() },
    anularPago: (id) => accion(r.recargar)(() => api.anularPago(id)),
    verVoucher: (c) => api.abrirVoucher(c).catch((e) => toast.error(mensajeError(e))),
  }
}
