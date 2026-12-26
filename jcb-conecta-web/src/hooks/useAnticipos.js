import { useCallback, useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import * as api from '../services/ordenes'
import { mensajeError } from '../utils/errores'
import useRecurso from './useRecurso'

/** ADVANCE CONTROL y Mis anticipos: lista, filtro por estado y acciones. */
export default function useAnticipos() {
  const lista = useRecurso(api.listarAnticipos)
  const [estado, setEstado] = useState('')

  const filas = useMemo(() => (lista.datos?.anticipos ?? []).filter((a) => !estado || a.estado === estado), [lista.datos, estado])

  const ejecutar = useCallback(async (fn) => {
    try {
      const r = await fn()
      toast.success(r.message)
      await lista.recargar()
      return true
    } catch (e) {
      toast.error(mensajeError(e))
      return false
    }
  }, [lista])

  return {
    lista, filas, estado, setEstado,
    registrar: (datos) => ejecutar(() => api.registrarAnticipo(datos)),
    accion: (id, accion, ordenId) => ejecutar(() => api.accionAnticipo(id, accion, { orden_id: ordenId })),
    observar: (id, motivo) => ejecutar(() => api.accionAnticipo(id, 'observar', { motivo })),
    resolverSaldo: (ordenId, accion, motivo) => ejecutar(() => api.resolverSaldo(ordenId, accion, motivo)),
    verComprobante: (a) => api.abrirComprobante(a.id, a.comprobante_nombre).catch((e) => toast.error(mensajeError(e))),
  }
}

/** Órdenes a las que se puede vincular el anticipo, con la sugerida por el comprador ya elegida. */
export function useOrdenesVinculables(anticipo) {
  const [cargadas, setCargadas] = useState(null) // { anticipo, lista }: se descartan si cambia el anticipo
  const [elegida, setElegida] = useState(null)
  useEffect(() => {
    if (!anticipo) return undefined
    let vigente = true
    api.ordenesVinculables(anticipo.id).then((l) => {
      if (!vigente) return
      setCargadas({ anticipo, lista: l })
      setElegida(l.find((o) => o.sugerida && o.cubre)?.id ?? null)
    }).catch((e) => toast.error(mensajeError(e)))
    return () => { vigente = false }
  }, [anticipo])
  return { ordenes: cargadas?.anticipo === anticipo ? cargadas.lista : null, elegida, setElegida }
}
