import { resolve } from 'node:path'

/** Configuración del servidor, leída una sola vez de las variables de entorno. */
const env = process.env

function obligatoria(nombre: string): string {
  const v = env[nombre]
  if (!v) throw new Error(`Falta la variable de entorno ${nombre}.`)
  return v
}
const numero = (nombre: string, porDefecto: number) => {
  const n = Number(env[nombre] ?? porDefecto)
  if (!Number.isFinite(n)) throw new Error(`La variable ${nombre} debe ser un número.`)
  return n
}
const lista = (v: string | undefined) => (v ?? '').split(',').map((x) => x.trim()).filter(Boolean)

export const config = {
  puerto: numero('PUERTO', 4000),
  laravelUrl: (env.LARAVEL_URL ?? 'http://127.0.0.1:8000').replace(/\/$/, ''),
  llave: Buffer.from(obligatoria('APP_KEY').replace(/^base64:/, ''), 'base64'),
  // Laravel firma los enlaces de fotos y videos con el texto completo de la llave, sin decodificar.
  llaveTexto: obligatoria('APP_KEY'),
  /** Disco privado, compartido con Laravel. */
  archivos: resolve(env.ARCHIVOS_RUTA ?? '../jcb-conecta-backend/storage/app/private'),
  nombre: env.APP_NAME ?? 'JCB CONECTA',
  frontend: lista(env.FRONTEND_URL ?? 'http://localhost:3010'),
  base: {
    host: env.PG_HOST ?? '127.0.0.1', port: numero('PG_PUERTO', 5442), database: env.PG_BASE ?? 'jcb_conecta',
    user: env.PG_USUARIO ?? 'jcb', password: obligatoria('PG_CLAVE'), max: numero('PG_CONEXIONES', 10),
  },
  redisUrl: env.REDIS_URL ?? 'redis://127.0.0.1:6390/0',
  correo: {
    modo: env.CORREO_MODO ?? 'log', host: env.CORREO_HOST ?? '', puerto: numero('CORREO_PUERTO', 587),
    usuario: env.CORREO_USUARIO ?? '', clave: env.CORREO_CLAVE ?? '', remitente: env.CORREO_REMITENTE ?? 'no-responder@jcbconecta.local',
  },
  whatsappModo: env.WHATSAPP_MODO ?? 'prueba',
  whatsapp: { token: env.WHATSAPP_TOKEN ?? '', numeroId: env.WHATSAPP_NUMERO_ID ?? '', version: env.WHATSAPP_VERSION ?? 'v21.0' },
  // log: no se envía; firebase: se envía con el archivo de la cuenta de servicio; apagado.
  push: { modo: env.FCM_MODO ?? 'log', credenciales: env.FCM_CREDENCIALES ?? '' },
  seguridad: {
    loginMaxIntentos: numero('LOGIN_MAX_INTENTOS', 5),
    loginBloqueoSegundos: 60,
    loginMaxPorIp: numero('LOGIN_MAX_POR_IP', 20),
    loginMaxPorCorreo: numero('LOGIN_MAX_POR_CORREO', 10),
    loginBloqueoCorreoMinutos: numero('LOGIN_BLOQUEO_CORREO_MINUTOS', 15),
    dosPasosMaxIntentos: 5,
    dosPasosBloqueoMinutos: 15,
    inactividadMinutos: numero('SESION_INACTIVIDAD_MINUTOS', 30),
    tokenTemporalMinutos: 10,
    tokenMinutos: numero('TOKEN_VENCIMIENTO_MINUTOS', 720),
    // D-24: cuentas de prueba compartidas. En producción debe quedar vacío.
    dosPasosExceptuados: lista(env.DOS_PASOS_EXCEPTUADOS).map((c) => c.toLowerCase()),
    rondasClave: numero('BCRYPT_ROUNDS', 12),
  },
  recuperarMinutos: 60,
  crearClaveMinutos: 72 * 60,
}
