import { agrupados, cambiarAjustes } from '../ajustes.ts'
import { entregar, FORMULARIO_LOGO } from '../archivos.ts'
import { actualizar, base, insertar, parecido, transaccion } from '../base.ts'
import { anotar } from '../bitacora.ts'
import { VISIBLE } from '../catalogo.ts'
import contrato from '../contrato.json' with { type: 'json' }
import { visibles as cotizacionesVisibles } from '../cotizaciones.ts'
import { disenoVigente, exigirDisenador, guardarDiseno, logoVigente } from '../diseno.ts'
import { cambiarNivel, cambiarUsuario, crearUsuario, matriz, pantallaEquipo, reenviarAcceso, rolInterno, usuarioDe } from '../equipo.ts'
import { ErrorApi, errorValidacion } from '../errores.ts'
import { enTexto, hoy, paraBase } from '../fechas.ts'
import { conFormulario } from '../formulario.ts'
import { etapa, visibles as ordenesVisibles } from '../ordenes.ts'
import { paginar } from '../paginar.ts'
import { entidadesDe, listarPapelera, restaurar } from '../papelera.ts'
import { NIVELES, puede } from '../permisos.ts'
import type { Contexto, creadorDeRutas } from '../ruta.ts'
import { BASES } from '../tributos.ts'
import { esAdministrador, esInterno, type Usuario } from '../usuario.ts'
import { booleano, correo, desde, entero, existe, fecha, hasta, lista, maximo, minimo, numerico, obligatorio, si, texto, unico, uno, validar } from '../validar.ts'

const PAISES = ['Perú', 'Venezuela']
const AJUSTES = 'Configuración'

