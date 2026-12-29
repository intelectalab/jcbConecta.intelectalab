import { accionesDe, ACCIONES_ANTICIPO, anticipo, anticiposLivianos, cubre, estadoCuenta, ESTADOS_ANTICIPO, indicadoresAnticipos, listarAnticipos, moverAnticipo, registrarAnticipo, sinPago, vinculables } from '../anticipos.ts'
import { entregar, FORMULARIO_DOCUMENTO, reglasDocumento, reglasPdf } from '../archivos.ts'
import { base, type Fila } from '../base.ts'
import { imagenDe } from '../catalogo.ts'
import { aMonto, centavos, sumar } from '../dinero.ts'
import { CUENTA, miEmpresa, solo } from '../empresas.ts'
import { pdfEstadoCuenta } from '../documentos.ts'
import { paginaDe, paginaPedida, type Definicion } from '../paginas.ts'
import { entregarPdf } from '../pdf.ts'
import { ErrorApi } from '../errores.ts'
import { dia, diaONulo } from '../fechas.ts'
import { conFormulario } from '../formulario.ts'
import { ajustesAprobados, anticipoSugerido, etapa, motivoNoPuedeSaldo, ordenes, pagadoFabricante, pendienteComprador, porcentajeAnticipo, propia, saldoFabricante, saldoPorConfirmar, SOLICITUD_PENDIENTE, totalFabricante, visibles, type Orden } from '../ordenes.ts'
import { aprobarAjuste, aprobarSolicitud, CONCEPTOS, enCamino, estadoPago, filaPago, indicadoresPagos, MOTIVOS_AJUSTE, PARA_PAGAR, proponerAjuste, rechazar, registrarPago, solicitarPago } from '../pagos.ts'
import { puede } from '../permisos.ts'
import type { Contexto, creadorDeRutas } from '../ruta.ts'
import { emitir, enTrading, facturaExportacion, facturaFabricante, inventario, ordenTrading, PASOS, propiedad, resumenTrading } from '../trading.ts'
import type { Usuario } from '../usuario.ts'
import { entero, entre, fecha, hasta, hastaHoy, maximo, montoMinimo, noCero, numerico, obligatorio, obligatorioCuando, texto, uno, validar } from '../validar.ts'

const DOCUMENTOS: Record<string, string[]> = {
  A: ['Contrato de intermediación', 'Factura del fabricante al comprador', 'Detalle de comisión y servicios de JCB'],
  B: ['Factura del fabricante a JCB', 'Factura de exportación de JCB al comprador', 'Registro de compra, costo y venta'],
}
const COMPROBANTE = { 'comprobante.mimes': 'El comprobante debe ser PDF o imagen (JPG, PNG o WEBP).' }

