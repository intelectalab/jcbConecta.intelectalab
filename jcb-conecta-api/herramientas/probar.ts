import { spawn } from 'node:child_process'
import { readdirSync, statSync } from 'node:fs'
import pg from 'pg'

/** Corre las pruebas en cuatro grupos a la vez. Cada grupo usa una copia de la base de pruebas, que se borra al terminar. */
const e = process.env
const MODELO = 'jcb_conecta_prueba'
const GRUPOS = 4
/** `npm test -- paginas pagos` corre solo esos archivos. */
const pedidos = process.argv.slice(2)
const c = new pg.Client({ host: e.PG_HOST, port: Number(e.PG_PUERTO), user: e.PG_USUARIO, password: e.PG_CLAVE ?? '', database: 'postgres' })
await c.connect()
// Los archivos más grandes se reparten primero, cada uno al grupo con menos trabajo.
const grupos = Array.from({ length: GRUPOS }, (_, i) => ({ n: i + 1, peso: 0, archivos: [] as string[] }))
for (const a of readdirSync('pruebas').filter((f) => f.endsWith('.test.ts') && (!pedidos.length || pedidos.includes(f.slice(0, -8)))).map((f) => ({ f: `pruebas/${f}`, peso: statSync(`pruebas/${f}`).size })).sort((x, y) => y.peso - x.peso)) {
  const g = grupos.sort((x, y) => x.peso - y.peso)[0]!
  g.peso += a.peso; g.archivos.push(a.f)
}
const conArchivos = grupos.filter((g) => g.archivos.length)
let fallas = 0
let aprobadas = 0
try {
  for (const g of conArchivos) { await c.query(`DROP DATABASE IF EXISTS ${MODELO}_${g.n} WITH (FORCE)`); await c.query(`CREATE DATABASE ${MODELO}_${g.n} TEMPLATE ${MODELO}`) }
  await Promise.all(conArchivos.map((g) => new Promise<void>((listo) => {
    const p = spawn(process.execPath, ['--test', '--test-concurrency=1', '--test-reporter=spec', ...g.archivos], { env: { ...e, GRUPO: String(g.n), NODE_NO_WARNINGS: '1' } })
    let texto = ''
    p.stdout.on('data', (d) => { texto += d }); p.stderr.on('data', (d) => { texto += d })
    p.on('close', (codigo) => {
      aprobadas += Number(/pass (\d+)/.exec(texto)?.[1] ?? 0)
      if (codigo) { fallas++; console.log(`--- ${g.archivos.join(', ')}\n${texto.slice(Math.max(0, texto.indexOf('failing tests')))}`) }
      listo()
    })
  })))
} finally {
  for (const g of conArchivos) await c.query(`DROP DATABASE IF EXISTS ${MODELO}_${g.n} WITH (FORCE)`)
  await c.end()
}
console.log(`${aprobadas} pruebas aprobadas. ${fallas ? `${fallas} grupos con fallas.` : 'Sin fallas.'}`)
process.exitCode = fallas ? 1 : 0