/** Bitácora, búsqueda global, configuración (parámetros, impuestos y feriados), equipo, papelera y política de privacidad pública. */
export function rutasSistema({ privada, publica }: ReturnType<typeof creadorDeRutas>): void {
  publica('publico.privacidad', async () => contrato.privacidad_publica)
  // Diseño de la web (D-52): se lee antes de ingresar y solo lo cambian los administradores.
  publica('publico.diseno', () => disenoVigente())
  publica('publico.diseno.logo', async ({ r, respuesta }) => entregar(r, respuesta, await logoVigente(), 'image/png', { cache: 'public, max-age=31536000, immutable' }))
  privada('diseno.update', async (c) => {
    exigirDisenador(c)
    await conFormulario(c.r, FORMULARIO_LOGO, (cuerpo) => guardarDiseno(c, cuerpo))
    return { message: 'Diseño publicado para todos.', diseno: await disenoVigente() }
  })

  privada('bitacora.index', async ({ r }) => {
    const d = await validar(r.query, { q: [texto, maximo(100)], por_pagina: [entero, desde(10), hasta(100)] })
    // E100: cada persona puede cambiar su nombre; el correo dice quién fue.
    return paginar(r, Number(d.por_pagina ?? 25), 'id, fecha, usuario, (SELECT u.email FROM users u WHERE u.id = bitacora.user_id) AS correo, accion, modulo', `FROM bitacora WHERE ($1::text IS NULL OR ${['accion', 'usuario', 'modulo'].map((k) => parecido(k, 1)).join(' OR ')})`, 'fecha DESC, id DESC', [d.q ? `%${d.q}%` : null])
  })
  privada('buscar', async ({ r, usuario }) => buscar(usuario, (await validar(r.query, { q: [obligatorio, texto, minimo(2), maximo(100)] })).q))

  // --- Configuración
  privada('configuracion.index', () => agrupados('configuracion'))
  privada('configuracion.update', async (c) => {
    await cambiarAjustes(c, 'configuracion', (await validar(c.r.body, { valores: [obligatorio, lista] })).valores)
    return { message: 'Configuración guardada.', grupos: await agrupados('configuracion') }
  })

  /** Impuestos por país (D-36, V9). No se borran: se desactivan. */
  privada('tributos.index', async () => ({ paises: PAISES, bases: BASES, tributos: await base.filas('SELECT id, pais, nombre, tasa::float8 AS tasa, base, nota, activo FROM tributos ORDER BY pais, orden, id') }))
  const guardarTributo = async (c: Contexto, id?: number) => {
    if (id && !(await base.una('SELECT 1 FROM tributos WHERE id = $1', [id]))) throw new ErrorApi(404, 'El registro no existe.')
    const pais = (c.r.body as { pais?: unknown } | undefined)?.pais
    const repetido = (nombre: string) => (typeof pais === 'string' ? base.una('SELECT 1 FROM tributos WHERE nombre = $1 AND pais = $2 AND id <> $3', [nombre, pais, id ?? 0]) : Promise.resolve(undefined))
    const d = await validar(c.r.body, { pais: [obligatorio, uno(PAISES)], nombre: [obligatorio, texto, maximo(80), unico(repetido)], tasa: [numerico, desde(0), hasta(200)], base: [obligatorio, uno(Object.keys(BASES))], nota: [texto, maximo(300)], activo: [obligatorio, booleano] },
      { mensajes: { 'nombre.unique': 'Ese país ya tiene un impuesto con ese nombre.' }, nombres: { pais: 'país', base: 'base de cálculo' } })
    const activo = si(d.activo)
    if (activo && d.tasa == null) throw errorValidacion({ tasa: 'Escribe la tasa antes de activarlo.' })
    const datos = { pais: d.pais, nombre: d.nombre, tasa: d.tasa ?? null, base: d.base, nota: d.nota ?? null, activo }
    const nuevo = await transaccion(async (tx) => {
      if (id) await actualizar(tx, 'tributos', id, datos)
      const registro = id ?? await insertar(tx, 'tributos', { ...datos, orden: (await tx.una('SELECT COALESCE(max(orden), 0) + 1 AS n FROM tributos'))!.n })
      const { tasa } = (await tx.una('SELECT tasa::float8 AS tasa FROM tributos WHERE id = $1', [registro]))!
      await anotar(tx, c, `${id ? 'Modificó' : 'Agregó'} el impuesto «${d.nombre}» de ${d.pais}: ${tasa === null ? 'sin tasa' : `${tasa} %`}, ${activo ? 'activo' : 'inactivo'}`, AJUSTES, ['Tributo', registro])
      return registro
    })
    if (!id) c.respuesta.code(201)
    return { message: 'Impuesto guardado.', id: nuevo }
  }
  privada('tributos.store', (c) => guardarTributo(c))
  privada('tributos.update', (c) => guardarTributo(c, c.id))

  /** Feriados (P-60): no cuentan como días hábiles en los plazos de los casos. */
  privada('feriados.index', async ({ r }) => {
    const anio = Number.parseInt(String((r.query as { anio?: string }).anio ?? ''), 10) || Number(hoy().slice(0, 4))
    return { anio, feriados: await base.filas('SELECT id, fecha, descripcion FROM feriados WHERE deleted_at IS NULL AND extract(year FROM fecha) = $1 ORDER BY fecha', [anio]) }
  })
  privada('feriados.store', async (c) => {
    const d = await validar(c.r.body, { fecha: [obligatorio, fecha, unico((v: string) => (Number.isNaN(Date.parse(v)) ? Promise.resolve(undefined) : base.una('SELECT 1 FROM feriados WHERE fecha = $1::date AND deleted_at IS NULL', [v.slice(0, 10)])))], descripcion: [obligatorio, texto, maximo(120)] },
      { mensajes: { 'fecha.unique': 'Ya hay un feriado en esa fecha.' } })
    const dia = d.fecha.slice(0, 10)
    const id = await transaccion(async (tx) => {
      // E67: si ese día ya tuvo un feriado que se quitó, vuelve con la nueva descripción.
      const quitado = await tx.una('SELECT id FROM feriados WHERE fecha = $1 AND deleted_at IS NOT NULL FOR UPDATE', [dia])
      if (quitado) await actualizar(tx, 'feriados', quitado.id, { descripcion: d.descripcion, deleted_at: null, updated_by: c.usuario.id })
      const n = quitado?.id ?? await insertar(tx, 'feriados', { fecha: dia, descripcion: d.descripcion, created_by: c.usuario.id, updated_by: c.usuario.id })
      await anotar(tx, c, `Agregó el feriado ${enTexto(dia)} (${d.descripcion})`, AJUSTES, ['Feriado', n])
      return n
    })
    c.respuesta.code(201)
    return { message: 'Feriado agregado.', id }
  })
  privada('feriados.destroy', async (c) => {
    await transaccion(async (tx) => {
      const f = await tx.una('SELECT id, fecha, descripcion FROM feriados WHERE id = $1 AND deleted_at IS NULL FOR UPDATE', [c.id])
      if (!f) throw new ErrorApi(404, 'El registro no existe.')
      await actualizar(tx, 'feriados', f.id, { deleted_at: paraBase() })
      await anotar(tx, c, `Quitó el feriado ${enTexto(f.fecha)} (${f.descripcion})`, AJUSTES, ['Feriado', f.id])
    })
    return { message: 'Feriado quitado. Puedes restaurarlo desde la Papelera.' }
  })

  // --- Equipo y permisos
  privada('equipo.index', () => pantallaEquipo())
  // E89: crear personas, cambiar su rol o los permisos permite darse acceso total; no basta el nivel «Editar» en Equipo.
  const soloAdministrador = (c: Contexto) => { if (!esAdministrador(c.usuario)) throw new ErrorApi(403, 'Solo un Administrador puede cambiar el equipo y sus permisos.') }
  privada('equipo.store', async (c) => {
    soloAdministrador(c)
    const d = await validar(c.r.body, { nombre: [obligatorio, texto, maximo(160)], correo: [obligatorio, correo, maximo(160), unico((v) => base.una('SELECT 1 FROM users WHERE email = $1', [v]))], rol_id: [obligatorio, existe(rolInterno)] })
    const id = await crearUsuario(c, { nombre: d.nombre, correo: d.correo, rol: (await rolInterno(d.rol_id))! })
    c.respuesta.code(201)
    return { message: 'Usuario agregado. Le enviamos un correo para crear su contraseña.', id }
  })
  privada('equipo.update', async (c) => {
    soloAdministrador(c)
    const u = await usuarioDe(c.id)
    const d = await validar(c.r.body, { rol_id: [existe(rolInterno)], activo: [booleano] })
    await cambiarUsuario(c, u, { rol: d.rol_id == null ? undefined : await rolInterno(d.rol_id), activo: d.activo == null ? undefined : si(d.activo) })
    return { message: 'Usuario actualizado.' }
  })
  privada('equipo.reenviar-acceso', async ({ id }) => {
    const u = await usuarioDe(id)
    await reenviarAcceso(u)
    return { message: `Enlace de acceso enviado a ${u.email}.` }
  })
  privada('equipo.permisos', () => matriz())
  privada('equipo.permisos.guardar', async (c) => {
    soloAdministrador(c)
    const d = await validar(c.r.body, { rol_id: [obligatorio, existe(rolInterno)], modulo: [obligatorio, texto, existe((v) => base.una('SELECT 1 FROM modulos WHERE clave = $1', [v]))], nivel: [uno(NIVELES)] })
    await cambiarNivel(c, (await rolInterno(d.rol_id))!, d.modulo, d.nivel ?? null)
    return { message: 'Permiso actualizado.' }
  })

  // --- Papelera
  const formas = { entidad: '^[^/]+$' }
  privada('papelera.entidades', async ({ usuario }) => entidadesDe(usuario))
  privada('papelera.index', async ({ r, usuario, ids }) => {
    const { q } = await validar(r.query, { q: [texto, maximo(100)] })
    return listarPapelera(r, usuario, ids[0]!, q ?? null)
  }, { formas })
  privada('papelera.restaurar', async (c) => {
    await restaurar(c, c.ids[0]!, Number(c.ids[1]))
    return { message: 'Registro restaurado.' }
  }, { formas })
}