const enEstado = (...estados: string[]) => (a: Fila) => estados.includes(a.estado)
const montoDe = (a: Fila) => Number(a.monto)
const ANTICIPOS: Definicion<Fila> = {
  clave: (a) => a.id,
  filtros: { estado: (a) => a.estado, comprador: (a) => a.comprador, orden: (a) => (a.orden ? 'con' : 'sin'), mes: (a) => a.fecha_pago?.slice(0, 7) },
  tarjetas: { por_verificar: { prueba: enEstado('Pendiente', 'En verificación'), suma: montoDe }, por_verificar_n: { prueba: enEstado('Pendiente', 'En verificación') }, disponibles: { prueba: enEstado('Confirmado'), suma: montoDe },
    comprometidos: { prueba: enEstado('Comprometido'), suma: montoDe }, aplicados: { prueba: enEstado('Aplicado'), suma: montoDe } },
  texto: (a) => [a.codigo, a.comprador, a.referencia, a.orden, a.orden_sugerida],
}
const porPagar = ({ o }: { o: Orden }) => aMonto(sumar(o.solicitudes!.filter((s) => s.estado === 'Aprobado'), (s) => s.monto))
const PAGOS: Definicion<ReturnType<typeof filaPago> & { o: Orden }> = {
  filtros: { fabricante: (f) => f.fabricante, modalidad: (f) => f.modalidad, estado_pago: (f) => f.estado_pago, etapa: (f) => f.etapa },
  tarjetas: { por_aprobar: { prueba: ({ o }) => [...o.solicitudes!, ...o.ajustes!].some((x) => x.estado === 'Solicitado') }, por_pagar: { prueba: (f) => porPagar(f) > 0, suma: porPagar }, saldo: { prueba: (f) => f.saldo > 0, suma: (f) => f.saldo },
    con_saldo: { prueba: (f) => f.saldo > 0 }, pagado: { prueba: (f) => f.pagado > 0, suma: (f) => f.pagado } },
  texto: (f) => [f.codigo, f.fabricante, f.etapa],
}
type Cadena = Awaited<ReturnType<typeof resumenTrading>>[number]
const TRADING: Definicion<Cadena> = {
  clave: (o) => o.id,
  filtros: { siguiente: (o) => o.siguiente ?? (o.cancelada ? 'Cancelada' : 'Completa'), comprador: (o) => o.comprador, fabricante: (o) => o.fabricante, duenio: (o) => o.duenio },
  tarjetas: { sin_orden: { prueba: (o) => !o.cancelada && o.pasos_hechos === 0 }, en_curso: { prueba: (o) => !o.cancelada && o.pasos_hechos > 0 && o.pasos_hechos < PASOS.length }, completas: { prueba: (o) => o.pasos_hechos === PASOS.length },
    margen: { prueba: (o) => !o.cancelada, suma: (o) => o.margen } },
  texto: (o) => [o.codigo, o.comprador, o.fabricante, o.orden_nacional, o.factura_exportacion?.numero],
}

