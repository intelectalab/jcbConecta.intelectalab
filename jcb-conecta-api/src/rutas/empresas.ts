import { entregar, FORMULARIO_DOCUMENTO, reglasDocumento } from '../archivos.ts'
import { avisarModulo } from '../avisos.ts'
import { actualizar, base, insertar, transaccion, type Fila } from '../base.ts'
import { anotar } from '../bitacora.ts'
import { presentarPlanes } from '../cobros.ts'
import {
  ACCIONES, calificacionDe, calificaciones, cambiarEstado, cambiarPlan, criteriosDe, CUENTA, documentoDe, empresa, ENTIDAD, EVALUACION, evaluacionDe, evaluar, existePlan,
  existeTipoDocumento, expediente, marcarDocumento, miEmpresa, motivoNoAprobable, PERSONA, planesDe, puedePasar, reglasAprobacion, sinVerificar, solo, subirDocumento, TABLA, type Tipo,
} from '../empresas.ts'
import { config } from '../config.ts'
import { enviarCorreo } from '../correo.ts'
import { ErrorApi } from '../errores.ts'
import { hoy, sumarMeses } from '../fechas.ts'
import { contar } from '../limites.ts'
import { exigirClave } from '../clave.ts'
import { conFormulario, type Archivo } from '../formulario.ts'
import { nivelesDe, puede } from '../permisos.ts'
import type { Contexto, creadorDeRutas } from '../ruta.ts'
import { esInterno } from '../usuario.ts'
import { booleano, correo, desdeHoy, entre, entero, existe, fecha, lista, maximo, minimo, obligatorio, prohibido, si, texto, unico, uno, validar } from '../validar.ts'
import { MENSAJES_CUENTA, NOMBRES_CUENTA, reglasCuenta, TELEFONO } from './registro.ts'
import { invitarFabricante } from '../registro.ts'

const correoLibre = unico((v) => base.una('SELECT 1 FROM users WHERE email = $1', [v]))

