import { cambiarAjustes, guardarAjustes } from '../ajustes.ts'
import { actualizar, base, transaccion } from '../base.ts'
import { miEmpresa } from '../empresas.ts'
import { contar } from '../limites.ts'
import { ErrorApi } from '../errores.ts'
import { ALERTAS, centroControl, inicioComprador, inicioFabricante, reportes } from '../paneles.ts'
import { paginaPedida } from '../paginas.ts'
import { avanzarReferido, canjear, ESTADOS_REFERIDO, invitar, miPrograma, pantallaReferidos, referido } from '../referidos.ts'
import type { Contexto, creadorDeRutas } from '../ruta.ts'
import { desde, entero, existe, fecha, hasta, lista, maximo, noAntesDe, obligatorio, texto, uno, validar } from '../validar.ts'

/** Centro de control, reportes, inicio de las empresas y programa de referidos. */
export function rutasPaneles({ privada }: ReturnType<typeof creadorDeRutas>): void {
  privada('centro-control', async ({ r }) => centroControl(await paginaPedida(r, ALERTAS)))
  privada('reportes', async ({ r }) => {
    const d = await validar(r.query, { desde: [fecha], hasta: [fecha, noAntesDe('desde')], detalle: [uno(['no'])] }, { mensajes: { 'hasta.after_or_equal': 'La fecha final no puede ser anterior a la inicial.' } })
    // E78: la pantalla pide el detalle de las órdenes solo al exportar.
    const { detalle, ...resto } = await reportes(d.desde?.slice(0, 10) ?? null, d.hasta?.slice(0, 10) ?? null)
    return d.detalle ? resto : { ...resto, detalle }
  })
  privada('inicio', async (c) => {
    if (!c.usuario.empresa) throw new ErrorApi(403, 'El inicio es para compradores y fabricantes.')
    const e = await miEmpresa(c)
    return e.tipo === 'comprador' ? inicioComprador(c.r, { ...e, id: e.id }) : inicioFabricante(c.r, { ...e, id: e.id })
  })

  privada('referidos.index', () => pantallaReferidos())
  privada('referidos.avanzar', async (c) => {
    await referido(c.id)
    const { estado } = await validar(c.r.body, { estado: [obligatorio, uno(ESTADOS_REFERIDO)] })
    return { message: `Referido «${await avanzarReferido(c, c.id, estado)}»: ${estado}.` }
  })
  /** Puntos por referido, vencimiento y puntos de cada premio. */
  privada('referidos.configurar', async (c) => {
    const premio = (id: unknown) => (/^\d{1,15}$/.test(String(id)) ? base.una('SELECT 1 FROM premios WHERE id = $1', [id]) : Promise.resolve(undefined))
    const d = await validar(c.r.body, { valores: [lista], premios: [lista], 'premios.*.id': [obligatorio, entero, existe(premio)], 'premios.*.puntos': [obligatorio, entero, desde(1), hasta(1_000_000)] }, { nombres: { 'premios.*.puntos': 'puntos del premio' } })
    const valores = Object.fromEntries(Object.entries(d.valores ?? {}).filter(([k]) => ['ref_puntos_comprador', 'ref_puntos_fabricante', 'ref_vencimiento_meses'].includes(k)))
    await transaccion(async (tx) => {
      await guardarAjustes(tx, c, 'referidos', valores)
      for (const p of Object.values(d.premios ?? {}) as { id: number; puntos: number }[]) await actualizar(tx, 'premios', Number(p.id), { puntos: Number(p.puntos) })
    })
    return { message: 'Configuración del programa guardada.' }
  })
  privada('recomendaciones.update', async (c) => {
    const { valores } = await validar(c.r.body, { valores: [obligatorio, lista] })
    await cambiarAjustes(c, 'recomendaciones', Object.fromEntries(Object.entries(valores).filter(([k]) => ['peso_categoria', 'peso_plan', 'peso_calificacion', 'peso_reciente'].includes(k))))
    return { message: 'Pesos guardados.' }
  })

  const empresa = async (c: Contexto) => {
    if (!c.usuario.empresa) throw new ErrorApi(403, 'El programa es para compradores y fabricantes.')
    const e = await miEmpresa(c)
    return { ...e, id: e.id as number }
  }
  privada('recomienda.index', async (c) => miPrograma(await empresa(c)))
  privada('recomienda.invitar', async (c) => {
    // E31: hasta 20 recomendaciones por hora y por usuario.
    if (await contar(`recomienda:${c.usuario.id}`, 3600) > 20) throw new ErrorApi(429, 'Demasiadas solicitudes. Espera un momento.')
    const e = await empresa(c)
    const d = await validar(c.r.body, { nombre: [obligatorio, texto, maximo(160)], tipo: [obligatorio, uno(['Comprador', 'Fabricante'])], contacto: [texto, maximo(160)] }, { nombres: { nombre: 'nombre de la empresa' } })
    await invitar(c, e, { nombre: d.nombre, tipo: d.tipo, contacto: d.contacto ?? null })
    c.respuesta.code(201)
    return { message: 'Recomendación enviada. Te avisaremos cuando avance.' }
  })
  privada('recomienda.canjear', async (c) => {
    const e = await empresa(c)
    const d = await validar(c.r.body, { premio_id: [obligatorio, entero] })
    return { message: await canjear(c, e, Number(d.premio_id)) }
  })
}
