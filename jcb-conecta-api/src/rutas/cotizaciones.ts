import { base, transaccion, type Fila } from '../base.ts'
import { anotar } from '../bitacora.ts'
import { imagenDe, tasaImpuesto } from '../catalogo.ts'
import { aceptar, agregarAlCarrito, anular, CANTIDAD_MAXIMA, CARRITO_MAXIMO, CONDICIONES_PAGO, contraofertar, detalle, enviarCarrito, ESTADOS, filaCotizacion, INCOTERMS, itemDelCarrito, lasDe, listar, livianas, MUESTRA_ACCIONES, MUESTRA_ESTADOS, muestras,
  moverMuestra, presentarCarrito, productoPedible, propia, rechazar, recomprar, resolverContraoferta, responder, solicitar, uso } from '../cotizaciones.ts'
import { aMonto, centavos, cociente, dolares, miles, sumar } from '../dinero.ts'
import { pdfCotizacion } from '../documentos.ts'
import { calificaciones, miEmpresa, solo } from '../empresas.ts'
import { ErrorApi } from '../errores.ts'
import { dia, diaONulo } from '../fechas.ts'
import { paginaDe, paginaPedida, type Definicion } from '../paginas.ts'
import { entregarPdf } from '../pdf.ts'
import { puede } from '../permisos.ts'
import type { Contexto, creadorDeRutas } from '../ruta.ts'
import { booleano, desde, desdeHoy, entero, fecha, hasta, lista, maximo, montoMinimo, minimo, numerico, obligatorio, obligatorioSin, si, texto, uno, validar, type Regla } from '../validar.ts'

const cantidad: Regla[] = [entero, desde(1), hasta(CANTIDAD_MAXIMA)]
const VARIANTES = { variantes: [lista, maximo(200)], 'variantes.*.color': [obligatorio, texto, maximo(40)], 'variantes.*.talla': [obligatorio, texto, maximo(20)], 'variantes.*.cantidad': [obligatorio, entero, desde(0), hasta(CANTIDAD_MAXIMA)] }
const ENTREGA = { incoterm: [uno(INCOTERMS)], fecha_requerida: [fecha, desdeHoy], especificaciones: [texto, maximo(2000)] }
const FECHA_REQUERIDA = { mensajes: { 'fecha_requerida.after_or_equal': 'La fecha requerida no puede ser anterior a hoy.' }, nombres: { fecha_requerida: 'fecha requerida' } }
const itemCarrito = (nuevo: boolean): Record<string, Regla[]> => ({ cantidad: [...(nuevo ? [obligatorioSin('variantes')] : []), ...cantidad], indicaciones: [texto, maximo(1000)], solicita_muestra: [booleano], ...VARIANTES })

const LISTA: Definicion<Fila> = {
  filtros: { estado: (q) => q.estado, comprador: (q) => q.comprador, fabricante: (q) => q.fabricante },
  tarjetas: { por_responder: { prueba: (q) => q.estado === 'Solicitada' }, por_aceptar: { prueba: (q) => q.estado === 'Respondida' }, aceptadas: { prueba: (q) => q.estado === 'Aceptada' },
    cerradas: { prueba: (q) => ['Rechazada', 'Vencida', 'Anulada'].includes(q.estado) } },
  texto: (q) => [q.codigo, q.comprador, q.fabricante, q.producto, q.orden],
}

