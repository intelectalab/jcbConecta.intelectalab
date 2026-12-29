import { ajustes } from '../ajustes.ts'
import { conVariantes, decidirMovimiento, filasKardex, gruposKardex, indicadoresKardex, ingresar, inspeccionesDe, movimiento, movimientosRecientes, pantallaAlmacen, saldosPorOrden, type Grupo, type SaldoDeOrden, pedirAjuste, pedirReverso, puntosActivos, recibir, responsables, salir, ubicaciones, variantesPedidas } from '../almacen.ts'
import { entregar as entregarArchivo, FORMULARIO_DOCUMENTO, FORMULARIO_EXPORTACION, reglasExportacion, reglasImagen } from '../archivos.ts'
import { actualizar, base, insertar, transaccion, type Fila } from '../base.ts'
import { anotar } from '../bitacora.ts'
import { imagenDe } from '../catalogo.ts'
import { aMonto } from '../dinero.ts'
import { pdfConsolidado } from '../documentos.ts'
import { ErrorApi, errorValidacion } from '../errores.ts'
import { desdeBase } from '../fechas.ts'
import { cambiarConsolidado, consolidado, consolidadosDe, crearConsolidado, DOCUMENTOS, eliminarConsolidado, ENTREGADO, estadoEnvio, avanzarTramo, guardarEnvio, pantallaExportacion, seguimiento, subirDocumentoExportacion, VIAS } from '../exportacion.ts'
import { conFormulario } from '../formulario.ts'
import { mover } from '../listas.ts'
import { cargar, etapa, filaOrden, LOGISTICA, ordenes, type Orden, pendienteComprador, propia, saldoAlmacen, saldoPorConfirmar, fechaReal, visibles } from '../ordenes.ts'
import { paginaDe, paginaPedida, type Definicion } from '../paginas.ts'
import { entregarPdf } from '../pdf.ts'
import { puede } from '../permisos.ts'
import type { Contexto, creadorDeRutas } from '../ruta.ts'
import { booleano, desde, entero, entre, fecha, hasta, hastaHoy, lista, maximo, mayorQue, minimo, noAntesDe, noCero, numerico, obligatorio, obligatorioSin, si, texto, unico, uno, validar, type Datos, type Regla } from '../validar.ts'

const CANTIDAD = [entero, desde(1), hasta(10000000)]
const variantes = (campo: string) => ({ [campo]: [lista, maximo(200)], [`${campo}.*.color`]: [texto, maximo(40)], [`${campo}.*.talla`]: [texto, maximo(20)], [`${campo}.*.cantidad`]: [obligatorio, entero, desde(0), hasta(10000000)] })
const LINEAS = { ...variantes('lineas'), cantidad: [obligatorioSin('lineas'), ...CANTIDAD] }
const filas = (v: unknown): Fila[] | null => (v ? Object.values(v as object) : null)
const numero = (v: unknown) => (v == null ? null : Number(v))

/** Qué hay en cada ubicación y si ya puede salir: con saldo del comprador pendiente, no (E57). */
async function mapaAlmacen(r: Contexto['r'], todas: Orden[], saldos: SaldoDeOrden[]) {
  const guardadas = await cargar(base, todas.filter((o) => saldoAlmacen(o) > 0), ['anticipo'])
  const [suyos, porId] = [await consolidadosDe(guardadas.map((o) => o.id)), new Map(saldos.map((s) => [s.id, s]))]
  return guardadas.map((o) => ({ id: o.id, codigo: o.codigo, producto: o.producto, producto_id: o.producto_id, imagen: imagenDe(r, o.imagen_id), comprador: o.comprador, comprador_id: o.comprador_id, ubicacion: porId.get(o.id)?.ubicacion ?? null,
    unidades: saldoAlmacen(o), bultos: o.envio?.bultos ?? o.recepcion?.bultos ?? null, falta: aMonto(pendienteComprador(o)), por_confirmar: saldoPorConfirmar(o), consolidado: suyos.get(o.id)?.codigo ?? null, con_envio: Boolean(o.envio) }))
}

