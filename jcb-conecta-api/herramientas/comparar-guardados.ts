import { terminar } from './guardados/nucleo.ts'

/**
 * Hace los mismos guardados en Laravel y en Node, cada uno con su copia de la base, y compara las respuestas y lo que quedó en
 * las tablas. Nunca corre sobre la base de trabajo: las dos bases deben llamarse «cmp_…». Cada parte del cambio tiene su archivo
 * en «guardados»; empieza siempre con copias nuevas.
 * Uso: TOKENS="admin=…,comprador=…,fabricante=…" ARCHIVOS="foto.jpg,video.mp4,video-largo.mp4" node --env-file=.env herramientas/comparar-guardados.ts <Laravel> <Node> cmp_l cmp_n c2
 */
await import(`./guardados/${process.argv[6] ?? 'c2'}.ts`)
await terminar()