/** Empresas: fabricantes, compradores y evaluación (JCB), y «Mi cuenta» y «Mi verificación» de cada empresa. */
export function rutasEmpresas({ privada }: ReturnType<typeof creadorDeRutas>): void {
  // --- Fabricantes (JCB)
  privada('fabricantes.index', async ({ r, usuario }) => {
    const estados = ['Aprobado', 'En revisión', 'Invitado', 'Suspendido', 'Rechazado']
    const { estado } = await validar(r.query, { estado: [uno(estados)] })
    const filas = await base.filas(`SELECT f.id, f.razon_social, f.ruc, f.rubro, f.punto_produccion, json_build_object('id', p.id, 'nombre', p.nombre) AS plan, f.plan_hasta, f.estado, f.fecha_alta,
        (SELECT count(*) FROM productos x WHERE x.fabricante_id = f.id AND x.deleted_at IS NULL) AS productos
      FROM fabricantes f JOIN planes p ON p.id = f.plan_id WHERE f.deleted_at IS NULL AND ($1::text IS NULL OR f.estado = $1) ORDER BY f.razon_social, f.id`, [estado ?? null])
    const cal = await calificaciones(filas.map((f) => f.id))
    return { estados, fabricantes: filas.map((f) => ({ ...f, calificacion: cal.get(f.id) })), planes: await planesDe('fabricante'), puede_cambiar_plan: puede(usuario, 'membresias', 'aprobar') }
  })
  privada('fabricantes.invitar', async (c) => {
    const d = await validar(c.r.body, { nombre: [obligatorio, texto, maximo(160)], rubro: [texto, maximo(120)], correo: [obligatorio, correo, maximo(160), correoLibre] },
      { mensajes: { 'correo.unique': 'Ya existe una cuenta con ese correo.' }, nombres: { nombre: 'nombre del taller o empresa' } })
    const id = await invitarFabricante(c, d as { nombre: string; rubro?: string; correo: string })
    c.respuesta.code(201)
    return { message: 'Invitación enviada.', id }
  })
  privada('fabricantes.estado', async (c) => {
    await empresa('fabricante', c.id)
    const { accion } = await validar(c.r.body, { accion: [obligatorio, uno(ACCIONES.fabricante)] })
    const estado = await cambiarEstado(c, 'fabricante', c.id, accion)
    const texto: Record<string, string> = { Aprobado: accion === 'reactivar' ? 'Fabricante reactivado.' : 'Fabricante aprobado.', 'En revisión': 'Fabricante en revisión.', Rechazado: 'Fabricante rechazado.' }
    return { message: texto[estado] ?? 'Fabricante suspendido.', estado }
  })

  // --- Evaluación de fabricantes (JCB)
  privada('evaluacion.index', async () => {
    const [minimos, total, fabricantes] = await Promise.all([reglasAprobacion(), base.una("SELECT count(*) AS n FROM tipos_documento WHERE aplica_a = 'fabricante'"),
      base.filas(`SELECT f.id, f.razon_social, f.rubro, f.estado, ${EVALUACION} FROM fabricantes f WHERE f.deleted_at IS NULL ORDER BY f.razon_social, f.id`)])
    return { reglas: { documentos_minimos: minimos.documentos, puntaje_minimo: minimos.puntaje, total_documentos: total!.n }, fabricantes }
  })
  privada('evaluacion.show', async ({ id }) => detalleEvaluacion(id))
  privada('evaluacion.documento', async (c) => {
    const f = await empresa('fabricante', c.id)
    const doc = await documentoDe('fabricante', c.id, Number(c.ids[1]))
    const d = await validar(c.r.body, { verificado: [obligatorio, booleano] })
    await marcarDocumento(c, 'fabricante', f, doc.id, si(d.verificado))
    return detalleEvaluacion(c.id)
  })
  privada('evaluacion.puntajes', async (c) => {
    await empresa('fabricante', c.id)
    const d = await validar(c.r.body, { puntajes: [obligatorio, lista], 'puntajes.*': [obligatorio, entero, entre(1, 5)] }, { nombres: { 'puntajes.*': 'puntaje' } })
    await evaluar(c, c.id, d.puntajes)
    return detalleEvaluacion(c.id)
  })
  privada('evaluacion.decision', async (c) => {
    await empresa('fabricante', c.id)
    const { decision } = await validar(c.r.body, { decision: [obligatorio, uno(['aprobar', 'pedir_informacion', 'rechazar'])] })
    await cambiarEstado(c, 'fabricante', c.id, decision)
    const message = decision === 'aprobar' ? 'Fabricante aprobado.' : decision === 'rechazar' ? 'Fabricante rechazado.' : 'Fabricante en revisión.'
    return { message, ...await detalleEvaluacion(c.id) }
  })

  // --- Compradores (JCB)
  privada('compradores.index', async ({ usuario }) => ({
    puede_cambiar_plan: puede(usuario, 'membresias', 'aprobar'),
    compradores: await base.filas(`SELECT c.id, c.razon_social, c.rif, c.ciudad, c.pais, c.contacto, c.contacto_cargo, c.telefono, c.correo, json_build_object('id', p.id, 'nombre', p.nombre) AS plan, c.plan_hasta, c.estado, c.fecha_alta
      FROM compradores c JOIN planes p ON p.id = c.plan_id WHERE c.deleted_at IS NULL ORDER BY c.razon_social, c.id`),
    planes: await planesDe('comprador'),
  }))
  privada('compradores.documentos', async ({ id }) => documentosComprador(id))
  // E58: el comprador pendiente aún no ingresa; JCB adjunta por él el documento corregido. Queda por verificar.
  privada('compradores.documentos.subir', async (c) => {
    await empresa('comprador', c.id)
    await recibirDocumento(c, 'comprador', c.id)
    return documentosComprador(c.id)
  })
  privada('compradores.documentos.verificar', async (c) => {
    const e = await empresa('comprador', c.id)
    const doc = await documentoDe('comprador', c.id, Number(c.ids[1]))
    const d = await validar(c.r.body, { verificado: [obligatorio, booleano] })
    await marcarDocumento(c, 'comprador', e, doc.id, si(d.verificado))
    return documentosComprador(c.id)
  })
  privada('compradores.estado', async (c) => {
    await empresa('comprador', c.id)
    const { accion } = await validar(c.r.body, { accion: [obligatorio, uno(ACCIONES.comprador)] })
    const estado = await cambiarEstado(c, 'comprador', c.id, accion)
    return { message: accion === 'aprobar' ? 'Comprador aprobado.' : accion === 'suspender' ? 'Comprador suspendido.' : 'Comprador reactivado.', estado }
  })
  for (const tipo of ['comprador', 'fabricante'] as const) {
    privada(`${TABLA[tipo]}.plan`, async (c) => {
      await empresa(tipo, c.id)
      const d = await validar(c.r.body, { plan_id: [obligatorio, existe(existePlan)], motivo: [obligatorio, texto, minimo(5), maximo(200)], plan_hasta: [fecha, desdeHoy, (v) => (String(v).slice(0, 10) > sumarMeses(hoy(), 12) ? { texto: 'El plan puede durar hasta 12 meses.' } : null)] },
        { mensajes: { 'plan_hasta.after_or_equal': 'La fecha de vencimiento no puede ser anterior a hoy.' }, nombres: { plan_hasta: 'fecha de vencimiento' } })
      await cambiarPlan(c, tipo, c.id, Number(d.plan_id), d.motivo, d.plan_hasta?.slice(0, 10) ?? null)
      return { message: 'Plan actualizado.' }
    })
  }

  // --- Mi cuenta y Mi verificación
  privada('mi-empresa.show', async (c) => {
    const e = await miEmpresa(c)
    const propio = e.tipo === 'fabricante'
      ? { identificador: e.ruc, etiqueta_identificador: 'RUC', rubro: e.rubro, punto_produccion: e.punto_produccion, cuenta: solo(e, CUENTA) }
      : { identificador: e.rif, etiqueta_identificador: 'RIF', pais: e.pais }
    return { ...solo(e, ['tipo', 'razon_social', 'contacto', 'contacto_cargo', 'correo', 'telefono', 'ciudad', 'estado', 'fecha_alta']), plan: (await presentarPlanes(null, e.plan_id))[0], ...propio, documentos: await expediente(e.tipo, e.id) }
  })
  privada('mi-empresa.update', async (c) => {
    const e = await miEmpresa(c)
    const esFabricante = e.tipo === 'fabricante'
    const d = await validar(c.r.body, {
      contacto: [obligatorio, texto, maximo(120)], contacto_cargo: [texto, maximo(80)], telefono: [texto, maximo(40), TELEFONO], correo: [correo, maximo(160)], ciudad: [obligatorio, texto, maximo(80)],
      punto_produccion: esFabricante ? [obligatorio, texto, maximo(200)] : [prohibido, texto, maximo(200)], ...(esFabricante ? reglasCuenta : {}),
    }, { mensajes: MENSAJES_CUENTA, nombres: { contacto: 'persona de contacto', telefono: 'teléfono', punto_produccion: 'punto de producción', contacto_cargo: 'cargo', ...NOMBRES_CUENTA } })
    const cambioCuenta = esFabricante && CUENTA.some((k) => d[k] !== undefined && d[k] !== e[k])
    // E93: con una sesión robada no se puede desviar el dinero de la empresa.
    if (cambioCuenta) await exigirClave(c, 'Para cambiar la cuenta bancaria escribe tu contraseña actual.')
    await transaccion(async (tx) => {
      await actualizar(tx, TABLA[e.tipo], e.id, { ...d, updated_by: c.usuario.id })
      await anotar(tx, c, `Actualizó los datos de «${e.razon_social}»`, 'Mi cuenta', [ENTIDAD[e.tipo], e.id])
      if (cambioCuenta) await anotar(tx, c, `Cambió la cuenta bancaria de «${e.razon_social}»`, 'Mi cuenta', [ENTIDAD[e.tipo], e.id])
    })
    // D-26: un cambio de cuenta puede ser un fraude: se avisa a quien paga.
    if (cambioCuenta) await avisarModulo('pagos_fabricante', `${e.razon_social} cambió su cuenta bancaria. Confírmala antes del próximo pago.`, '/pagos-fabricante')
    if (cambioCuenta) await avisarCambio(e, c.usuario)
    return { message: 'Datos guardados.' }
  })
  privada('mi-empresa.documentos', async (c) => {
    const e = await miEmpresa(c)
    await recibirDocumento(c, e.tipo, e.id)
    c.respuesta.code(201)
    return { message: 'Documento enviado a revisión.' }
  })
  privada('mi-empresa.verificacion', async (c) => {
    const e = await miEmpresa(c)
    if (e.tipo !== 'fabricante') throw new ErrorApi(403, 'No tienes permiso para realizar esta acción.')
    const [documentos, evaluacion, criterios] = await Promise.all([expediente('fabricante', e.id), evaluacionDe(e.id), criteriosDe(e.id)])
    return { estado: e.estado, documentos, documentos_verificados: evaluacion.documentos_verificados, criterios: criterios.map(({ nombre, puntaje }) => ({ nombre, puntaje })) }
  })

  const comprador = async (c: Contexto) => { await miEmpresa(c); return miEmpresa(c, 'comprador') }
  privada('mi-empresa.direcciones', async (c) => {
    const e = await comprador(c)
    return base.filas('SELECT id, nombre, direccion, principal FROM direcciones_entrega WHERE comprador_id = $1 AND deleted_at IS NULL ORDER BY principal DESC, nombre, id', [e.id])
  })
  privada('mi-empresa.direcciones.store', async (c) => {
    const e = await comprador(c)
    const d = await validar(c.r.body, { nombre: [obligatorio, texto, maximo(120)], direccion: [texto, maximo(255)] },
      { mensajes: { 'nombre.required': 'Indica un nombre.' }, nombres: { direccion: 'dirección y ciudad' } })
    await transaccion(async (tx) => {
      await empresa('comprador', e.id, tx, true)
      const hay = await tx.una('SELECT 1 FROM direcciones_entrega WHERE comprador_id = $1 AND deleted_at IS NULL LIMIT 1', [e.id])
      const id = await insertar(tx, 'direcciones_entrega', { ...d, comprador_id: e.id, principal: !hay, created_by: c.usuario.id, updated_by: c.usuario.id })
      await anotar(tx, c, `Agregó la dirección de entrega «${d.nombre}»`, 'Mi cuenta', ['DireccionEntrega', id])
    })
    c.respuesta.code(201)
    return { message: 'Dirección agregada.' }
  })
  privada('mi-empresa.direcciones.principal', async (c) => {
    const e = await comprador(c)
    await transaccion(async (tx) => {
      await empresa('comprador', e.id, tx, true)
      if (!(await tx.una('SELECT 1 FROM direcciones_entrega WHERE id = $1 AND comprador_id = $2 AND deleted_at IS NULL', [c.id, e.id]))) throw new ErrorApi(404, 'El registro no existe.')
      await tx.ejecutar('UPDATE direcciones_entrega SET principal = (id = $2), updated_by = $3, updated_at = now() AT TIME ZONE \'America/Lima\' WHERE comprador_id = $1 AND deleted_at IS NULL', [e.id, c.id, c.usuario.id])
    })
    return { message: 'Dirección principal actualizada.' }
  })

  // --- Archivos privados y ventana de una empresa
  privada('archivos.documento', async (c) => {
    const d = await base.una('SELECT * FROM empresa_documentos WHERE id = $1 AND deleted_at IS NULL', [c.id])
    if (!d) throw new ErrorApi(404, 'El registro no existe.')
    const e = c.usuario.empresa
    const niveles = await nivelesDe(c.usuario)
    const permitido = esInterno(c.usuario) ? (d.documentable_type === 'fabricante' ? ['evaluacion', 'fabricantes'] : ['compradores']).some((m) => niveles.has(m)) : e?.tipo === d.documentable_type && e?.id === d.documentable_id
    if (!permitido) throw new ErrorApi(403, 'No tienes permiso para ver este documento.')
    return entregar(c.r, c.respuesta, d.ruta, d.mime, { nombre: d.nombre_original })
  })
  privada('empresas.show', ventanaEmpresa, { formas: { tipo: '^(?:comprador|fabricante)$' } })
}

