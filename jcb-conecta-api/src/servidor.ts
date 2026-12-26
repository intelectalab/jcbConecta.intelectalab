import { crearApp } from './app.ts'
import { grupo } from './base.ts'
import { config } from './config.ts'
import { redis } from './limites.ts'

const app = await crearApp()
await app.listen({ port: config.puerto, host: process.env.HOST ?? '127.0.0.1' })
console.info(`API en http://127.0.0.1:${config.puerto}`)

for (const senal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(senal, async () => {
    await app.close()
    await Promise.allSettled([grupo.end(), redis.quit()])
    process.exit(0)
  })
}