/** Búsqueda global (Ctrl+K): cada sección, según lo que la persona puede ver, con hasta cinco resultados. */
async function buscar(u: Usuario, q: string): Promise<Record<string, unknown>> {
  const e = u.empresa
  const interno = esInterno(u)
  const res: Record<string, unknown> = {}
  const traer = (sql: string, orden: string) => base.filas(`${sql} ORDER BY ${orden} LIMIT 5`, [`%${q}%`])
  const productos = interno && puede(u, 'catalogo_moderacion') ? 'true' : e?.tipo === 'fabricante' ? `p.fabricante_id = ${Number(e.id)}` : e?.tipo === 'comprador' && puede(u, 'catalogo') ? `${VISIBLE} AND f.deleted_at IS NULL` : null
  if (productos) res.productos = await traer(`SELECT p.id, p.nombre AS titulo, concat(f.razon_social, ' · ', p.estado) AS detalle FROM productos p JOIN fabricantes f ON f.id = p.fabricante_id WHERE p.deleted_at IS NULL AND ${productos} AND ${parecido('p.nombre', 1)}`, 'p.id')
  const fabricantes = interno && puede(u, 'fabricantes') ? 'true' : e?.tipo === 'comprador' && puede(u, 'fabricantes_verificados') ? "estado = 'Aprobado'" : null
  if (fabricantes) res.fabricantes = await traer(`SELECT id, razon_social AS titulo, concat(rubro, ' · ', estado) AS detalle FROM fabricantes WHERE deleted_at IS NULL AND ${fabricantes} AND ${parecido('razon_social', 1)}`, 'id')
  if (interno && puede(u, 'compradores')) res.compradores = await traer(`SELECT id, razon_social AS titulo, concat(ciudad, ' · ', estado) AS detalle FROM compradores WHERE deleted_at IS NULL AND ${parecido('razon_social', 1)}`, 'id')
  // E17: con la misma visibilidad que sus pantallas y enlace directo.
  const rutaOrdenes = puede(u, 'ordenes') ? '/ordenes' : puede(u, 'mis_ordenes') ? '/mis-ordenes' : null
  if (rutaOrdenes) {
    res.ordenes = (await traer(`SELECT o.id, o.codigo, o.hito_actual, o.cancelada_at, p.nombre FROM ordenes o JOIN productos p ON p.id = o.producto_id WHERE o.deleted_at IS NULL AND ${ordenesVisibles(u)} AND (${parecido('o.codigo', 1)} OR ${parecido('p.nombre', 1)})`, 'o.id DESC'))
      .map((o) => ({ id: o.id, titulo: `${o.codigo} · ${o.nombre}`, detalle: etapa(o), ruta: `${rutaOrdenes}/${o.id}` }))
  }
  const rutaCotizaciones = [['cotizaciones', '/cotizaciones'], ['mis_cotizaciones', '/mis-cotizaciones'], ['solicitudes', '/solicitudes']].find(([m]) => puede(u, m!))?.[1]
  if (rutaCotizaciones) {
    res.cotizaciones = (await traer(`SELECT q.id, q.codigo, q.estado, p.nombre FROM cotizaciones q JOIN productos p ON p.id = q.producto_id WHERE q.deleted_at IS NULL AND ${cotizacionesVisibles(u)} AND (${parecido('q.codigo', 1)} OR ${parecido('p.nombre', 1)})`, 'q.id DESC'))
      .map((x) => ({ id: x.id, titulo: `${x.codigo} · ${x.nombre}`, detalle: x.estado, ruta: `${rutaCotizaciones}?abrir=${x.id}` }))
  }
  return res
}
