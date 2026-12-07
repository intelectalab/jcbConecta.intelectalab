import toast from 'react-hot-toast'
import * as api from '../services/logistica'
import { mensajeError } from '../utils/errores'
import useOperacion from './useOperacion'

/** Almacén (JCB): saldo por orden y movimientos; registra ingresos y salidas a despacho. */
export function useAlmacen() {
  const { lista, ejecutar } = useOperacion(api.obtenerAlmacen)
  return {
    lista,
    registrarIngreso: (datos) => ejecutar(() => api.registrarIngreso(datos)),
    registrarSalida: (id, datos) => ejecutar(() => api.registrarSalida(id, datos)),
  }
}

/** Embalaje y envío (JCB): fichas por orden, guardado y foto del embalaje. */
export function useEnvios() {
  const { lista, ejecutar, abrir } = useOperacion(api.listarEnvios)
  return {
    lista,
    guardar: (id, datos) => ejecutar(() => api.guardarEnvio(id, datos)),
    verFoto: (id) => abrir(() => api.abrirFotoEnvio(id)),
  }
}

/** Pagos al fabricante (JCB): lista, detalle por orden, registro de pagos y comprobantes. */
export function usePagosFabricante() {
  const { lista, ejecutar, abrir } = useOperacion(api.listarPagosFabricante)
  return {
    lista,
    /** Detalle de pagos de la orden. Si falla avisa y devuelve null. */
    detalle: (id) => api.detallePagosFabricante(id).catch((e) => { toast.error(mensajeError(e)); return null }),
    registrar: (id, datos) => ejecutar(() => api.registrarPagoFabricante(id, datos)),
    verComprobante: (pago, nombre) => abrir(() => api.abrirComprobantePago(pago, nombre)),
  }
}

/** Estado de cuenta del comprador y su versión en PDF. */
export function useEstadoCuenta() {
  const { lista, abrir } = useOperacion(api.obtenerEstadoCuenta)
  return { lista, imprimir: () => abrir(api.abrirEstadoCuentaPdf) }
}

/** Mis clientes (fabricante). */
export function useMisClientes() {
  return useOperacion(api.listarClientes).lista
}

/** Mis proveedores (comprador) y recompra de una orden anterior. */
export function useMisProveedores() {
  const { lista, ejecutar } = useOperacion(api.listarProveedores)
  return { lista, recomprar: (orden) => ejecutar(() => api.recomprar(orden)) }
}