/** Correo a la empresa y a sus usuarios, sin depender de sus preferencias: si no fueron ellos, deben saberlo cuanto antes. */
async function avisarCambio(e: Fila, autor: { name: string }): Promise<void> {
  const usuarios = await base.filas<{ name: string; email: string }>('SELECT name, email FROM users WHERE fabricante_id = $1 AND deleted_at IS NULL ORDER BY id', [e.id])
  const destinos = new Map([...(e.correo ? [[String(e.correo).toLowerCase(), e.razon_social] as const] : []), ...usuarios.map((u) => [u.email.toLowerCase(), u.name] as const)])
  for (const [para, nombre] of destinos) void enviarCorreo({ para, asunto: `${config.nombre}: cambió tu cuenta bancaria`, nombre, lineas: [`${autor.name} cambió la cuenta bancaria de ${e.razon_social}. Si no lo reconoces, cambia tu contraseña y comunícate con JCB de inmediato.`] })
}

/** Recibe un documento de empresa del formulario y lo guarda por verificar. */
const recibirDocumento = (c: Contexto, tipo: Tipo, id: number) => conFormulario(c.r, FORMULARIO_DOCUMENTO, async (cuerpo) => {
  const d = await validar(cuerpo, { tipo: [obligatorio, existe(existeTipoDocumento(tipo))], archivo: [obligatorio, ...reglasDocumento] }, { nombres: { tipo: 'tipo de documento' } })
  // E99: cada envío guarda un archivo nuevo.
  if (await contar(`documentos:${tipo}:${id}`, 3600) > 40) throw new ErrorApi(429, 'Enviaste muchos documentos en poco tiempo. Inténtalo de nuevo en una hora.')
  await subirDocumento(c, tipo, id, d.tipo, d.archivo as Archivo)
})

