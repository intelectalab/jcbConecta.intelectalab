import { ajustes, type Ajustes } from '../ajustes.ts'
import { entregar, nombreNeutro, reglasEvidencia } from '../archivos.ts'
import { base, transaccion, type Fila } from '../base.ts'
import { anotar } from '../bitacora.ts'
import { abrirCaso, admitePropuesta, analizar, aprobarCancelacion, ASUNTOS, casoPropio, cerrarCaso, diasParaResponder, espera, ESTADOS_CASO, listarCasos, motivoNoAprobar, PREFERENCIAS, PRIORIDADES, PROPUESTAS, proponerSolucion, reembolsoDe, requiereFabricante, responderCancelacion, responderCaso, SOLUCIONES, TIPOS, tiposDisponibles, valorUnidad, vencido } from '../casos.ts'
import { imagenDe } from '../catalogo.ts'
import { aMonto, centavos } from '../dinero.ts'
import { PARA_DOCUMENTOS, pdfOrden } from '../documentos.ts'
import { ErrorApi } from '../errores.ts'
import { aceptarTerminos, calificar, expediente, registrarSaldo, resolverSaldo, subirEvidencia } from '../expediente.ts'
import { diaONulo, hoy, sumarDias } from '../fechas.ts'
import { conFormulario } from '../formulario.ts'
import { capacidad, cargar, avanzarHito, datosOrden, enCurso, entregaPrometida, etapa, ETAPAS, filaOrden, horasIncidencia, indicadoresOrdenes, ordenes, ordenesLivianas, parteDe, propia, riesgo, visibles, type Orden, type Parte } from '../ordenes.ts'
import { paginaDe, paginaPedida, type Definicion } from '../paginas.ts'
import { entregarPdf } from '../pdf.ts'
import { puede } from '../permisos.ts'
import type { Contexto, creadorDeRutas } from '../ruta.ts'
import { aceptado, booleano, desde, entero, entre, existe, hasta, montoMinimo, maximo, minimo, numerico, obligatorio, obligatorioCuando, si, texto, uno, validar } from '../validar.ts'

const FORMULARIO_EVIDENCIA = { archivoMb: 100, totalMb: 101 }

/** Tarjetas del tablero por etapa. */
const POR_COLUMNA = 20
const activa = (o: DatosOrden) => !o.cancelada && o.hito < 6
type DatosOrden = ReturnType<typeof datosOrden> & { imagen_id: number | null }
const LISTA: Definicion<DatosOrden> = {
  filtros: { etapa: (o) => o.etapa, comprador: (o) => o.comprador, fabricante: (o) => o.fabricante, modalidad: (o) => o.modalidad, riesgo: (o) => o.riesgo.tipo },
  tarjetas: { en_curso: { prueba: activa, suma: (o) => o.total }, activas: { prueba: activa }, atrasadas: { prueba: (o) => activa(o) && o.riesgo.tipo === 'atrasada' }, entregadas: { prueba: (o) => !o.cancelada && o.hito === 6 },
    con_reclamo: { prueba: (o) => !o.cancelada && o.casos_en_curso > 0 } },
  texto: (o) => [o.codigo, o.producto, o.comprador, o.fabricante],
  orden: { codigo: (o) => o.codigo, comprador: (o) => o.comprador, fabricante: (o) => o.fabricante, producto: (o) => o.producto, cantidad: (o) => o.cantidad, total: (o) => o.total, modalidad: (o) => o.modalidad, avance: (o) => o.hito,
    entrega: (o) => o.entrega_prometida ?? '', riesgo: (o) => o.riesgo.dias },
}
const PLANIFICACION: Definicion<{ o: Orden; riesgo: string; entrega: string | null; comprador: string | null }> = {
  filtros: { fabricante: (f) => f.o.fabricante, comprador: (f) => f.comprador, etapa: (f) => etapa(f.o), riesgo: (f) => f.riesgo, mes: (f) => f.entrega?.slice(0, 7) },
  tarjetas: { activas: { prueba: () => true }, atrasadas: { prueba: (f) => f.riesgo === 'atrasada' }, en_riesgo: { prueba: (f) => f.riesgo === 'riesgo' },
    entregan: { prueba: (f) => f.entrega !== null && f.entrega >= hoy() && f.entrega <= sumarDias(hoy(), 7) } },
  texto: (f) => [f.o.codigo, f.o.producto, f.o.fabricante, f.comprador],
}

