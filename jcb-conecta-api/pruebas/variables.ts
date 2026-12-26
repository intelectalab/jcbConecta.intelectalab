import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/** Disco privado de las pruebas: una carpeta temporal que se borra al terminar. */
export const DISCO = mkdtempSync(join(tmpdir(), 'conecta-disco-'))
// Las pruebas nunca usan la base de trabajo: se fija antes de cargar la aplicación. Este archivo va siempre primero.
// Cada grupo de «npm test» usa su propia base y su propio Redis, para correr a la vez sin estorbarse.
export const GRUPO = Math.trunc(Number(process.env.GRUPO ?? 0))
Object.assign(process.env, { NODE_ENV: 'test', PG_BASE: GRUPO ? `jcb_conecta_prueba_${GRUPO}` : 'jcb_conecta_prueba', REDIS_URL: `redis://127.0.0.1:6390/${15 - (GRUPO ? GRUPO + 2 : 0)}`, BCRYPT_ROUNDS: '4',
  DOS_PASOS_EXCEPTUADOS: 'prueba.compartida@prueba.local,finanzas@prueba.local,gerencia@prueba.local', CORREO_MODO: 'log', WHATSAPP_MODO: 'prueba', FCM_MODO: 'log', ARCHIVOS_RUTA: DISCO })