async function detalleEvaluacion(id: number) {
  const f = await empresa('fabricante', id)
  const [documentos, criterios, evaluacion, motivo] = await Promise.all([expediente('fabricante', id), criteriosDe(id), evaluacionDe(id), motivoNoAprobable(id)])
  return {
    fabricante: { ...solo(f, ['id', 'razon_social', 'ruc', 'rubro', 'punto_produccion', 'ciudad', 'estado', 'contacto', 'contacto_cargo', 'telefono', 'correo']), persona: solo(f, PERSONA), cuenta: solo(f, CUENTA) },
    documentos, criterios, puntaje: evaluacion.puntaje, documentos_verificados: evaluacion.documentos_verificados, motivo_no_aprobable: motivo,
    acciones: Object.entries({ aprobar: 'Aprobado', pedir_informacion: 'En revisión', rechazar: 'Rechazado' }).filter(([, destino]) => puedePasar('fabricante', f.estado, destino)).map(([a]) => a),
  }
}
async function documentosComprador(id: number) {
  const e = await empresa('comprador', id)
  const [faltan, documentos] = await Promise.all([sinVerificar('comprador', id), expediente('comprador', id)])
  return { comprador: solo(e, ['id', 'razon_social', 'rif', 'estado']), persona: solo(e, PERSONA), direccion: e.direccion, rubro: e.rubro, faltan, documentos }
}
const ETAPAS = ['Pendiente de anticipo', 'Anticipo confirmado', 'Producción iniciada', 'Control de calidad', 'Despachado desde Gamarra', 'Recibido en JCB', 'Entregado al comprador']
const VEN_ORDENES = ['ordenes', 'advance', 'recepcion', 'planificacion', 'almacen', 'envios', 'pagos_fabricante', 'trading']
/**
 * Ventana de una empresa (D-38): lo que el usuario ya puede ver de ella en Cotizaciones y Órdenes.
 * Nunca entrega datos de contacto, documentos ni cuentas.
 */