/** Dinero de las órdenes: anticipos, estado de cuenta, pagos al fabricante y la cadena de compras y trading. */
export function rutasPagos({ privada }: ReturnType<typeof creadorDeRutas>): void {
  // --- ADVANCE CONTROL (JCB) y Mis anticipos (comprador)
  privada('anticipos.index', async ({ r, usuario }) => {
    const comprador = usuario.empresa?.tipo === 'comprador' ? usuario.empresa.id : null
    const pedido = await paginaPedida(r, ANTICIPOS)
    const [lista, saldos, pendientes, abiertas] = await Promise.all([pedido ? anticiposLivianos(comprador) : listarAnticipos(comprador),
      comprador ? null : base.filas(`SELECT o.*, c.razon_social AS comprador, u.name AS registro FROM ordenes o JOIN compradores c ON c.id = o.comprador_id LEFT JOIN users u ON u.id = o.saldo_registrado_por AND u.deleted_at IS NULL
        WHERE o.deleted_at IS NULL AND o.cancelada_at IS NULL AND o.saldo_registrado_at IS NOT NULL AND o.saldo_pagado_at IS NULL ORDER BY o.saldo_registrado_at, o.id`),
      comprador ? sinPago(comprador) : null, comprador ? ordenes(base, 'o.comprador_id = $1 AND o.cancelada_at IS NULL AND o.hito_actual >= 1 AND o.saldo_pagado_at IS NULL', [comprador], [], 'o.hito_actual DESC, o.id') : null])
    const pagina = pedido && paginaDe(pedido, lista, ANTICIPOS)
    const elegida = pagina ? pagina.elegida : null
    const filas = pagina ? await listarAnticipos(comprador, [...new Set([...pagina.filas, ...(elegida ? [elegida] : [])].map((a) => a.id))]) : lista
    // La orden de cada pago, con el anticipo que pide su condición de pago, para comparar los montos.
    const suyas = new Map((await base.filas(`SELECT o.id, o.condicion_pago, o.total_comprador, o.producto_id, p.nombre AS producto, (SELECT i.id FROM producto_imagenes i WHERE i.producto_id = p.id AND i.deleted_at IS NULL ORDER BY i.orden, i.id LIMIT 1) AS imagen_id
      FROM ordenes o JOIN productos p ON p.id = o.producto_id WHERE o.id = ANY($1) AND o.deleted_at IS NULL`, [filas.map((a) => a.orden_id ?? a.orden_sugerida_id).filter(Boolean)])).map((o) => [o.id, { producto: o.producto, producto_id: o.producto_id, imagen: imagenDe(r, o.imagen_id), acordado: aMonto(anticipoSugerido(o)), total_orden: Number(o.total_comprador) }]))
    const presentar = (a: Fila) => (({ ...solo(a, ['id', 'codigo', 'comprador', 'comprador_id', 'moneda', 'referencia', 'fecha_pago', 'estado', 'orden', 'orden_id', 'orden_sugerida', 'orden_sugerida_id', 'comprobante_nombre', 'motivo_observacion']),
        ...(suyas.get(a.orden_id ?? a.orden_sugerida_id) ?? { producto: null, producto_id: null, imagen: null, acordado: null, total_orden: null }),
        monto: Number(a.monto), comprobante: a.comprobante_ruta !== null, comprobante_mime: a.comprobante_mime, acciones: comprador ? {} : accionesDe(a, usuario), fecha: a.created_at,
        // Quién revisó el pago lo ve solo JCB.
        verificado_por: comprador ? null : a.verificador, confirmado_por: comprador ? null : a.confirmador }))
    return {
      ...(pagina && { lista: pagina.lista }), estados: ESTADOS_ANTICIPO, indicadores: indicadoresAnticipos(lista),
      ...(pagina && { elegida: elegida ? presentar(filas.find((a) => a.id === elegida.id)!) : null }),
      anticipos: (pagina ? filas.filter((a) => pagina.filas.some((x) => x.id === a.id)) : filas).map(presentar),
      // D-34: pagos del saldo que otra persona debe confirmar.
      saldos_por_confirmar: saldos?.map((o) => ({ id: o.id, codigo: o.codigo, comprador: o.comprador, comprador_id: o.comprador_id, monto: Number(o.saldo_monto), referencia: o.saldo_referencia, fecha: o.saldo_registrado_at, registrado_por: o.registro, motivo_no_puede: motivoNoPuedeSaldo(o, 'confirmar', usuario) })) ?? null,
      // El comprador elige a qué orden corresponde el pago; el monto se sugiere según la condición de pago.
      ordenes_pendientes: pendientes?.map((o) => ({ id: o.id, codigo: o.codigo, producto: o.producto, producto_id: o.producto_id, imagen: imagenDe(r, o.imagen_id), total: Number(o.total_comprador), sugerido: aMonto(anticipoSugerido(o)), porcentaje: porcentajeAnticipo(o) })) ?? null,
      // Lo que falta de las órdenes con el anticipo confirmado. Toca pagarlo desde el despacho; lo registra JCB (D-34).
      saldos_por_pagar: abiertas?.filter((o) => pendienteComprador(o) > 0).map((o) => ({ id: o.id, codigo: o.codigo, producto: o.producto, producto_id: o.producto_id, imagen: imagenDe(r, o.imagen_id), total: Number(o.total_comprador), monto: aMonto(pendienteComprador(o)),
        etapa: etapa(o), toca: o.hito_actual >= 4, por_confirmar: saldoPorConfirmar(o) })) ?? null,
    }
  })
  privada('anticipos.store', async (c) => {
    if (c.usuario.empresa?.tipo !== 'comprador') throw new ErrorApi(403, 'Los anticipos los registra el comprador.')
    const comprador = await miEmpresa(c, 'comprador')
    const a = await conFormulario(c.r, FORMULARIO_DOCUMENTO, async (cuerpo) => {
      const d = await validar(cuerpo, { monto: [obligatorio, numerico, montoMinimo, hasta(10000000)], referencia: [obligatorio, texto, maximo(120)], fecha_pago: [obligatorio, fecha, hastaHoy], orden_id: [entero], comprobante: [obligatorio, ...reglasDocumento] },
        { mensajes: { ...COMPROBANTE, 'fecha_pago.before_or_equal': 'La fecha del pago no puede ser futura.', 'monto.gt': 'Indica un monto válido.', 'comprobante.required': 'Adjunta el comprobante del pago.' }, nombres: { fecha_pago: 'fecha del pago', referencia: 'número de operación' } })
      return registrarAnticipo(c, comprador, d, d.comprobante)
    })
    c.respuesta.code(201)
    return { message: `Anticipo ${a.codigo} registrado. JCB verificará el pago.`, id: a.id }
  })
  privada('anticipos.accion', async (c) => {
    await anticipo(c.id)
    const d = await validar(c.r.body, { accion: [obligatorio, uno(Object.keys(ACCIONES_ANTICIPO))], orden_id: [obligatorioCuando('accion', 'vincular'), entero], motivo: [obligatorioCuando('accion', 'observar'), texto, maximo(300)] },
      { mensajes: { 'orden_id.required_if': 'Elige la orden a la que se vincula el anticipo.', 'motivo.required_if': 'Escribe qué debe corregir el comprador.' } })
    return { message: await moverAnticipo(c, c.id, d.accion, d.orden_id == null ? null : Number(d.orden_id), d.motivo ?? null) }
  })
  privada('anticipos.vinculables', async ({ id }) => {
    const a = await anticipo(id)
    return (await vinculables(a.comprador_id)).map((o) => ({ id: o.id, codigo: o.codigo, producto: o.producto, producto_id: o.producto_id, total: Number(o.total_comprador), sugerido: aMonto(anticipoSugerido(o)), sugerida: o.id === a.orden_sugerida_id, cubre: cubre(a, o) }))
  })
  privada('anticipos.comprobante', async ({ r, respuesta, usuario: u, id }) => {
    const a = await anticipo(id)
    if (!(u.empresa?.tipo === 'comprador' ? u.empresa.id === a.comprador_id : !u.empresa && (puede(u, 'advance') || puede(u, 'ordenes')))) throw new ErrorApi(403, 'No tienes permiso para ver este comprobante.')
    if (!a.comprobante_ruta) throw new ErrorApi(404, 'El anticipo no tiene comprobante.')
    return entregar(r, respuesta, a.comprobante_ruta, a.comprobante_mime, { nombre: a.comprobante_nombre })
  })
  privada('estado-cuenta.index', async (c) => estadoCuenta(await miEmpresa(c, 'comprador')))
  privada('estado-cuenta.pdf', async (c) => entregarPdf(c.respuesta, 'Estado de cuenta', pdfEstadoCuenta(await estadoCuenta(await miEmpresa(c, 'comprador')))))

  // --- Pagos al fabricante y registro económico (JCB)
  privada('pagos-fabricante.index', async ({ r, usuario }) => {
    const pedido = await paginaPedida(r, PAGOS)
    const lista = await ordenes(base, `${visibles(usuario)} AND o.hito_actual >= 1`, [], PARA_PAGAR, 'o.id DESC', ['anticipo', 'casos'])
    const pagina = pedido && paginaDe(pedido, lista.map((o) => ({ o, ...filaPago(o) })), PAGOS)
    const nombres = await personasDe(lista)
    const de = (o: Orden) => ({ orden: o.id, codigo_orden: o.codigo, fabricante: o.fabricante })
    return {
      indicadores: indicadoresPagos(lista), puede_aprobar: puede(usuario, 'pagos_fabricante', 'aprobar'), puede_editar: puede(usuario, 'pagos_fabricante', 'editar'),
      ordenes: (pagina ? pagina.filas.map(({ o, ...f }) => ({ o, f })) : lista.map((o) => ({ o, f: filaPago(o) }))).map(({ o, f }) => ({ ...f, imagen: imagenDe(r, o.imagen_id) })), ...(pagina && { lista: pagina.lista }),
      // Bandeja de aprobación y de pago: lo pendiente de todas las órdenes.
      solicitudes: lista.flatMap((o) => o.solicitudes!.filter((s) => SOLICITUD_PENDIENTE.includes(s.estado)).map((s) => ({ ...solicitud(s, usuario, nombres), ...de(o) }))),
      ajustes: lista.flatMap((o) => o.ajustes!.filter((a) => a.estado === 'Solicitado').map((a) => ({ ...ajuste(a, usuario, nombres, o), ...de(o) }))),
    }
  })
  privada('pagos-fabricante.show', async (c) => {
    const o = await pagable(c)
    const [nombres, f] = await Promise.all([personasDe([o]), base.una(`SELECT ${CUENTA.join(', ')} FROM fabricantes WHERE id = $1 AND deleted_at IS NULL`, [o.fabricante_id])])
    const ultimas = (lista: Fila[]) => [...lista].sort((a, b) => b.id - a.id)
    return { ...filaPago(o), documentos: DOCUMENTOS[o.modalidad], puede_aprobar: puede(c.usuario, 'pagos_fabricante', 'aprobar'), puede_editar: puede(c.usuario, 'pagos_fabricante', 'editar'), cuenta: f ?? null, conceptos: CONCEPTOS, motivos: MOTIVOS_AJUSTE,
      casos: o.casos.map((k) => solo(k, ['id', 'codigo', 'tipo', 'estado'])), pagos: o.pagos!.map(pago), solicitudes: ultimas(o.solicitudes!).map((s) => solicitud(s, c.usuario, nombres)), ajustes: ultimas(o.ajustes!).map((a) => ajuste(a, c.usuario, nombres, o)) }
  })
  privada('pagos-fabricante.solicitar', async (c) => {
    await pagable(c)
    const d = await validar(c.r.body, { concepto: [obligatorio, uno(CONCEPTOS)], monto: [obligatorio, numerico, montoMinimo, hasta(10000000)], nota: [texto, maximo(300)] }, { mensajes: { 'monto.gt': 'Indica un importe válido.' }, nombres: { monto: 'importe' } })
    const codigo = await solicitarPago(c, c.id, { concepto: d.concepto, monto: centavos(d.monto), nota: d.nota ?? null })
    c.respuesta.code(201)
    return { message: `Solicitud ${codigo} enviada a aprobación.` }
  })
  privada('pagos-fabricante.aprobar', async (c) => {
    const s = await visible(c, 'solicitudes_pago_fabricante')
    await aprobarSolicitud(c, s)
    return { message: `Solicitud ${s.codigo} aprobada. Ya se puede registrar el pago.` }
  })
  const rechazo = (tabla: 'solicitudes_pago_fabricante' | 'ajustes_fabricante', nombre: string) => async (c: Contexto) => {
    const x = await visible(c, tabla)
    const d = await validar(c.r.body, { motivo: [obligatorio, texto, maximo(300)] }, { nombres: { motivo: 'motivo del rechazo' } })
    await rechazar(c, tabla, x, d.motivo)
    return { message: `${nombre} ${x.codigo} ${nombre === 'Ajuste' ? 'rechazado' : 'rechazada'}.` }
  }
  privada('pagos-fabricante.rechazar', rechazo('solicitudes_pago_fabricante', 'Solicitud'))
  privada('pagos-fabricante.pagar', async (c) => {
    const s = await visible(c, 'solicitudes_pago_fabricante')
    const monto = await conFormulario(c.r, FORMULARIO_DOCUMENTO, async (cuerpo) => {
      const d = await validar(cuerpo, { fecha: [obligatorio, fecha, hastaHoy], referencia: [obligatorio, texto, maximo(120)], comprobante: reglasDocumento },
        { mensajes: { ...COMPROBANTE, 'fecha.before_or_equal': 'La fecha del pago no puede ser futura.' }, nombres: { referencia: 'comprobante u operación' } })
      return registrarPago(c, s, d as { fecha: string; referencia: string }, d.comprobante ?? undefined)
    })
    c.respuesta.code(201)
    return { message: `Pago de ${monto} registrado.` }
  })
  privada('pagos-fabricante.ajuste', async (c) => {
    await pagable(c)
    const d = await validar(c.r.body, { monto: [obligatorio, numerico, noCero, entre(-10000000, 10000000)], motivo: [obligatorio, uno(MOTIVOS_AJUSTE)], detalle: [obligatorio, texto, maximo(500)], caso_id: [entero] },
      { mensajes: { 'monto.not_in': 'El ajuste no puede ser cero.' }, nombres: { monto: 'importe del ajuste' } })
    const codigo = await proponerAjuste(c, c.id, { monto: centavos(d.monto), motivo: d.motivo, detalle: d.detalle, caso: Number(d.caso_id ?? 0) || null })
    c.respuesta.code(201)
    return { message: `Ajuste ${codigo} enviado a aprobación.` }
  })
  privada('pagos-fabricante.ajuste.aprobar', async (c) => {
    const a = await visible(c, 'ajustes_fabricante')
    await aprobarAjuste(c, a)
    return { message: `Ajuste ${a.codigo} aprobado: el saldo del fabricante ya lo incluye.` }
  })
  privada('pagos-fabricante.ajuste.rechazar', rechazo('ajustes_fabricante', 'Ajuste'))
  privada('pagos-fabricante.comprobante', async (c) => {
    const p = await base.una('SELECT * FROM pagos_fabricante WHERE id = $1 AND deleted_at IS NULL', [c.id])
    if (!p) throw new ErrorApi(404, 'El pago no existe.')
    await propia(c, p.orden_id)
    if (!p.comprobante_ruta) throw new ErrorApi(404, 'El pago no tiene comprobante.')
    return entregar(c.r, c.respuesta, p.comprobante_ruta, p.comprobante_mime, { nombre: p.comprobante_nombre })
  })
  /** «Mis pagos y saldos» del fabricante: por orden, valor, ajustes aprobados, pagos y saldo. */
  privada('mis-pagos.index', async ({ r, usuario }) => {
    const lista = await ordenes(base, `${visibles(usuario)} AND o.hito_actual >= 1`, [], PARA_PAGAR)
    const vigentes = lista.filter((o) => !o.cancelada_at)
    const suma = (l: Orden[], f: (o: Orden) => number) => aMonto(l.reduce((t, o) => t + f(o), 0))
    return {
      indicadores: { por_cobrar: suma(vigentes, saldoFabricante), cobrado: suma(lista, pagadoFabricante), ajustes: suma(lista, ajustesAprobados), en_camino: suma(vigentes, enCamino) },
      ordenes: lista.map((o) => ({ id: o.id, codigo: o.codigo, producto: o.producto, producto_id: o.producto_id, imagen: imagenDe(r, o.imagen_id), etapa: etapa(o), modalidad: o.modalidad, orden_nacional: o.nacional?.codigo ?? null, valor: Number(o.valor_mercaderia), ajustes: aMonto(ajustesAprobados(o)), total: aMonto(totalFabricante(o)),
        pagado: aMonto(pagadoFabricante(o)), saldo: aMonto(saldoFabricante(o)), estado: estadoPago(o), pagos: o.pagos!.map(pago),
        detalle_ajustes: o.ajustes!.filter((a) => a.estado === 'Aprobado').map((a) => ({ codigo: a.codigo, monto: Number(a.monto), motivo: a.motivo, detalle: a.detalle, fecha: diaONulo(a.decidido_at) })) })),
    }
  })

  // --- Compras y trading (JCB, modalidad B)
  privada('trading.index', async ({ r, usuario }) => {
    const pedido = await paginaPedida(r, TRADING)
    const comun = { puede_editar: puede(usuario, 'trading', 'editar'), pasos: PASOS }
    const todas = await resumenTrading(await enTrading())
    const conFoto = ({ imagen_id: foto, ...o }: Cadena) => ({ ...o, imagen: imagenDe(r, foto) })
    if (!pedido) return { ...comun, ordenes: todas.map(conFoto) }
    const { filas, lista, elegida } = paginaDe(pedido, todas, TRADING)
    return { ...comun, ordenes: filas.map(conFoto), lista, elegida: elegida && conFoto(elegida) }
  })
  privada('trading.emitir', async (c) => {
    await ordenTrading(c.id)
    const codigo = await emitir(c, c.id)
    c.respuesta.code(201)
    return { message: `Orden de compra nacional ${codigo} emitida.` }
  })
  const factura = (exportacion: boolean) => (c: Contexto) => conFormulario(c.r, FORMULARIO_DOCUMENTO, async (cuerpo) => {
    // La factura de exportación es un PDF (P-52); la del fabricante puede ser PDF o imagen.
    const d = await validar(cuerpo, { numero: [obligatorio, texto, maximo(40)], archivo: [obligatorio, ...(exportacion ? reglasPdf : reglasDocumento)] },
      { mensajes: { 'archivo.mimes': exportacion ? 'La factura de exportación debe ser un PDF.' : 'La factura debe ser PDF o imagen (JPG, PNG o WEBP).' }, nombres: { numero: 'número de factura', archivo: 'archivo de la factura' } })
    await ordenTrading(c.id)
    await (exportacion ? facturaExportacion : facturaFabricante)(c, c.id, d.numero, d.archivo)
    return { message: exportacion ? 'Factura de exportación registrada: la cadena está completa.' : 'Factura del fabricante registrada.' }
  })
  privada('trading.factura-fabricante', factura(false))
  privada('trading.factura-exportacion', factura(true))
  privada('trading.propiedad', async (c) => {
    await ordenTrading(c.id)
    await propiedad(c, c.id)
    return { message: 'La mercadería ya es de JCB.' }
  })
  privada('trading.inventario', async (c) => {
    await ordenTrading(c.id)
    await inventario(c, c.id)
    return { message: 'Ingreso a inventario registrado.' }
  })
  privada('trading.documento', async ({ r, respuesta, id, ids }) => {
    const n = (await ordenTrading(id)).nacional
    if (!n) throw new ErrorApi(404, 'La orden aún no tiene orden de compra nacional.')
    const campo = ids[1] === 'fabricante' ? 'factura_fabricante' : 'factura_exportacion'
    if (!n[`${campo}_ruta`]) throw new ErrorApi(404, 'El documento no tiene archivo.')
    return entregar(r, respuesta, n[`${campo}_ruta`], n[`${campo}_mime`], { nombre: n[`${campo}_nombre`] })
  }, { formas: { tipo: '^(?:fabricante|exportacion)$' } })
}

