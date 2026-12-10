// Exporta la autoayuda de empresas de la web a la app, para que las dos usen el mismo texto.
// Uso, desde jcb-conecta-app:  node tool/exportar_ayuda.mjs
// Correrlo cada vez que cambie jcb-conecta-frontend/src/ayuda/contenido/empresas.js.
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const origen = resolve('../jcb-conecta-frontend/src/ayuda/contenido/empresas.js')
const { default: contenido } = await import(pathToFileURL(origen).href)
writeFileSync('assets/ayuda/empresas.json', JSON.stringify(contenido, null, 1) + '\n')
console.log(`Ayuda exportada: ${Object.keys(contenido).length} pantallas`)