async function ventanaEmpresa({ usuario, ids }: Contexto) {
  const tipo = ids[0] as Tipo
  const id = Number(ids[1])
  const propia = usuario.empresa
  const niveles = await nivelesDe(usuario)
  const e = await base.una(`SELECT e.id, e.razon_social, e.rubro, e.ciudad, e.estado, e.fecha_alta, p.nombre AS plan FROM ${TABLA[tipo]} e LEFT JOIN planes p ON p.id = e.plan_id WHERE e.id = $1 AND e.deleted_at IS NULL`, [id])
  const visibles = (modulos: string[]) => (propia ? `AND x.${propia.tipo}_id = ${propia.id}` : modulos.some((m) => niveles.has(m)) ? '' : 'AND false')
  // El fabricante ve el valor de la mercadería; el comprador y JCB, el total del comprador.
  const total = propia?.tipo === 'fabricante' ? 'x.valor_mercaderia' : 'x.total_comprador'
  const [ordenes, cotizaciones, suma] = await Promise.all([
    base.filas(`SELECT x.id, x.codigo, pr.nombre AS producto, x.cantidad, x.hito_actual, x.cancelada_at, ${total}::float8 AS total FROM ordenes x JOIN productos pr ON pr.id = x.producto_id
      WHERE x.${tipo}_id = $1 AND x.deleted_at IS NULL ${visibles(VEN_ORDENES)} ORDER BY x.id DESC`, [id]),
    base.filas(`SELECT x.id, x.codigo, pr.nombre AS producto, x.cantidad, x.estado FROM cotizaciones x JOIN productos pr ON pr.id = x.producto_id
      WHERE x.${tipo}_id = $1 AND x.deleted_at IS NULL ${visibles(['cotizaciones'])} ORDER BY x.id DESC`, [id]),
    base.una(`SELECT COALESCE(sum(${total}), 0)::float8 AS monto FROM ordenes x WHERE x.${tipo}_id = $1 AND x.deleted_at IS NULL AND x.cancelada_at IS NULL ${visibles(VEN_ORDENES)}`, [id]),
  ])
  // Una empresa solo abre a otra con la que ya trató; el comprador, además, a los fabricantes aprobados (ya están en el catálogo).
  const publico = propia?.tipo === 'comprador' && tipo === 'fabricante' && e?.estado === 'Aprobado'
  const esPropia = propia?.tipo === tipo && propia.id === id
  if (!e || (propia && !publico && !esPropia && !cotizaciones.length && !ordenes.length)) throw new ErrorApi(404, 'La empresa no existe o aún no tienes operaciones con ella.')
  return {
    id, tipo, razon_social: e.razon_social, rubro: e.rubro,
    // La ciudad del fabricante está protegida para las otras empresas, igual que en el catálogo.
    ciudad: tipo === 'comprador' || !propia ? e.ciudad : null,
    plan: e.plan, estado: propia ? null : e.estado, desde: e.fecha_alta, calificacion: tipo === 'fabricante' ? await calificacionDe(id) : null,
    indicadores: { cotizaciones: cotizaciones.length, ordenes: ordenes.length, en_curso: ordenes.filter((o) => !o.cancelada_at && o.hito_actual < 6).length, monto: suma!.monto },
    ordenes: ordenes.slice(0, 5).map(({ hito_actual: hito, cancelada_at: cancelada, ...o }) => ({ ...o, etapa: cancelada ? 'Cancelada' : ETAPAS[hito] ?? ETAPAS[0] })),
    cotizaciones: cotizaciones.slice(0, 5),
  }
}