const pago = (p: Fila) => ({ id: p.id, fecha: p.fecha, monto: Number(p.monto), referencia: p.referencia, concepto: p.concepto, comprobante: p.comprobante_ruta !== null, comprobante_nombre: p.comprobante_nombre })
/** Nombres de quienes solicitaron y decidieron. */
async function personasDe(lista: Orden[]): Promise<Map<number, string>> {
  const ids = lista.flatMap((o) => [...o.solicitudes!, ...o.ajustes!].flatMap((x) => [x.solicitado_por, x.decidido_por])).filter(Boolean)
  return new Map((await base.filas('SELECT id, name FROM users WHERE id = ANY($1) AND deleted_at IS NULL', [ids])).map((u) => [u.id, u.name]))
}
/** «puedo_decidir»: tiene «Aprobar» y no lo pidió él (P-47). */
const decision = (x: Fila, u: Usuario, nombres: Map<number, string>, pendientes: string[]) => ({ estado: x.estado, solicitado_por: nombres.get(x.solicitado_por) ?? null, fecha: dia(x.created_at), decidido_por: nombres.get(x.decidido_por) ?? null, motivo_rechazo: x.motivo_rechazo,
  propia: x.solicitado_por === u.id, puedo_decidir: pendientes.includes(x.estado) && x.solicitado_por !== u.id && puede(u, 'pagos_fabricante', 'aprobar') })
