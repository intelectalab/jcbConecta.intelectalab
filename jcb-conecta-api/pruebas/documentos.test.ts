import './variables.ts'
import assert from 'node:assert/strict'
import { after, beforeEach, test } from 'node:test'
import { PARA_DOCUMENTOS, pdfOrden } from '../src/documentos.ts'
import { hoy, paraBase, sumarDias } from '../src/fechas.ts'
import { migrar } from '../src/migrar.ts'
import { ordenes } from '../src/ordenes.ts'
import { correrTareas } from '../src/tareas.ts'
import { base, cerrarTodo, crearOrden, descargar, escenario, limpiar, OFERTA, pedir, type Escenario } from './entorno.ts'

let e: Escenario
beforeEach(async () => { await limpiar(); e = await escenario() })
after(cerrarTodo)

const esPdf = (r: Awaited<ReturnType<typeof descargar>>) => assert.deepEqual([r.estado, r.cabeceras['content-type'], r.cuerpo.subarray(0, 5).toString()], [200, 'application/pdf', '%PDF-'], r.cuerpo.toString().slice(0, 200))
const error = (r: Awaited<ReturnType<typeof descargar>>) => [r.estado, JSON.parse(r.cuerpo.toString()).message]

test('cada parte descarga solo los documentos de la orden que le corresponden', async () => {
  const o = await crearOrden(e, 'B', 6)
  const de = { proforma: 'AC', orden_compra: 'AF', constancia_entrega: 'ACF', guia_remision: 'ACF', packing_list: 'AC', factura_comercial: 'AC' }
  for (const [clave, partes] of Object.entries(de)) {
    for (const [letra, token] of [['A', e.admin], ['C', e.comprador], ['F', e.fabricante]] as const) {
      const r = await descargar(`ordenes/${o.id}/documentos/${clave}`, token)
      if (partes.includes(letra)) esPdf(r)
      else assert.deepEqual(error(r), [403, 'Este documento no está disponible para tu cuenta.'])
    }
  }
  assert.equal((await base.una("SELECT count(*) AS n FROM bitacora WHERE accion LIKE 'Descargó %'"))!.n, 14)
})

test('la factura lleva el RIF del comprador y la guía no le muestra la dirección del taller', async () => {
  const { id } = await crearOrden(e, 'B', 6)
  await base.ejecutar("UPDATE compradores SET rif = 'J-12345678-9'")
  await base.ejecutar("UPDATE fabricantes SET punto_produccion = 'Jr. Reservado 123'")
  const texto = async (clave: string, parte: Parameters<typeof pdfOrden>[2]) => {
    const [o] = await ordenes(base, 'o.id = $1', [id], [...PARA_DOCUMENTOS])
    return JSON.stringify(await pdfOrden(o!, clave, parte))
  }
  assert.match(await texto('factura_comercial', 'comprador'), /RIF J-12345678-9/)
  assert.doesNotMatch(await texto('guia_remision', 'comprador'), /Reservado/)
  assert.match(await texto('guia_remision', 'fabricante'), /Reservado/)
})

test('un documento sale solo cuando la orden llegó a su etapa', async () => {
  const o = await crearOrden(e, 'A', 1)
  esPdf(await descargar(`ordenes/${o.id}/documentos/proforma`, e.comprador))
  assert.deepEqual(error(await descargar(`ordenes/${o.id}/documentos/packing_list`, e.comprador)), [422, 'El documento se genera cuando la orden se despacha desde Gamarra.'])
  assert.deepEqual(error(await descargar(`ordenes/${o.id}/documentos/acta_recepcion`, e.admin)), [422, 'La mercadería aún no se recibe en el almacén de JCB.'])
  assert.deepEqual(error(await descargar(`ordenes/${o.id}/documentos/constructor`, e.admin)), [422, 'El documento no existe.'])
  assert.equal((await descargar('ordenes/99999/documentos/proforma', e.comprador)).estado, 404)
})

