import { crearApp } from './app.ts'
import { grupo } from './base.ts'
import { config } from './config.ts'
import { redis } from './limites.ts'
import { migrar } from './migrar.ts'
import { programarTareas } from './tareas.ts'

const hechas = await migrar()
if (hechas.length) console.info(`Estructura de la base al día: ${hechas.join(', ')}`)
const app = await crearApp()
await app.listen({ port: config.puerto, host: process.env.HOST ?? '127.0.0.1' })
console.info(`API en http://127.0.0.1:${config.puerto}`)
const detenerTareas = config.tareas ? programarTareas() : async () => {}

for (const senal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(senal, async () => {
    await app.close()
    await detenerTareas()
    await Promise.allSettled([grupo.end(), redis.quit()])
    process.exit(0)
  })
}