const RECEPCION: Definicion<Orden> = {
  filtros: { logistica: (o) => LOGISTICA[o.hito_actual], recepcion: (o) => o.recepcion?.estado ?? 'Sin recepción', fabricante: (o) => o.fabricante, comprador: (o) => o.comprador },
  tarjetas: { por_recibir: { prueba: (o) => o.hito_actual === 4 }, en_almacen: { prueba: (o) => o.hito_actual === 5 }, entregadas: { prueba: (o) => o.hito_actual === 6 }, con_observaciones: { prueba: (o) => o.recepcion?.estado === 'Con observaciones' } },
  texto: (o) => [o.codigo, o.fabricante, o.comprador, o.producto],
}
const SALDOS: Definicion<SaldoDeOrden> = {
  filtros: { ubicacion: (o) => o.ubicacion ?? 'Sin ubicación', envio: (o) => (o.con_envio ? 'Con ficha de envío' : 'Sin ficha de envío') },
  tarjetas: { unidades: { prueba: (o) => o.saldo > 0, suma: (o) => o.saldo }, sin_envio: { prueba: (o) => o.saldo > 0 && !o.con_envio }, sin_ingreso: { prueba: (o) => o.ingresado === 0 } },
  texto: (o) => [o.codigo, o.producto, o.ubicacion, o.lote],
}
const KARDEX: Definicion<Grupo> = {
  clave: (g) => g.clave,
  filtros: { producto: (g) => g.o.producto, orden: (g) => g.o.codigo, saldo: (g) => (g.saldo > 0 ? 'Con saldo' : 'Sin saldo') },
  texto: (g) => [g.o.codigo, g.o.producto, g.variante, g.o.recepcion?.lote, g.o.fabricante],
}
const ENVIOS: Definicion<Orden> = {
  filtros: { estado: (o) => estadoEnvio(o.envio), etapa, via: (o) => o.envio?.via || 'Sin vía', comprador: (o) => o.comprador },
  tarjetas: { sin_ficha: { prueba: (o) => !o.envio }, por_despachar: { prueba: (o) => o.hito_actual === 5 && ['Sin datos', 'Embalada'].includes(estadoEnvio(o.envio)) }, en_transito: { prueba: (o) => estadoEnvio(o.envio) === 'En tránsito' },
    entregadas: { prueba: (o) => estadoEnvio(o.envio) === 'Entregada' } },
  texto: (o) => [o.codigo, o.comprador, o.producto, o.envio?.destino, o.envio?.transportista, o.envio?.guia],
}