/** Cotizaciones, carrito, muestras y las relaciones comerciales de cada empresa. La misma API para JCB, el comprador y el fabricante. */
export function rutasCotizaciones({ privada }: ReturnType<typeof creadorDeRutas>): void {
  privada('cotizaciones.index', async ({ r, usuario }) => {
    const { estado } = await validar(r.query, { estado: [uno(ESTADOS)] })
    const pedido = await paginaPedida(r, LISTA)
    const pagina = pedido && paginaDe(pedido, await livianas(usuario), LISTA)
    const [filas, tasa] = await Promise.all([pagina ? lasDe(usuario, pagina.filas.map((q) => q.id)) : listar(usuario, estado ?? null), tasaImpuesto()])
    // E44: JCB con nivel «Aprobar» en Cotizaciones puede anular las que no tienen orden.
    return { estados: ESTADOS, puede_anular: !usuario.empresa && puede(usuario, 'cotizaciones', 'aprobar'), cotizaciones: filas.map((q) => filaCotizacion(r, q, usuario.empresa?.tipo === 'comprador', tasa)), ...(pagina && { lista: pagina.lista }) }
  })
  privada('cotizaciones.show', async (c) => detalle(c, await propia(c, c.id)))
  privada('cotizaciones.pdf', async (c) => {
    const q = await propia(c, c.id)
    const hoja = pdfCotizacion(await detalle(c, q))
    await transaccion((tx) => anotar(tx, c, `Descargó la cotización ${q.codigo} en PDF`, 'Cotizaciones', ['Cotizacion', q.id]))
    return entregarPdf(c.respuesta, `Cotizacion ${q.codigo}`, hoja)
  })
  privada('cotizaciones.uso', async (c) => ({ ...await uso((await miEmpresa(c, 'comprador')).id), incoterms: INCOTERMS }))
  privada('cotizaciones.store', async (c) => {
    const comprador = await miEmpresa(c, 'comprador')
    const d = await validar(c.r.body, { producto_id: [obligatorio, entero], cantidad: [obligatorioSin('variantes'), ...cantidad], indicaciones: [texto, maximo(1000)], solicita_muestra: [booleano], ...ENTREGA, ...VARIANTES }, FECHA_REQUERIDA)
    const q = await solicitar(c, comprador, await productoPedible(d.producto_id), d)
    c.respuesta.code(201)
    return { message: `Cotización ${q.codigo} enviada al fabricante.`, id: q.id }
  })
  privada('cotizaciones.responder', async (c) => {
    const q = await propia(c, c.id, 'fabricante')
    const d = await validar(c.r.body, { escalas: [obligatorio, lista, minimo(1), maximo(5)], 'escalas.*.desde': [obligatorio, entero, desde(1), hasta(CANTIDAD_MAXIMA)], 'escalas.*.precio': [obligatorio, numerico, montoMinimo, hasta(100000)],
      plazo_dias: [obligatorio, entero, desde(1), hasta(365)], validez_dias: [obligatorio, entero, desde(1), hasta(90)], condicion_pago: [obligatorio, uno(CONDICIONES_PAGO)], precio_incluye_impuesto: [obligatorio, booleano] },
    { mensajes: { 'escalas.*.precio.gt': 'Cada precio debe ser mayor que cero.' }, nombres: { plazo_dias: 'plazo de entrega', validez_dias: 'validez de la oferta', condicion_pago: 'condición de pago', precio_incluye_impuesto: 'impuesto', 'escalas.*.desde': 'cantidad desde' } })
    return { message: `Cotización enviada: ${dolares(await responder(c, q, d))} por unidad para ${miles(q.cantidad)} u.` }
  })
  privada('cotizaciones.rechazar', async (c) => { await rechazar(c, await propia(c, c.id, 'comprador')); return { message: 'Cotización rechazada.' } })
  privada('cotizaciones.anular', async (c) => {
    if (c.usuario.empresa) throw new ErrorApi(403, 'Solo JCB puede anular una cotización.')
    const q = await propia(c, c.id)
    const { motivo } = await validar(c.r.body, { motivo: [obligatorio, texto, minimo(5), maximo(500)] })
    await anular(c, q, motivo)
    return { message: `Cotización ${q.codigo} anulada.` }
  })
  privada('cotizaciones.contraoferta', async (c) => {
    const q = await propia(c, c.id, 'comprador')
    const d = await validar(c.r.body, { precio: [obligatorio, numerico, montoMinimo, hasta(100000)], comentario: [texto, maximo(255)] }, { mensajes: { 'precio.gt': 'Indica un precio válido.' }, nombres: { precio: 'precio propuesto' } })
    await contraofertar(c, q, centavos(d.precio), d.comentario ?? null)
    return { message: 'Contraoferta enviada.' }
  })
  privada('cotizaciones.contraoferta.resolver', async (c) => {
    const q = await propia(c, c.id, 'fabricante')
    const acepta = si((await validar(c.r.body, { aceptar: [obligatorio, booleano] })).aceptar)
    await resolverContraoferta(c, q, acepta)
    return { message: acepta ? 'Precio actualizado.' : 'Se mantiene el precio.' }
  })
  privada('cotizaciones.aceptar', async (c) => {
    const q = await propia(c, c.id, 'comprador')
    const { modalidad } = await validar(c.r.body, { modalidad: [obligatorio, uno(['A', 'B'])] })
    const orden = await aceptar(c, q.id, modalidad)
    return { message: `Orden ${orden} creada con modalidad ${modalidad}.`, orden }
  })

  // --- Mi carrito (D-35, V7) ---
  const comprador = async (c: Contexto) => {
    if (c.usuario.empresa?.tipo !== 'comprador') throw new ErrorApi(403, 'El carrito es solo para compradores.')
    return miEmpresa(c, 'comprador')
  }
  privada('carrito.index', async (c) => presentarCarrito(c.r, (await comprador(c)).id))
  privada('carrito.store', async (c) => {
    const e = await comprador(c)
    const d = await validar(c.r.body, { producto_id: [obligatorio, entero], ...itemCarrito(true) })
    const { id, nuevo } = await agregarAlCarrito(c, e, await productoPedible(d.producto_id), d)
    const n = await base.una('SELECT count(*) AS n FROM carrito_items WHERE comprador_id = $1', [e.id])
    if (nuevo) c.respuesta.code(201)
    return { message: nuevo ? 'Producto agregado al carrito.' : 'Actualizamos este producto en tu carrito.', id, cantidad_items: n!.n }
  })
  privada('carrito.update', async (c) => {
    const e = await comprador(c)
    const i = await itemDelCarrito(e.id, c.id)
    const d = await validar(c.r.body, itemCarrito(false))
    await agregarAlCarrito(c, e, await productoPedible(i.producto_id), { ...solo(i, ['cantidad', 'indicaciones', 'solicita_muestra']), variantes: 'cantidad' in d ? [] : i.variantes, ...d })
    return { message: 'Carrito actualizado.' }
  })
  privada('carrito.destroy', async (c) => {
    const i = await itemDelCarrito((await comprador(c)).id, c.id)
    await base.ejecutar('DELETE FROM carrito_items WHERE id = $1', [i.id])
    return { message: 'Producto quitado del carrito.' }
  })
  privada('carrito.enviar', async (c) => {
    const e = await comprador(c)
    const { items, ...comun } = await validar(c.r.body, { items: [lista, minimo(1), maximo(CARRITO_MAXIMO)], 'items.*': [entero], ...ENTREGA }, FECHA_REQUERIDA)
    const q = await enviarCarrito(c, e, items ? Object.values(items).map(Number) : null, comun)
    c.respuesta.code(201)
    return { message: q.length === 1 ? `Cotización ${q[0]!.codigo} enviada al fabricante.` : `Enviamos ${q.length} cotizaciones, una por producto.`, cotizaciones: q.map(({ id, codigo }) => ({ id, codigo })) }
  })

  // --- Muestras ---
  privada('muestras.index', async ({ r, usuario }) => {
    const filas = await muestras(usuario)
    return { resumen: Object.fromEntries(MUESTRA_ESTADOS.map((e) => [e, filas.filter((m) => m.estado === e).length])),
      muestras: filas.map((m) => ({ ...solo(m, ['id', 'codigo', 'estado', 'guia', 'nota', 'cotizacion', 'cotizacion_id', 'cotizacion_estado', 'cantidad', 'producto', 'producto_id', 'comprador', 'comprador_id', 'fabricante', 'fabricante_id']), imagen: imagenDe(r, m.imagen_id), fechas: { Solicitada: diaONulo(m.created_at), Enviada: diaONulo(m.enviada_at), Recibida: diaONulo(m.recibida_at), Resuelta: diaONulo(m.resuelta_at) } })) }
  })
  privada('muestras.accion', async (c) => {
    const [m] = await muestras(c.usuario, c.id)
    if (!m) throw new ErrorApi(404, 'La muestra no existe.')
    const d = await validar(c.r.body, { accion: [obligatorio, uno(Object.keys(MUESTRA_ACCIONES))], guia: [texto, maximo(120)], nota: [texto, maximo(500)] }, { nombres: { guia: 'courier y guía', nota: 'observación' } })
    return { message: `Muestra ${m.codigo}: ${await moverMuestra(c, m, d.accion, d.guia ?? null, d.nota ?? null)}.` }
  })

  // --- Mis proveedores y Mis clientes ---
  privada('mis-proveedores.index', async (c) => {
    const e = await miEmpresa(c, 'comprador')
    const filas = await base.filas(`SELECT o.id, o.codigo, o.producto_id, o.cantidad, o.total_comprador, o.fabricante_id, f.razon_social, f.rubro, pl.nombre AS plan, p.nombre AS producto, p.estado = 'Publicado' AND p.deleted_at IS NULL AND f.estado = 'Aprobado' AND f.deleted_at IS NULL AS visible
      FROM ordenes o JOIN fabricantes f ON f.id = o.fabricante_id JOIN planes pl ON pl.id = f.plan_id JOIN productos p ON p.id = o.producto_id WHERE o.comprador_id = $1 AND o.deleted_at IS NULL ORDER BY o.id DESC`, [e.id])
    const grupos = Map.groupBy(filas, (o) => o.fabricante_id as number)
    const notas = await calificaciones([...grupos.keys()])
    return [...grupos].map(([id, l]) => ({ id, razon_social: l[0]!.razon_social, rubro: l[0]!.rubro, plan: l[0]!.plan, calificacion: notas.get(id), ordenes: l.length, total: aMonto(sumar(l, (o) => o.total_comprador)),
      detalle: l.map((o) => ({ id: o.id, codigo: o.codigo, producto: o.producto, producto_id: o.producto_id, cantidad: o.cantidad, precio: cociente(centavos(o.total_comprador), o.cantidad * 100, 2), puede_recomprar: o.visible })) }))
  })
  privada('mis-proveedores.recompra', async (c) => {
    const q = await recomprar(c, await miEmpresa(c, 'comprador'), c.id)
    c.respuesta.code(201)
    return { message: `Cotización ${q.codigo} enviada con la misma cantidad.`, id: q.id }
  })
  privada('mis-clientes.index', async (c) => {
    const f = await miEmpresa(c, 'fabricante')
    const filas = await base.filas(`SELECT c.id, c.razon_social, c.ciudad, count(*) AS ordenes, sum(o.valor_mercaderia)::float8 AS valor, max(o.created_at) AS ultima FROM ordenes o JOIN compradores c ON c.id = o.comprador_id
      WHERE o.fabricante_id = $1 AND o.deleted_at IS NULL GROUP BY c.id ORDER BY max(o.created_at)::date DESC, min(o.id)`, [f.id])
    return filas.map(({ ultima, ...x }) => ({ ...x, ultima_orden: dia(ultima) }))
  })
}