test('la cotización se descarga cuando tiene precio, y el estado de cuenta siempre', async () => {
  await pedir('POST', 'cotizaciones', { token: e.comprador, cuerpo: { producto_id: e.producto, cantidad: 200 } })
  const { id, codigo } = (await base.una('SELECT id, codigo FROM cotizaciones'))!
  assert.equal((await descargar(`cotizaciones/${id}/pdf`, e.comprador)).estado, 422)
  await pedir('POST', `cotizaciones/${id}/responder`, { token: e.fabricante, cuerpo: OFERTA })
  const r = await descargar(`cotizaciones/${id}/pdf`, e.comprador)
  esPdf(r)
  assert.equal(r.cabeceras['content-disposition'], `attachment; filename="Cotizacion ${codigo}.pdf"`)
  esPdf(await descargar('estado-cuenta/pdf', e.comprador))
  assert.equal((await descargar('estado-cuenta/pdf', e.fabricante)).estado, 403)
})

test('los formatos del registro son públicos y la carta valida los datos', async () => {
  for (const r of ['terminos', 'carta-responsabilidad', ...['carta_responsabilidad', 'referencias_fabricante', 'registro_marca', 'declaracion_cumplimiento', 'muestras_producto'].map((k) => `plantillas/${k}`)]) esPdf(await descargar(`registro/${r}`))
  assert.deepEqual(error(await descargar('registro/plantillas/ficha_ruc')), [404, 'Ese documento no tiene formato.'])
  // D-54: el comprador ya no presenta documentos.
  for (const k of ['carta_comprador', 'referencias_comprador']) assert.equal((await descargar(`registro/plantillas/${k}`)).estado, 404)
  const d = { tipo: 'fabricante', banco: 'BCP', cuenta_moneda: 'PEN', cuenta_numero: '191-0000000-0-00', sin_detracciones: '1', contacto_pais: 'Perú', contacto_tipo_documento: 'DNI', contacto_documento: '45678912', contacto_nombres: 'Ana', contacto_apellidos: 'Pérez', contacto_cargo: 'Gerente', telefono: '+58 412 1234567',
    correo: 'ana@prueba.local', razon_social: 'Compradora Única', identificador: '20999999991', ciudad: 'Lima', direccion: 'Calle 1' }
  esPdf(await descargar('registro/carta', undefined, d))
  assert.equal((await descargar('registro/carta', undefined, { ...d, correo: '' })).estado, 422)
  assert.equal((await descargar('registro/carta', undefined, { ...d, tipo: 'comprador' })).estado, 422)
  assert.equal((await base.una("SELECT count(*) AS n FROM compradores WHERE razon_social = 'Compradora Única'"))!.n, 0)
})

test('las tareas vencen lo que toca una sola vez por turno, aunque dos servidores las corran a la vez', async () => {
  await pedir('POST', 'cotizaciones', { token: e.comprador, cuerpo: { producto_id: e.producto, cantidad: 200 } })
  await base.ejecutar("UPDATE cotizaciones SET estado = 'Respondida', vence_el = $1", [sumarDias(hoy(), -1)])
  await base.ejecutar("UPDATE compradores SET plan_id = (SELECT max(id) FROM planes WHERE tipo = 'comprador'), plan_hasta = $1", [sumarDias(hoy(), -1)])
  const ahora = `${hoy()} 00:15:00`
  const r = await Promise.all([correrTareas(ahora), correrTareas(ahora)])
  assert.deepEqual(r.flat().sort(), ['cotizaciones', 'premios'])
  assert.equal((await base.una('SELECT estado FROM cotizaciones'))!.estado, 'Vencida')
  assert.equal((await base.una("SELECT count(*) AS n FROM bitacora WHERE accion LIKE '%venció sin aceptarse'"))!.n, 1)
  assert.deepEqual((await correrTareas(`${hoy()} 00:25:00`)).sort(), ['membresias', 'publicidad'])
  assert.equal((await base.una('SELECT plan_hasta FROM compradores'))!.plan_hasta, null)
  assert.deepEqual(await correrTareas(`${hoy()} 00:59:00`), [])
  assert.deepEqual(await correrTareas(`${hoy()} 01:00:00`), ['cotizaciones'])
})

test('una tarea que falla no queda anotada y se intenta otra vez', async () => {
  let veces = 0
  const tarea = [{ clave: 'prueba', cada: 'dia' as const, hacer: async () => { if (++veces === 1) throw new Error('falla de prueba') } }]
  assert.deepEqual([await correrTareas(paraBase(), tarea), await correrTareas(paraBase(), tarea), await correrTareas(paraBase(), tarea)], [[], ['prueba'], []])
})

test('la estructura de la base ya está al día y aplicarla otra vez no cambia nada', async () => {
  assert.deepEqual(await migrar(), [])
})