/** Recepción, almacén, envíos y exportación: la mercadería desde que llega a JCB hasta que la recibe el comprador. */
export function rutasLogistica({ privada }: ReturnType<typeof creadorDeRutas>): void {
  // --- Recepción e inspección
  privada('recepcion.index', async ({ r, usuario }) => {
    const pedido = await paginaPedida(r, RECEPCION)
    const [todas, a, sitios, puntos, personas] = await Promise.all([ordenes(base, `${visibles(usuario)} AND o.hito_actual >= 4`, [], ['recepcion'], 'o.id DESC', pedido ? [] : undefined), ajustes(), ubicaciones(), puntosActivos(), responsables()])
    const pagina = pedido && paginaDe(pedido, todas, RECEPCION)
    const suyas = pagina ? await cargar(base, pagina.filas, ['hitos', 'casos']) : todas
    const [pedidas, inspecciones] = await Promise.all([variantesPedidas(suyas), inspeccionesDe(suyas.flatMap((o) => o.recepcion?.id ?? []))])
    // Lo que ya hay en cada ubicación, para elegir dónde guardar.
    const guardado = (await saldosPorOrden(await cargar(base, todas.filter((o) => o.hito_actual === 5), ['movimientos']))).filter((o) => o.saldo > 0).map((o) => ({ ubicacion: o.ubicacion, unidades: o.saldo }))
    const enHito = (n: number) => todas.filter((o) => o.hito_actual === n).length
    return {
      indicadores: { por_recibir: enHito(4), en_almacen: enHito(5), entregadas: enHito(6), con_observaciones: todas.filter((o) => o.recepcion?.estado === 'Con observaciones').length },
      estados: ['Conforme', 'Con observaciones'], ubicaciones: sitios, guardado, puntos_control: puntos, responsables: personas,
      ...(pagina && { lista: pagina.lista }),
      ordenes: suyas.map((o) => ({ ...filaOrden(r, o, null, a), logistica: LOGISTICA[o.hito_actual], despacho: fechaReal(o, 4),
        recepcion: o.recepcion ? { lote: o.recepcion.lote, fecha: desdeBase(o.recepcion.fecha), bultos: o.recepcion.bultos, peso_kg: o.recepcion.peso_kg, estado: o.recepcion.estado, observaciones: o.recepcion.observaciones } : null,
        inspeccion: inspecciones.get(o.recepcion?.id) ?? null, variantes: pedidas.get(o.id), puede_recibir: o.hito_actual === 4, puede_entregar: o.hito_actual === 5 && puede(usuario, 'ordenes') })),
    }
  })
  privada('recepcion.store', async (c) => {
    const o = await propia(c, c.id)
    const d = await validar(c.r.body, { fecha: [obligatorio, fecha, hastaHoy], bultos: [obligatorio, entero, desde(1), hasta(100000)], peso_kg: [obligatorio, numerico, mayorQue(0), hasta(1000000)], observaciones: [texto, maximo(1000)], ubicacion_id: [obligatorio, entero], responsable_id: [entero],
      unidades: [obligatorioSin('variantes'), entero, desde(1), hasta(o.cantidad)], ...variantes('variantes'), puntos: [lista, maximo(50)], 'puntos.*.punto_control_id': [obligatorio, entero], 'puntos.*.conforme': [obligatorio, booleano], 'puntos.*.nota': [texto, maximo(300)] },
    { mensajes: { 'fecha.before_or_equal': 'La fecha de recepción no puede ser futura.', 'unidades.max': `No se pueden recibir más de las ${o.cantidad} unidades de la orden.`, 'unidades.required_without': 'Indica las unidades recibidas.' },
      nombres: { peso_kg: 'peso', fecha: 'fecha de recepción', unidades: 'unidades recibidas', ubicacion_id: 'ubicación' } })
    const r = await recibir(c, o.id, { fecha: d.fecha, bultos: Number(d.bultos), peso_kg: d.peso_kg, observaciones: d.observaciones ?? null, ubicacion: Number(d.ubicacion_id), responsable: numero(d.responsable_id), unidades: numero(d.unidades), variantes: filas(d.variantes), puntos: filas(d.puntos) ?? [] })
    c.respuesta.code(201)
    return { message: `Recepción de ${r.orden} registrada (lote ${r.lote}, ${r.estado}).` }
  })

  // --- Almacén y Kardex
  privada('almacen.index', async ({ r, usuario }) => {
    // Por páginas, la pantalla pide cada pestaña aparte: saldo (con las tarjetas y lo pendiente), kardex o ingreso (las órdenes que lo admiten).
    const porPaginas = (r.query as Fila).pagina !== undefined
    const cual = porPaginas ? (await validar(r.query, { lista: [uno(['saldo', 'kardex', 'ingreso'])] })).lista ?? 'saldo' : null
    const pedido = porPaginas ? await (cual === 'kardex' ? paginaPedida(r, KARDEX) : paginaPedida(r, SALDOS)) : null
    const [todas, sitios] = await Promise.all([ordenes(base, `${visibles(usuario)} AND (EXISTS (SELECT 1 FROM recepciones x WHERE x.orden_id = o.id AND x.deleted_at IS NULL) OR EXISTS (SELECT 1 FROM almacen_movimientos m WHERE m.orden_id = o.id AND m.deleted_at IS NULL))`, [], ['movimientos', 'recepcion', 'envio', 'nacional'], 'o.id DESC', []), ubicaciones()])
    const comun = { ubicaciones: sitios, puede_editar: puede(usuario, 'almacen', 'editar'), puede_aprobar: puede(usuario, 'almacen', 'aprobar') }
    if (!pedido) return { ...await pantallaAlmacen(usuario, todas), ...comun }
    if (cual === 'kardex') {
      const p = paginaDe(pedido, gruposKardex(todas), KARDEX)
      const [kardex, elegida] = await Promise.all([filasKardex(usuario, p.filas), p.elegida ? filasKardex(usuario, [p.elegida]) : []])
      return { ...comun, kardex, lista: p.lista, elegida: elegida[0] ?? null }
    }
    const saldos = await saldosPorOrden(todas)
    const ingresables = saldos.filter((o) => o.puede_ingresar)
    if (cual === 'ingreso') return { ...comun, ordenes: await conVariantes(ingresables, todas) }
    const grupos = gruposKardex(todas)
    const p = paginaDe(pedido, saldos, SALDOS)
    const [suyas, porAprobar, movimientos] = await Promise.all([conVariantes(p.filas, todas), filasKardex(usuario, grupos.filter((g) => g.por_aprobar > 0)), movimientosRecientes(todas)])
    return { ...comun, indicadores: { ...indicadoresKardex(todas, grupos), con_valor: grupos.some((g) => g.valor !== null) }, ordenes: suyas, mapa: await mapaAlmacen(r, todas, saldos), lista: p.lista, por_aprobar: porAprobar, movimientos, admite_ingresos: ingresables.length > 0 }
  })
  privada('almacen.ingreso', async (c) => {
    const d = await validar(c.r.body, { ...variantes('lineas'), orden_id: [obligatorio, entero], cantidad: LINEAS.cantidad, ubicacion_id: [obligatorio, entero], detalle: [texto, maximo(255)] }, { nombres: { orden_id: 'orden', ubicacion_id: 'ubicación', cantidad: 'unidades' } })
    const o = await propia(c, Number(d.orden_id))
    const codigos = await ingresar(c, o.id, { lineas: filas(d.lineas), total: numero(d.cantidad), ubicacion: Number(d.ubicacion_id), detalle: d.detalle ?? null })
    c.respuesta.code(201)
    return { message: `Ingreso ${codigos.join(', ')} registrado.` }
  })
  privada('almacen.salida', async (c) => {
    await propia(c, c.id)
    const d = await validar(c.r.body, { ...LINEAS, detalle: [texto, maximo(255)] }, { nombres: { cantidad: 'unidades a despachar' } })
    const codigos = await salir(c, c.id, { lineas: filas(d.lineas), total: numero(d.cantidad), detalle: d.detalle ?? null })
    c.respuesta.code(201)
    return { message: `Salida ${codigos.join(', ')} registrada.` }
  })
  privada('almacen.ajuste', async (c) => {
    const d = await validar(c.r.body, { orden_id: [obligatorio, entero], color: [texto, maximo(40)], talla: [texto, maximo(20)], cantidad: [obligatorio, entero, entre(-10000000, 10000000), noCero], motivo: [obligatorio, texto, minimo(5), maximo(255)] },
      { mensajes: { 'cantidad.not_in': 'Indica una cantidad distinta de cero: positiva si entra, negativa si sale.' }, nombres: { orden_id: 'orden' } })
    const o = await propia(c, Number(d.orden_id))
    const codigo = await pedirAjuste(c, o.id, { color: d.color ?? null, talla: d.talla ?? null, cantidad: Number(d.cantidad), motivo: d.motivo })
    c.respuesta.code(201)
    return { message: `Ajuste ${codigo} enviado a aprobación.` }
  })
  const suyo = async (c: Contexto) => { const m = await movimiento(c.id); await propia(c, m.orden_id); return m }
  privada('almacen.revertir', async (c) => {
    const d = await validar(c.r.body, { motivo: [obligatorio, texto, minimo(5), maximo(255)] })
    const codigo = await pedirReverso(c, await suyo(c), d.motivo)
    c.respuesta.code(201)
    return { message: `Reverso ${codigo} enviado a aprobación.` }
  })
  privada('almacen.aprobar', async (c) => {
    const m = await suyo(c)
    await decidirMovimiento(c, m, null)
    return { message: `${m.codigo} aprobado y aplicado en el Kardex.` }
  })
  privada('almacen.rechazar', async (c) => {
    const d = await validar(c.r.body, { motivo: [obligatorio, texto, maximo(300)] })
    const m = await suyo(c)
    await decidirMovimiento(c, m, d.motivo)
    return { message: `${m.codigo} rechazado.` }
  })

  // --- Embalaje y envío
  privada('envios.index', async ({ r, usuario }) => {
    const pedido = await paginaPedida(r, ENVIOS)
    const lista = await ordenes(base, `${visibles(usuario)} AND o.cancelada_at IS NULL AND o.hito_actual >= 3`, [], ['envio'], 'o.id DESC', [])
    const pagina = pedido && paginaDe(pedido, lista, ENVIOS)
    const todas = await cargar(base, pagina ? pagina.filas : lista, ['movimientos'])
    const suyos = await consolidadosDe(todas.map((o) => o.id))
    return { vias: VIAS, ...(pagina && { lista: pagina.lista }), ordenes: todas.map((o) => ({ id: o.id, codigo: o.codigo, imagen: imagenDe(r, o.imagen_id), comprador: o.comprador, comprador_id: o.comprador_id, ciudad: o.ciudad, producto: o.producto, producto_id: o.producto_id, cantidad: o.cantidad, hito: o.hito_actual, etapa: etapa(o), saldo_almacen: saldoAlmacen(o),
      estado: estadoEnvio(o.envio), consolidado: suyos.get(o.id)?.codigo ?? null, envio: o.envio ? ficha(o.envio) : null })) }
  })
  privada('envios.guardar', async (c) => {
    await propia(c, c.id)
    const r = await conFormulario(c.r, FORMULARIO_DOCUMENTO, async (cuerpo) => {
      const { foto, ...d } = await validar(cuerpo, { bultos: [entero, desde(1), hasta(100000)], peso_kg: [numerico, mayorQue(0), hasta(1000000)], dimensiones: [texto, maximo(60)], observaciones: [texto, maximo(1000)], foto: reglasImagen, consignatario: [texto, maximo(160)], destino: [texto, maximo(160)], ruta: [texto, maximo(200)],
        via: [uno(VIAS)], transportista: [texto, maximo(160)], guia: [texto, maximo(80)], fecha_salida: [fecha, hastaHoy], fecha_entrega: [fecha, noAntesDe('fecha_salida'), hastaHoy] },
      { mensajes: { 'fecha_salida.before_or_equal': 'La fecha de salida no puede ser futura.', 'fecha_entrega.before_or_equal': 'La fecha de entrega no puede ser futura.', 'fecha_entrega.after_or_equal': 'La entrega no puede ser anterior a la salida.' },
        nombres: { ...NOMBRES_ENVIO, fecha_salida: 'fecha de salida', fecha_entrega: 'fecha de entrega' } })
      // Para salir o entregar se exige la ficha completa.
      if (d.fecha_salida) await validar(d, Object.fromEntries(['consignatario', 'destino', 'via', 'transportista', 'guia', 'bultos', 'peso_kg'].map((k) => [k, [obligatorio]])), { nombres: NOMBRES_ENVIO })
      return guardarEnvio(c, c.id, d, foto ?? undefined)
    })
    return { message: r.entregada ? `Entrega registrada: ${r.codigo} pasa a «Entregado al comprador».` : 'Embalaje y envío guardados.' }
  })
  privada('envios.foto', async (c) => {
    const e = (await propia(c, c.id, ['envio'])).envio
    if (!e?.foto_ruta) throw new ErrorApi(404, 'El envío no tiene foto.')
    return entregarArchivo(c.r, c.respuesta, e.foto_ruta, e.foto_mime)
  })

  // --- Consolidación y exportación. El packing list lo genera CONECTA; los demás documentos se suben.
  const DATOS = { bultos: [entero, desde(1), hasta(100000)], peso_kg: [numerico, mayorQue(0), hasta(1000000)], volumen_m3: [numerico, mayorQue(0), hasta(100000)], transportista: [texto, maximo(160)], guia: [texto, maximo(80)], observaciones: [texto, maximo(1000)] }
  const IDS = [lista, minimo(1), maximo(200)]
  const tipos = Object.keys(DOCUMENTOS)
  const de = (claves: string[]) => ({ formas: { tipo: `^(?:${claves.join('|')})$` } })
  privada('exportacion.index', async ({ r, usuario }) => ({ puede_editar: puede(usuario, 'exportacion', 'editar'), ...await pantallaExportacion(r) }))
  privada('exportacion.store', async (c) => {
    const { ordenes: ids, ...d } = await validar(c.r.body, { ...DATOS, via: [obligatorio, uno(VIAS)], destino: [obligatorio, texto, maximo(160)], ordenes: [obligatorio, ...IDS], 'ordenes.*': [entero] }, { mensajes: { 'ordenes.required': 'Selecciona al menos una orden.' }, nombres: { via: 'vía' } })
    const k = await crearConsolidado(c, d, filas(ids)!.map(Number))
    c.respuesta.code(201)
    return { message: `Consolidado ${k.codigo} creado con ${k.ordenes} orden(es).`, id: k.id }
  })
  privada('exportacion.update', async (c) => {
    const { ordenes: ids, ...d } = await validar(c.r.body, { ...DATOS, ordenes: IDS, 'ordenes.*': [entero] })
    return { message: `Consolidado ${await cambiarConsolidado(c, c.id, d, filas(ids)?.map(Number))} guardado.` }
  })
  privada('exportacion.destroy', async (c) => ({ message: `Consolidado ${await eliminarConsolidado(c, c.id)} eliminado: sus órdenes quedan libres para consolidar.` }))
  privada('exportacion.avanzar', async (c) => {
    const d = await validar(c.r.body, { tramo: [obligatorio, entero, desde(1)], fecha: [obligatorio, fecha, hastaHoy], nota: [texto, maximo(300)] }, { mensajes: { 'fecha.before_or_equal': 'La fecha no puede ser futura.' } })
    return { message: await avanzarTramo(c, c.id, Number(d.tramo), d.fecha, d.nota ?? null) }
  })
  privada('exportacion.documento.subir', async (c) => {
    const tipo = c.ids[1]!
    await conFormulario(c.r, FORMULARIO_EXPORTACION, async (cuerpo) => {
      const d = await validar(cuerpo, { archivo: [obligatorio, ...reglasExportacion], numero: [texto, maximo(80)], fecha: [fecha] }, { mensajes: { 'archivo.mimes': 'Sube un PDF o una imagen (JPG o PNG).' } })
      await subirDocumentoExportacion(c, c.id, tipo, d.archivo, d.numero ?? null, d.fecha ?? null)
    })
    return { message: `${DOCUMENTOS[tipo]} cargado.` }
  }, de(tipos.filter((t) => t !== 'packing_list')))
  privada('exportacion.documento', async (c) => {
    const { r, respuesta, id, ids } = c
    const k = await consolidado(id)
    if (ids[1] === 'packing_list') {
      const hoja = await pdfConsolidado(k, await ordenes(base, 'o.id IN (SELECT orden_id FROM consolidado_orden WHERE consolidado_id = $1)', [id], ['envio'], 'o.id'))
      await transaccion((tx) => anotar(tx, c, `Descargó el packing list del consolidado ${k.codigo}`, 'Exportación', ['Consolidado', id]))
      return entregarPdf(respuesta, `Packing list ${k.codigo}`, hoja)
    }
    const d = await base.una('SELECT * FROM documentos_exportacion WHERE consolidado_id = $1 AND tipo = $2', [id, ids[1]])
    if (!d) throw new ErrorApi(404, 'El documento aún no se carga.')
    return entregarArchivo(r, respuesta, d.ruta, d.mime, { nombre: d.nombre })
  }, de(tipos))
  privada('seguimiento.index', async ({ r, usuario: u }) => ({ ordenes: u.empresa?.tipo === 'comprador' ? await seguimiento(r, u.empresa.id) : [] }))

  // --- Tramos del tracking por vía y puntos de control, en Configuración. No se borran: se desactivan.
  privada('tramos-exportacion.index', async () => {
    const todos = await base.filas('SELECT id, via, nombre, activo, orden FROM tramos_exportacion ORDER BY orden, id')
    return { final: ENTREGADO, vias: VIAS.map((via) => ({ via, tramos: todos.filter((t) => t.via === via) })) }
  })
  const noFinal: Regla = (v) => (v === ENTREGADO ? { clave: 'not_in' } : null)
  const TRAMO = { mensajes: { 'nombre.unique': 'Esa vía ya tiene un tramo con ese nombre.', 'nombre.not_in': '«Entregado al comprador» ya es el último tramo de toda vía.' } }
  privada('tramos-exportacion.store', async (c) => {
    const d = await validar(c.r.body, { via: [obligatorio, uno(VIAS)], nombre: [obligatorio, texto, maximo(120), noFinal, unico((v) => base.una('SELECT 1 FROM tramos_exportacion WHERE nombre = $1 AND via = $2', [v, String((c.r.body as Datos)?.via ?? '')]))] }, TRAMO)
    const id = await transaccion(async (tx) => {
      const nuevo = await insertar(tx, 'tramos_exportacion', { via: d.via, nombre: d.nombre, activo: true, orden: (await tx.una('SELECT COALESCE(max(orden), 0) + 1 AS n FROM tramos_exportacion WHERE via = $1', [d.via]))!.n })
      await anotar(tx, c, `Agregó el tramo «${d.nombre}» a la vía ${d.via}`, 'Configuración', ['TramoExportacion', nuevo])
      return nuevo
    })
    c.respuesta.code(201)
    return { message: 'Tramo agregado.', id }
  })
  privada('tramos-exportacion.update', async (c) => {
    const t = await deLista('tramos_exportacion', c.id)
    const { mover: direccion, ...d } = await validar(c.r.body, cambiosDeLista(c, [noFinal], (v) => base.una('SELECT 1 FROM tramos_exportacion WHERE nombre = $1 AND via = $2 AND id <> $3', [v, t.via, t.id])), TRAMO)
    await transaccion(async (tx) => {
      if (d.activo !== undefined && !si(d.activo) && !(await tx.una('SELECT 1 FROM tramos_exportacion WHERE via = $1 AND activo AND id <> $2 LIMIT 1', [t.via, t.id]))) throw errorValidacion({ activo: 'Cada vía necesita al menos un tramo activo antes de la entrega.' })
      if (direccion) await mover(tx, 'tramos_exportacion', t.id, direccion, 'via = $1', [t.via])
      if (Object.keys(d).length) await actualizar(tx, 'tramos_exportacion', t.id, { ...d, activo: d.activo === undefined ? undefined : si(d.activo) })
      await anotar(tx, c, `Modificó el tramo «${d.nombre ?? t.nombre}» de la vía ${t.via}`, 'Configuración', ['TramoExportacion', t.id])
    })
    return { message: 'Tramo actualizado.' }
  })
  privada('puntos-control.index', () => base.filas('SELECT id, nombre, descripcion, activo, orden FROM puntos_control ORDER BY orden, id'))
  const PUNTO = { mensajes: { 'nombre.unique': 'Ya hay un punto de control con ese nombre.' } }
  privada('puntos-control.store', async (c) => {
    const d = await validar(c.r.body, { nombre: [obligatorio, texto, maximo(80), unico((v) => base.una('SELECT 1 FROM puntos_control WHERE nombre = $1', [v]))], descripcion: [texto, maximo(200)] }, PUNTO)
    const id = await transaccion(async (tx) => {
      const nuevo = await insertar(tx, 'puntos_control', { ...d, activo: true, orden: (await tx.una('SELECT COALESCE(max(orden), 0) + 1 AS n FROM puntos_control'))!.n })
      await anotar(tx, c, `Agregó el punto de control «${d.nombre}»`, 'Configuración', ['PuntoControl', nuevo])
      return nuevo
    })
    c.respuesta.code(201)
    return { message: 'Punto de control agregado.', id }
  })
  privada('puntos-control.update', async (c) => {
    const p = await deLista('puntos_control', c.id)
    const { mover: direccion, ...d } = await validar(c.r.body, { ...cambiosDeLista(c, [], (v) => base.una('SELECT 1 FROM puntos_control WHERE nombre = $1 AND id <> $2', [v, p.id]), 80), descripcion: [texto, maximo(200)] }, PUNTO)
    await transaccion(async (tx) => {
      if (d.activo !== undefined && !si(d.activo) && !(await tx.una('SELECT 1 FROM puntos_control WHERE activo AND id <> $1 LIMIT 1', [p.id]))) throw errorValidacion({ activo: 'Debe quedar al menos un punto de control activo.' })
      if (direccion) await mover(tx, 'puntos_control', p.id, direccion)
      if (Object.keys(d).length) await actualizar(tx, 'puntos_control', p.id, { ...d, activo: d.activo === undefined ? undefined : si(d.activo) })
      await anotar(tx, c, `${d.activo === undefined ? 'Modificó' : si(d.activo) ? 'Activó' : 'Desactivó'} el punto de control «${d.nombre ?? p.nombre}»`, 'Configuración', ['PuntoControl', p.id])
    })
    return { message: 'Punto de control actualizado.' }
  })
}

const NOMBRES_ENVIO = { peso_kg: 'peso total', via: 'modalidad de transporte', guia: 'número de guía' }
const ficha = (e: Fila) => ({ ...Object.fromEntries(['bultos', 'peso_kg', 'dimensiones', 'observaciones', 'consignatario', 'destino', 'ruta', 'via', 'transportista', 'guia', 'fecha_salida', 'fecha_entrega'].map((k) => [k, e[k]])), foto: e.foto_ruta !== null })
async function deLista(tabla: 'tramos_exportacion' | 'puntos_control', id: number): Promise<Fila> {
  const x = await base.una(`SELECT * FROM ${tabla} WHERE id = $1`, [id])
  if (!x) throw new ErrorApi(404, 'El registro no existe.')
  return x
}
/** Cambios de un registro de una lista: el nombre es obligatorio solo si llega. */
const cambiosDeLista = (c: Contexto, propias: Regla[], repetido: (v: string) => Promise<unknown>, largo = 120): Record<string, Regla[]> =>
  ({ nombre: [...('nombre' in ((c.r.body as Datos) ?? {}) ? [obligatorio] : []), texto, maximo(largo), ...propias, unico(repetido)], activo: [booleano], mover: [uno(['arriba', 'abajo'])] })