const solicitud = (s: Fila, u: Usuario, nombres: Map<number, string>) => ({ id: s.id, codigo: s.codigo, concepto: s.concepto, monto: Number(s.monto), nota: s.nota, decidido_at: diaONulo(s.decidido_at), ...decision(s, u, nombres, SOLICITUD_PENDIENTE) })
const ajuste = (a: Fila, u: Usuario, nombres: Map<number, string>, o: Orden) => ({ id: a.id, codigo: a.codigo, monto: Number(a.monto), motivo: a.motivo, detalle: a.detalle, origen: a.origen, caso: o.casos.find((k) => k.id === a.caso_id)?.codigo ?? null, ...decision(a, u, nombres, ['Solicitado']) })

async function pagable(c: Contexto): Promise<Orden> {
  const o = await propia(c, c.id, PARA_PAGAR)
  if (o.hito_actual < 1) throw new ErrorApi(404, 'La orden aún no tiene anticipo confirmado.')
  return o
}
async function visible(c: Contexto, tabla: 'solicitudes_pago_fabricante' | 'ajustes_fabricante'): Promise<Fila> {
  const x = await base.una(`SELECT * FROM ${tabla} WHERE id = $1 AND deleted_at IS NULL`, [c.id])
  if (!x) throw new ErrorApi(404, tabla === 'ajustes_fabricante' ? 'El ajuste no existe.' : 'La solicitud no existe.')
  await propia(c, x.orden_id)
  return x
}
