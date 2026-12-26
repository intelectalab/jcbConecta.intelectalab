import { useCallback } from 'react'
import toast from 'react-hot-toast'
import * as api from '../services/logistica'
import { mensajeError } from '../utils/errores'
import useListaPaginada from './useListaPaginada'
import useOperacion, { useAcciones } from './useOperacion'

/**
 * Almacén y Kardex (JCB, F2-3): saldo por orden y variante, movimientos; ingresos, salidas a despacho, ajustes y reversos
 * (los dos últimos esperan la aprobación de otra persona con nivel «Aprobar»).
 * lista trae el saldo por orden, las tarjetas, lo pendiente y los movimientos; kardex se pide aparte, solo si hace falta:
 * verKardex es la pestaña abierta y fila, la clave de la variante que la persona está viendo.
 */
export function useAlmacen(saldos, variantes, { verKardex, fila }) {
  const lista = useListaPaginada(api.obtenerAlmacen, saldos)
  const kardex = useListaPaginada(api.obtenerAlmacen, variantes, verKardex || fila ? { lista: 'kardex', ver: fila } : null)
  const { recargar } = lista
  const { recargar: recargarKardex } = kardex
  const todo = useCallback(() => Promise.all([recargar(), recargarKardex()]), [recargar, recargarKardex])
  const { ejecutar } = useAcciones(todo)
  return {
    lista, kardex, recargar: todo,
    /** Órdenes que admiten un ingreso, con sus variantes. Si falla avisa y devuelve una lista vacía. */
    ordenesPorIngresar: () => api.obtenerAlmacen({ pagina: 1, lista: 'ingreso' }).then((r) => r.ordenes).catch((e) => { toast.error(mensajeError(e)); return [] }),
    registrarIngreso: (datos) => ejecutar(() => api.registrarIngreso(datos)),
    registrarSalida: (id, datos) => ejecutar(() => api.registrarSalida(id, datos)),
    ajustar: (datos) => ejecutar(() => api.solicitarAjusteKardex(datos)),
    revertir: (id, motivo) => ejecutar(() => api.revertirMovimiento(id, motivo)),
    aprobar: (id) => ejecutar(() => api.aprobarMovimiento(id)),
    rechazar: (id, motivo) => ejecutar(() => api.rechazarMovimiento(id, motivo)),
  }
}

/** Embalaje y envío (JCB): fichas por orden, guardado y foto del embalaje. */
export function useEnvios(config) {
  const lista = useListaPaginada(api.listarEnvios, config)
  const { ejecutar, abrir } = useAcciones(lista.recargar)
  return {
    lista,
    guardar: (id, datos) => ejecutar(() => api.guardarEnvio(id, datos)),
    verFoto: (id) => abrir(() => api.abrirFotoEnvio(id)),
  }
}

/**
 * Pagos al fabricante (JCB, F2-2): lista y bandeja de pendientes, detalle por orden, solicitudes con aprobación,
 * ajustes al saldo y registro del pago con comprobante.
 * Las acciones sobre el detalle devuelven { ok, errores }; el que llama recarga el detalle si ok.
 */
export function usePagosFabricante(config) {
  const lista = useListaPaginada(api.listarPagosFabricante, config)
  const { ejecutar, abrir } = useAcciones(lista.recargar)
  return {
    lista,
    /** Detalle de pagos de la orden. Si falla avisa y devuelve null. */
    detalle: (id) => api.detallePagosFabricante(id).catch((e) => { toast.error(mensajeError(e)); return null }),
    solicitar: (id, datos) => ejecutar(() => api.solicitarPagoFabricante(id, datos)),
    aprobar: (s) => ejecutar(() => api.aprobarSolicitudPago(s)),
    rechazar: (s, motivo) => ejecutar(() => api.rechazarSolicitudPago(s, motivo)),
    pagar: (s, datos) => ejecutar(() => api.registrarPagoFabricante(s, datos)),
    proponerAjuste: (id, datos) => ejecutar(() => api.proponerAjusteFabricante(id, datos)),
    aprobarAjuste: (a) => ejecutar(() => api.aprobarAjusteFabricante(a)),
    rechazarAjuste: (a, motivo) => ejecutar(() => api.rechazarAjusteFabricante(a, motivo)),
    verComprobante: (pago, nombre) => abrir(() => api.abrirComprobantePago(pago, nombre)),
  }
}

/** Mis pagos y saldos (fabricante): lo que JCB le paga por cada orden y los comprobantes. */
export function useMisPagos() {
  const { lista, abrir } = useOperacion(api.listarMisPagos)
  return { lista, verComprobante: (pago, nombre) => abrir(() => api.abrirComprobantePago(pago, nombre)) }
}

/** Compras y trading (JCB, modalidad B): cadena de 5 pasos por orden y sus documentos. abierta: la orden que se está viendo. */
export function useTrading(config, abierta) {
  const lista = useListaPaginada(api.listarTrading, config, { ver: abierta ?? undefined })
  const { ejecutar, abrir } = useAcciones(lista.recargar)
  return {
    lista,
    /** paso: emitir, factura-fabricante, propiedad, inventario o factura-exportacion. */
    registrar: (id, paso, datos) => ejecutar(() => api.pasoTrading(id, paso, datos)),
    verDocumento: (id, tipo, nombre) => abrir(() => api.abrirDocumentoTrading(id, tipo, nombre)),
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

/** Puntos de control de la inspección (Configuración, F2-3): agregar, renombrar, activar o desactivar y ordenar. */
export function usePuntosControl() {
  const { lista, ejecutar } = useOperacion(api.listarPuntosControl)
  return {
    lista,
    agregar: (datos) => ejecutar(() => api.agregarPuntoControl(datos)),
    cambiar: (id, datos) => ejecutar(() => api.cambiarPuntoControl(id, datos)),
  }
}

/** Consolidación y exportación (JCB, F2-4): consolidados, órdenes por consolidar, documentos y tracking por tramos. */
export function useExportacion() {
  const { lista, ejecutar, abrir } = useOperacion(api.listarExportacion)
  return {
    lista,
    crear: (datos) => ejecutar(() => api.crearConsolidado(datos)),
    guardar: (id, datos) => ejecutar(() => api.guardarConsolidado(id, datos)),
    eliminar: (id) => ejecutar(() => api.eliminarConsolidado(id)),
    avanzar: (id, datos) => ejecutar(() => api.avanzarTramo(id, datos)),
    subirDocumento: (id, tipo, datos) => ejecutar(() => api.subirDocumentoExportacion(id, tipo, datos)),
    verDocumento: (id, tipo, nombre) => abrir(() => api.abrirDocumentoExportacion(id, tipo, nombre)),
  }
}

/** Seguimiento de exportación del comprador (F2-4): sus órdenes, tramo por tramo. */
export function useSeguimiento() {
  return useOperacion(api.obtenerSeguimiento).lista
}

/** Tramos del tracking por vía (Configuración, F2-4). */
export function useTramosExportacion() {
  const { lista, ejecutar } = useOperacion(api.listarTramosExportacion)
  return {
    lista,
    agregar: (datos) => ejecutar(() => api.agregarTramoExportacion(datos)),
    cambiar: (id, datos) => ejecutar(() => api.cambiarTramoExportacion(id, datos)),
  }
}