/** Órdenes TRADE PROTECT, planificación y casos de postventa. La misma API para JCB (todas), el comprador y el fabricante (las suyas). */
export function rutasOrdenes({ privada }: ReturnType<typeof creadorDeRutas>): void {
  privada('ordenes.index', async ({ r, usuario }) => {
    const parte = parteDe(usuario)
    const pedido = await paginaPedida(r, LISTA)
    const [lista, a] = await Promise.all([pedido ? ordenesLivianas(visibles(usuario)) : ordenes(base, visibles(usuario)), ajustes()])
    const comun = { parte, etapas: ETAPAS, indicadores: indicadoresOrdenes(lista, a, parte === 'fabricante' ? 'valor_mercaderia' : 'total_comprador') }
    if (!pedido) return { ...comun, ordenes: lista.map((o) => filaOrden(r, o, parte, a)) }
    // El tablero muestra las primeras de cada etapa y cuántas hay en total.
    const tablero = (r.query as Fila).tablero === '1'
    const p = paginaDe({ ...pedido, exportar: pedido.exportar || tablero }, lista.map((o) => ({ ...datosOrden(o, parte, a), imagen_id: o.imagen_id as number | null })), LISTA)
    const columnas = Map.groupBy(p.filas, (o) => o.hito)
    const filas = tablero ? [...columnas.values()].flatMap((l) => l.slice(0, POR_COLUMNA)) : p.filas
    return { ...comun, ordenes: filas.map(({ imagen_id, ...o }) => ({ ...o, imagen: imagenDe(r, imagen_id) })), lista: p.lista, ...(tablero && { por_etapa: ETAPAS.map((_, i) => columnas.get(i)?.length ?? 0) }) }
  })
  privada('ordenes.show', async (c) => expediente(c, await propia(c, c.id, ['terminos', 'evidencias', 'recepcion', 'calificacion'])))
  /** P-34: cada parte descarga solo los documentos que le corresponden. */
  privada('ordenes.documento', async (c) => {
    const o = await propia(c, c.id, [...PARA_DOCUMENTOS])
    const hoja = await pdfOrden(o, c.ids[1]!, parteDe(c.usuario))
    await transaccion((tx) => anotar(tx, c, `Descargó ${hoja.titulo} de ${o.codigo}`, 'TRADE PROTECT', ['Orden', o.id]))
    return entregarPdf(c.respuesta, `${hoja.titulo} ${o.codigo}`, hoja)
  }, { formas: { clave: '^[a-z_]{1,60}$' } })
  privada('ordenes.hito', async (c) => {
    await propia(c, c.id)
    const numero = Number((await validar(c.r.body, { numero: [obligatorio, entero, entre(1, 6)] })).numero)
    await avanzarHito(c, c.id, numero)
    return { message: `Hito registrado: ${ETAPAS[numero]}.` }
  })
  privada('ordenes.terminos', async (c) => {
    await propia(c, c.id)
    await validar(c.r.body, { acepto: [aceptado] }, { mensajes: { 'acepto.accepted': 'Debes marcar que aceptas los términos.' } })
    await aceptarTerminos(c, c.id)
    return { message: 'Términos aceptados.' }
  })
  privada('ordenes.evidencias', async (c) => {
    await propia(c, c.id)
    const id = await conFormulario(c.r, FORMULARIO_EVIDENCIA, async (cuerpo) => {
      const { archivo } = await validar(cuerpo, { archivo: [obligatorio, ...reglasEvidencia] }, { mensajes: { 'archivo.mimetypes': 'Solo se aceptan fotos (JPG, PNG o WEBP), video (MP4 o WEBM) o el informe en PDF.', 'archivo.max': 'El archivo no puede superar los 100 MB.' } })
      return subirEvidencia(c, c.id, archivo)
    })
    c.respuesta.code(201)
    return { message: 'Evidencia cargada.', id }
  })
  privada('ordenes.calificar', async (c) => {
    await propia(c, c.id)
    const d = await validar(c.r.body, { estrellas: [obligatorio, entero, entre(1, 5)], comentario: [texto, maximo(1000)] }, { mensajes: { 'estrellas.required': 'Elige de 1 a 5 estrellas.' } })
    await calificar(c, c.id, Number(d.estrellas), d.comentario ?? null)
    return { message: 'Gracias por calificar al fabricante.' }
  })
  privada('ordenes.saldo', async (c) => {
    await propia(c, c.id)
    const d = await validar(c.r.body, { referencia: [obligatorio, texto, maximo(120)], monto: [obligatorio, numerico, montoMinimo, hasta(10000000)] }, { nombres: { referencia: 'número de operación', monto: 'monto recibido' } })
    await registrarSaldo(c, c.id, d.referencia, centavos(d.monto))
    return { message: 'Pago del saldo registrado. Falta que otra persona lo confirme.' }
  })
  privada('ordenes.saldo.decision', async (c) => {
    await propia(c, c.id)
    const d = await validar(c.r.body, { accion: [obligatorio, uno(['confirmar', 'devolver'])], motivo: [obligatorioCuando('accion', 'devolver'), texto, maximo(300)] }, { mensajes: { 'motivo.required_if': 'Escribe por qué se devuelve.' } })
    const codigo = await resolverSaldo(c, c.id, d.accion === 'confirmar', d.motivo ?? null)
    return { message: d.accion === 'confirmar' ? `Saldo de ${codigo} confirmado.` : `El pago del saldo de ${codigo} se devolvió para registrarlo de nuevo.` }
  })

  /** Cronograma por hitos (plan y real), capacidad del mes y próximas entregas. JCB: todas; fabricante: las suyas. */
  privada('planificacion.index', async ({ r, usuario }) => {
    const parte = parteDe(usuario)
    const pedido = await paginaPedida(r, PLANIFICACION)
    const vigentes = `${visibles(usuario)} AND o.cancelada_at IS NULL`
    const [lista, a] = await Promise.all([pedido ? ordenesLivianas(vigentes, 'o.id') : ordenes(base, vigentes, [], [], 'o.id'), ajustes()])
    const activas = lista.filter((o) => o.hito_actual < 6)
    const talleres = parte === 'fabricante' ? [usuario.empresa!.id] : [...new Set(activas.map((o) => o.fabricante_id as number))]
    const planes = await base.filas('SELECT f.id, f.razon_social, p.nombre AS plan, p.capacidad_mensual FROM fabricantes f JOIN planes p ON p.id = f.plan_id WHERE f.id = ANY($1) ORDER BY array_position($1, f.id)', [talleres])
    const todas = [...activas].sort((x, y) => String(entregaPrometida(x) ?? '').localeCompare(String(entregaPrometida(y) ?? '')))
    // Por páginas, el cronograma y el calendario muestran las mismas órdenes, de la entrega más próxima a la más lejana.
    const pagina = pedido && paginaDe(pedido, todas.map((o) => ({ o, riesgo: riesgo(o, a).tipo, entrega: entregaPrometida(o), comprador: parte === 'fabricante' ? null : o.comprador })), PLANIFICACION)
    const porEntrega = pagina ? await cargar(base, pagina.filas.map((f) => f.o), ['hitos']) : todas
    return { parte, etapas: ETAPAS, ...(pagina && { lista: pagina.lista }),
      cronograma: porEntrega.map((o) => ({ id: o.id, codigo: o.codigo, producto: o.producto, producto_id: o.producto_id, cantidad: o.cantidad, comprador: parte === 'fabricante' ? null : o.comprador, fabricante: o.fabricante, fabricante_id: o.fabricante_id, hito: o.hito_actual, riesgo: riesgo(o, a),
        hitos: o.hitos.map((h) => ({ numero: h.numero, plan: h.fecha_plan, real: diaONulo(h.fecha_real) })) })),
      capacidad: planes.map((f) => ({ fabricante: f.razon_social, plan: f.plan, ...capacidad(lista.filter((o) => o.fabricante_id === f.id), f.capacidad_mensual, a) })),
      entregas: porEntrega.map((o) => ({ id: o.id, codigo: o.codigo, producto: o.producto, producto_id: o.producto_id, fecha: entregaPrometida(o), etapa: etapa(o), riesgo: riesgo(o, a) })) }
  })

  // --- Casos ---
  const nombreAdjunto = (m: Fila, parte: Parte): string => (parte === null || m.parte === parte || m.parte === 'jcb' ? m.adjunto_nombre ?? '' : nombreNeutro('Adjunto', m.adjunto_mime))
  const fila = (r: Contexto['r'], k: Fila, dias: (hasta: string) => number, parte: Parte) => ({ id: k.id, codigo: k.codigo, tipo: k.tipo, estado: k.estado, asunto: k.asunto, prioridad: k.prioridad, orden: { id: k.orden_id, codigo: k.orden, cancelada: Boolean(k.cancelada_at) }, comprador: k.comprador, comprador_id: k.comprador_id,
    fabricante: k.fabricante, fabricante_id: k.fabricante_id, area: k.area, plazo: k.plazo_at, vencido: vencido(k), fecha: k.created_at,
    producto: k.producto, producto_id: k.producto_id, imagen: imagenDe(r, k.imagen_id), cantidad: k.orden_cantidad, cantidad_afectada: k.cantidad_afectada, solucion: k.solucion,
    // D-58: a quién le toca y cuántos días hábiles quedan.
    espera: espera(k), te_toca: espera(k) === (parte ?? 'jcb'), dias_habiles: enCurso(k) ? dias(k.plazo_at) : null })
  privada('casos.index', async ({ r, usuario }) => {
    const { estado } = await validar(r.query, { estado: [uno([...ESTADOS_CASO, 'en_curso', 'vencidos'])] })
    const [{ filas, resumen }, dias] = await Promise.all([listarCasos(usuario, estado ?? null), diasParaResponder()])
    return { data: filas.map((k) => fila(r, k, dias, parteDe(usuario))), resumen, tipos: TIPOS, estados: ESTADOS_CASO, puede_abrir: Boolean(usuario.empresa) || puede(usuario, 'casos', 'editar') }
  })
  /** Órdenes sobre las que la persona puede abrir un caso, con los tipos disponibles en cada una. */
  privada('casos.opciones', async ({ r, usuario }) => {
    const [lista, a] = await Promise.all([ordenes(base, visibles(usuario), [], [], 'o.id DESC LIMIT 200'), ajustes()])
    const opciones = await Promise.all(lista.map(async (o) => ({ id: o.id, codigo: o.codigo, producto: o.producto, producto_id: o.producto_id, imagen: imagenDe(r, o.imagen_id), cantidad: o.cantidad, etapa: etapa(o), tipos: tiposDisponibles(o, usuario, await horasIncidencia(o, a)) })))
    return opciones.filter((o) => Object.values(o.tipos).includes(null))
  })
  privada('casos.show', async (c) => {
    const k = await casoPropio(c, c.id)
    const parte = parteDe(c.usuario)
    const jcb = parte === null
    const cancelacion = k.tipo === 'Cancelación'
    const [mensajes, autor, areas, reembolso, dias] = await Promise.all([
      base.filas('SELECT m.*, u.name AS autor FROM caso_mensajes m LEFT JOIN users u ON u.id = m.user_id AND u.deleted_at IS NULL WHERE m.caso_id = $1 AND m.deleted_at IS NULL ORDER BY m.id', [k.id]),
      jcb ? base.una('SELECT name FROM users WHERE id = $1 AND deleted_at IS NULL', [k.user_id]) : undefined, jcb ? base.filas("SELECT id, nombre FROM roles WHERE tipo = 'interno' ORDER BY orden, id") : [],
      // P-58: lo que se reembolsaría hoy. El fabricante no ve el anticipo del comprador (E7).
      cancelacion && enCurso(k) && parte !== 'fabricante' ? reembolsoDe(k.orden_id, jcb) : null, diasParaResponder()])
    const abierto = enCurso(k)
    const editar = jcb && puede(c.usuario, 'casos', 'editar')
    const aprobar = jcb && puede(c.usuario, 'casos', 'aprobar')
    return { ...fila(c.r, k, dias, parte), motivo: k.motivo, solucion_preferida: k.solucion_preferida, propuesta: k.propuesta, valor_unidad: parte === 'comprador' ? null : aMonto(valorUnidad(k)), abierto_por: k.abierto_por, autor: autor?.name ?? null, resolucion: k.resolucion, resuelto_at: k.resuelto_at,
      monto_reembolso: k.monto_reembolso !== null && parte !== 'fabricante' ? Number(k.monto_reembolso) : null, requiere_fabricante: requiereFabricante(k), fabricante_acepta: k.fabricante_acepta, reembolso,
      mensajes: mensajes.map((m) => ({ id: m.id, parte: m.parte, texto: m.texto, fecha: m.created_at, autor: jcb || m.parte === parte ? m.autor : null, adjunto: m.adjunto_ruta ? { nombre: nombreAdjunto(m, parte), mime: m.adjunto_mime } : null })), areas,
      acciones: { responder: abierto && (!jcb || editar), analizar: editar && k.estado === 'Abierto', cerrar: abierto && editar && !cancelacion, pedir_solucion: editar && admitePropuesta(k) && espera(k) === 'jcb', proponer: parte === 'fabricante' && admitePropuesta(k) && espera(k) === 'fabricante', responder_cancelacion: abierto && parte === 'fabricante' && requiereFabricante(k) && k.fabricante_acepta === null,
        aprobar_cancelacion: aprobar && motivoNoAprobar(k, c.usuario) === null, rechazar_cancelacion: abierto && cancelacion && aprobar } }
  })
  privada('casos.store', async (c) => {
    const o = await propia(c, c.id)
    const k = await conFormulario(c.r, FORMULARIO_EVIDENCIA, async (cuerpo) => {
      const { evidencia, ...d } = await validar(cuerpo, { tipo: [obligatorio, uno(TIPOS)], motivo: [obligatorio, texto, minimo(10), maximo(2000)], asunto: [uno(ASUNTOS)], prioridad: [uno(PRIORIDADES)], cantidad_afectada: [entero, desde(1), hasta(o.cantidad)], solucion_preferida: [uno(PREFERENCIAS)], evidencia: reglasEvidencia },
        { mensajes: { 'motivo.min': 'Describe el motivo con al menos 10 caracteres.', 'cantidad_afectada.max': `La orden es de ${o.cantidad} unidades.` }, nombres: { cantidad_afectada: 'cantidad afectada' } })
      return abrirCaso(c, o, d as Parameters<typeof abrirCaso>[2], evidencia ?? undefined)
    })
    c.respuesta.code(201)
    return { message: `Caso ${k.codigo} registrado. Plazo de respuesta: ${k.plazo}.`, id: k.id }
  })
  privada('casos.mensajes', async (c) => {
    await casoPropio(c, c.id)
    await conFormulario(c.r, FORMULARIO_EVIDENCIA, async (cuerpo) => {
      const d = await validar(cuerpo, { texto: [obligatorio, texto, maximo(2000)], adjunto: reglasEvidencia }, { nombres: { texto: 'mensaje', adjunto: 'archivo' } })
      await responderCaso(c, c.id, d.texto, d.adjunto ?? undefined)
    })
    c.respuesta.code(201)
    return { message: 'Mensaje enviado.' }
  })
  privada('casos.adjunto', async (c) => {
    const m = await base.una('SELECT * FROM caso_mensajes WHERE id = $1 AND deleted_at IS NULL', [c.id])
    const visible = m && await casoPropio(c, m.caso_id).catch((e) => { if (e instanceof ErrorApi) return null; throw e })
    if (!visible || !m.adjunto_ruta) throw new ErrorApi(404, 'El archivo no existe.')
    return entregar(c.r, c.respuesta, m.adjunto_ruta, m.adjunto_mime, { nombre: nombreAdjunto(m, parteDe(c.usuario)) })
  })
  /** Solo el personal de JCB gestiona casos. */
  const gestionable = async (c: Contexto) => { const k = await casoPropio(c, c.id); if (c.usuario.empresa) throw new ErrorApi(403, 'No tienes permiso para gestionar casos.'); return k }
  privada('casos.analizar', async (c) => {
    await gestionable(c)
    const d = await validar(c.r.body, { area_rol_id: [existe((v) => (/^\d{1,15}$/.test(String(v)) ? base.una("SELECT 1 FROM roles WHERE id = $1 AND tipo = 'interno'", [v]) : Promise.resolve(null)))], pedir_solucion: [booleano] })
    const pedir = si(d.pedir_solucion)
    const codigo = await analizar(c, c.id, d.area_rol_id ? Number(d.area_rol_id) : null, pedir)
    return { message: pedir ? `Le pedimos una solución al fabricante para ${codigo}.` : `Caso ${codigo} en análisis.` }
  })
  privada('casos.proponer', async (c) => {
    await casoPropio(c, c.id)
    const d = await validar(c.r.body, { propuesta: [obligatorio, uno(PROPUESTAS)], texto: [obligatorio, texto, minimo(5), maximo(2000)] }, { nombres: { texto: 'mensaje para JCB' } })
    await proponerSolucion(c, c.id, d.propuesta, d.texto)
    return { message: 'Propuesta enviada. JCB decidirá.' }
  })
  const RESOLUCION = { mensajes: { 'resolucion.required': 'Escribe la respuesta para las partes.' }, nombres: { resolucion: 'respuesta' } }
  const resolucion = [obligatorio, texto, minimo(5), maximo(2000)]
  privada('casos.cerrar', async (c) => {
    await gestionable(c)
    const d = await validar(c.r.body, { estado: [obligatorio, uno(['Resuelto', 'Rechazado'])], resolucion, solucion: [uno(SOLUCIONES)], cantidad_afectada: [entero, desde(1)] }, RESOLUCION)
    const k = await cerrarCaso(c, c.id, d.estado, d.resolucion, false, d.solucion ?? null, d.cantidad_afectada ? Number(d.cantidad_afectada) : null)
    return { message: `Caso ${k.codigo}: ${d.estado}.${k.ajuste ? ` El descuento ${k.ajuste} está en Pagos al fabricante y lo aprueba otra persona.` : ''}`, ajuste: k.ajuste }
  })
  privada('casos.cancelacion.responder', async (c) => {
    await casoPropio(c, c.id)
    const d = await validar(c.r.body, { acepta: [obligatorio, booleano], comentario: [texto, maximo(1000)] })
    await responderCancelacion(c, c.id, si(d.acepta), d.comentario ?? null)
    return { message: 'Respuesta registrada. JCB decidirá la cancelación.' }
  })
  privada('casos.cancelacion.aprobar', async (c) => {
    const k = await gestionable(c)
    const d = await validar(c.r.body, { resolucion }, RESOLUCION)
    return { message: `Orden ${await aprobarCancelacion(c, k, d.resolucion)} cancelada.` }
  })
  privada('casos.cancelacion.rechazar', async (c) => {
    await gestionable(c)
    const d = await validar(c.r.body, { resolucion }, RESOLUCION)
    return { message: `Solicitud de cancelación ${(await cerrarCaso(c, c.id, 'Rechazado', d.resolucion, true)).codigo} rechazada.` }
  })
}
