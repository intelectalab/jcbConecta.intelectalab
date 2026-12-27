/*
  Marca: logo y paleta.
  - procesarLogo() quita el fondo de un logo, lo recorta y arma dos versiones:
    "claro" (para fondos oscuros) y "oscuro" (para fondos claros). Los colores de marca del logo no se tocan;
    solo cambian los blancos, grises y negros.
  - paletaDesde() arma todos los colores de la interfaz a partir de un color de acento y un color base.
  - aplicarPaleta() escribe esos colores en las variables CSS de index.css.
*/

export const PALETA_JCB = { acento: '#b88f51', base: '#1b2430' }
/** Diseño de fábrica, con la forma que envía la API. null = automático. */
export const DISENO_JCB = { version: 0, acento: null, base: null, lateral: null, boton: null, fondo: null, esquinas: null, letra: null, quitar_fondo: true, logo: null }

/* ---------- Conversión de colores ---------- */
export function hexARgb(hex) {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export const rgbAHex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')

export function rgbAHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, s, l]
}

export function hslAHex(h, s, l) {
  h = ((h % 360) + 360) % 360
  const k = (n) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))
  return rgbAHex(f(0) * 255, f(8) * 255, f(4) * 255)
}

const luminancia = (hex) => {
  const c = hexARgb(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}

export function contraste(a, b) {
  const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}

/** Oscurece o aclara el color hasta lograr el contraste pedido contra el fondo. Si ya lo tiene, no lo toca. */
function conContraste(hex, fondo, minimo) {
  if (contraste(hex, fondo) >= minimo) return hex
  const [h, s, l0] = rgbAHsl(...hexARgb(hex))
  const oscurecer = luminancia(fondo) > 0.5
  for (let l = l0; l >= 0 && l <= 1; l += oscurecer ? -0.01 : 0.01) {
    const c = hslAHex(h, s, l)
    if (contraste(c, fondo) >= minimo) return c
  }
  return oscurecer ? '#000000' : '#ffffff'
}

/* ---------- Paleta ---------- */

/** Base sugerida cuando el logo no trae un color oscuro: azul noche para acentos cálidos; el mismo tono, muy oscuro, para los demás. */
export function baseSugerida(acento) {
  const [h] = rgbAHsl(...hexARgb(acento))
  const calido = h < 75 || h >= 330
  return hslAHex(calido ? 215 : h, calido ? 0.28 : 0.3, 0.15)
}

/**
 * Todos los tokens de color de la interfaz a partir del acento y la base (menú lateral y botones).
 * lateral, boton y fondo son opcionales: reemplazan los que salen de la base, ajustados para que el texto se lea.
 */
export function paletaDesde({ acento, base, lateral, boton, fondo }) {
  const [hb, sb, lb] = rgbAHsl(...hexARgb(base))
  const tinta = lb > 0.3 ? hslAHex(hb, Math.min(sb, 0.5), 0.2) : base
  const ajusteL = (d) => hslAHex(hb, Math.min(sb, 0.45), Math.min(0.92, rgbAHsl(...hexARgb(tinta))[2] + d))
  // Fondos y bordes en el tono de la base (frío para el azul noche): el acento queda solo para marcar.
  const paleta = {
    fondo: hslAHex(hb, 0.22, 0.965),
    superficie: '#ffffff',
    'superficie-alt': hslAHex(hb, 0.2, 0.94),
    borde: hslAHex(hb, 0.16, 0.87),
    texto: hslAHex(hb, Math.min(sb, 0.25), 0.14),
    'texto-suave': hslAHex(hb, Math.min(sb, 0.1), 0.4),
    primario: tinta,
    'primario-hover': ajusteL(0.08),
    'primario-texto': contraste(tinta, '#ffffff') >= 4.5 ? '#ffffff' : '#111111',
    acento,
    'acento-fuerte': conContraste(acento, '#ffffff', 4.5),
    'acento-texto': contraste(acento, '#ffffff') >= 3 ? '#ffffff' : tinta,
    lateral: tinta,
    'lateral-hover': ajusteL(0.06),
    'lateral-borde': ajusteL(0.1),
    'lateral-texto': hslAHex(hb, Math.min(sb, 0.15), 0.82),
    'lateral-suave': hslAHex(hb, Math.min(sb, 0.12), 0.58),
  }
  if (fondo) {
    paleta.fondo = conContraste(fondo, paleta.texto, 12)
    const [h, s, l] = rgbAHsl(...hexARgb(paleta.fondo))
    paleta['superficie-alt'] = hslAHex(h, Math.min(s, 0.4), Math.max(0.88, l - 0.025))
    paleta.borde = hslAHex(h, Math.min(s, 0.3), Math.max(0.8, l - 0.095))
  }
  if (boton) {
    paleta.primario = boton
    const [h, s, l] = rgbAHsl(...hexARgb(conContraste(boton, '#ffffff', 4.5)))
    paleta['primario-hover'] = hslAHex(h, s, l > 0.25 ? l - 0.06 : l + 0.08)
  }
  if (lateral) {
    // El menú lleva letras y logo claros: necesita un fondo oscuro.
    const [h, s, l] = rgbAHsl(...hexARgb(conContraste(lateral, '#ffffff', 9)))
    Object.assign(paleta, { lateral: hslAHex(h, s, l), 'lateral-hover': hslAHex(h, s, l + 0.06), 'lateral-borde': hslAHex(h, s, l + 0.1),
      'lateral-texto': hslAHex(h, Math.min(s, 0.15), 0.82), 'lateral-suave': hslAHex(h, Math.min(s, 0.12), 0.58) })
  }
  // El diseño lo ven todos: con cualquier color elegido, los textos se deben poder leer.
  const legible = (clave, fondo, minimo) => { paleta[clave] = conContraste(paleta[clave], paleta[fondo] ?? fondo, minimo) }
  for (const k of ['primario', 'primario-hover']) legible(k, '#ffffff', 4.5)
  paleta['primario-texto'] = '#ffffff'
  legible('texto-suave', 'fondo', 4.5)
  legible('texto-suave', 'superficie-alt', 4.5)
  legible('lateral', '#ffffff', 9)
  legible('lateral-hover', '#ffffff', 7)
  legible('lateral-texto', 'lateral-hover', 4.5)
  legible('lateral-suave', 'lateral', 4.5)
  paleta['acento-lateral'] = conContraste(acento, paleta['lateral-hover'], 3)
  paleta['acento-primario'] = conContraste(acento, paleta.primario, 4.5)
  return paleta
}

/** Escribe la paleta en las variables CSS (--color-*). Sin paleta, vuelve a los valores de index.css. */
export function aplicarPaleta(paleta) {
  const raiz = document.documentElement.style
  for (const clave of Object.keys(paletaDesde(PALETA_JCB))) raiz.removeProperty(`--color-${clave}`)
  if (paleta) for (const [clave, valor] of Object.entries(paleta)) raiz.setProperty(`--color-${clave}`, valor)
}

const ESQUINAS = { rectas: ['0px', '0px'], redondeadas: ['0.625rem', '1rem'] }
const LETRA = { compacta: '93.75%', grande: '112.5%' }
/** Esquinas y tamaño de letra. Lo que no está en las listas vuelve a index.css. */
export function aplicarForma({ esquinas, letra }) {
  const raiz = document.documentElement.style
  const [control, tarjeta] = ESQUINAS[esquinas] ?? ['', '']
  raiz.setProperty('--radius-control', control)
  raiz.setProperty('--radius-tarjeta', tarjeta)
  raiz.fontSize = LETRA[letra] ?? ''
}

/* ---------- Logo ---------- */

const cargarImagen = (src) => new Promise((ok, falla) => {
  const img = new Image()
  // En desarrollo la API está en otro puerto: sin esto no se podrían leer los puntos del logo.
  img.crossOrigin = 'anonymous'
  img.onload = () => ok(img)
  img.onerror = () => falla(new Error('No se pudo leer la imagen.'))
  img.src = src
})

const LADO = 1200
/** Lienzo con la imagen, de hasta 1200 px por lado. */
function enLienzo(img) {
  const escala = Math.min(1, LADO / Math.max(img.naturalWidth || 600, img.naturalHeight || 200))
  const lienzo = document.createElement('canvas')
  lienzo.width = Math.max(1, Math.round((img.naturalWidth || 600) * escala))
  lienzo.height = Math.max(1, Math.round((img.naturalHeight || 200) * escala))
  lienzo.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, lienzo.width, lienzo.height)
  return lienzo
}
/** Convierte el archivo elegido en PNG (también un SVG, que no se guarda tal cual por seguridad): { logo, archivo }. */
export async function imagenAPng(archivo) {
  const url = URL.createObjectURL(archivo)
  try {
    const lienzo = enLienzo(await cargarImagen(url))
    const png = await new Promise((ok) => lienzo.toBlob(ok, 'image/png'))
    if (!png) throw new Error('No se pudo leer la imagen.')
    return { logo: lienzo.toDataURL('image/png'), archivo: new File([png], 'logo.png', { type: 'image/png' }) }
  } finally { URL.revokeObjectURL(url) }
}

/** Fondo uniforme: el color de las cuatro esquinas si son opacas y parecidas. */
function colorDeFondo(d, w, h) {
  const esquinas = [0, w - 1, (h - 1) * w, h * w - 1].map((i) => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2], d[i * 4 + 3]])
  if (esquinas.some((c) => c[3] < 250)) return null
  const [r, g, b] = esquinas[0]
  return esquinas.every((c) => Math.abs(c[0] - r) + Math.abs(c[1] - g) + Math.abs(c[2] - b) < 24) ? [r, g, b] : null
}

/** Convierte el color de fondo en transparencia (como "color a alfa") y conserva los bordes suaves. */
function quitarFondo(d, fondo) {
  for (let i = 0; i < d.length; i += 4) {
    let a = 0
    for (let c = 0; c < 3; c++) {
      const v = d[i + c], f = fondo[c]
      a = Math.max(a, v > f ? (v - f) / (255 - f || 1) : (f - v) / (f || 1))
    }
    if (a < 0.04) { d[i + 3] = 0; continue }
    // El interior conserva su color original; solo los bordes suaves se vuelven semitransparentes.
    if (a >= 0.6) continue
    for (let c = 0; c < 3; c++) d[i + c] = Math.round((d[i + c] - fondo[c]) / a + fondo[c])
    d[i + 3] = Math.round(a * d[i + 3])
  }
}

function recortar(lienzo) {
  const { width: w, height: h } = lienzo
  const d = lienzo.getContext('2d').getImageData(0, 0, w, h).data
  let x0 = w, y0 = h, x1 = -1, y1 = -1
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (d[(y * w + x) * 4 + 3] > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  }
  if (x1 < 0) return lienzo
  const nuevo = document.createElement('canvas')
  nuevo.width = x1 - x0 + 1; nuevo.height = y1 - y0 + 1
  nuevo.getContext('2d').drawImage(lienzo, x0, y0, nuevo.width, nuevo.height, 0, 0, nuevo.width, nuevo.height)
  return nuevo
}

/** Colores principales del logo (ignora transparentes), de mayor a menor presencia. */
function coloresPrincipales(d) {
  const grupos = new Map()
  for (let i = 0; i < d.length; i += 16) {
    if (d[i + 3] < 200) continue
    const clave = (d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | (d[i + 2] >> 4)
    const g = grupos.get(clave) ?? { n: 0, r: 0, g: 0, b: 0 }
    g.n++; g.r += d[i]; g.g += d[i + 1]; g.b += d[i + 2]
    grupos.set(clave, g)
  }
  const total = [...grupos.values()].reduce((s, g) => s + g.n, 0)
  // Los tonos de los bordes (menos del 3 % del logo) no cuentan.
  const colores = [...grupos.values()].filter((g) => g.n >= total * 0.03).sort((a, b) => b.n - a.n).map((g) => {
    const hex = rgbAHex(g.r / g.n, g.g / g.n, g.b / g.n)
    const [h, s, l] = rgbAHsl(...hexARgb(hex))
    return { hex, n: g.n, h, s, l }
  })
  // Une los tonos casi iguales.
  const unicos = []
  for (const c of colores) if (!unicos.some((u) => contraste(u.hex, c.hex) < 1.25 && Math.abs(u.h - c.h) < 20)) unicos.push(c)
  // El blanco no sirve como acento ni como base.
  return unicos.filter((c) => c.l < 0.92).slice(0, 6)
}

const esNeutro = (s, l) => s < 0.18 || l > 0.93 || l < 0.08

/** Vuelve a pintar blancos, grises y negros del logo con un color; los colores de marca quedan igual. */
function variante(lienzo, color, quitar) {
  const c = document.createElement('canvas')
  c.width = lienzo.width; c.height = lienzo.height
  const ctx = c.getContext('2d')
  ctx.drawImage(lienzo, 0, 0)
  const img = ctx.getImageData(0, 0, c.width, c.height)
  const d = img.data
  const [r, g, b] = hexARgb(color)
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue
    const [, s, l] = rgbAHsl(d[i], d[i + 1], d[i + 2])
    if (esNeutro(s, l) || quitar(s, l)) { d[i] = r; d[i + 1] = g; d[i + 2] = b }
  }
  ctx.putImageData(img, 0, 0)
  return c.toDataURL('image/png')
}

/**
 * Procesa un logo (URL o data URL).
 * Devuelve { claro, oscuro, colores, acento, base }: acento y base son los colores sugeridos para la paleta.
 */
export async function procesarLogo(src, { quitarFondo: quitar = true, base: baseFija } = {}) {
  let lienzo = enLienzo(await cargarImagen(src))
  const ctx = lienzo.getContext('2d', { willReadFrequently: true })
  const datos = ctx.getImageData(0, 0, lienzo.width, lienzo.height)
  const fondo = quitar ? colorDeFondo(datos.data, lienzo.width, lienzo.height) : null
  if (fondo) { quitarFondo(datos.data, fondo); ctx.putImageData(datos, 0, 0) }
  lienzo = recortar(lienzo)

  const colores = coloresPrincipales(lienzo.getContext('2d').getImageData(0, 0, lienzo.width, lienzo.height).data)
  const vivos = colores.filter((c) => c.s >= 0.3 && c.l > 0.2 && c.l < 0.8)
  const oscuros = colores.filter((c) => c.l < 0.3 && c.s >= 0.15)
  const acento = vivos[0]?.hex ?? PALETA_JCB.acento
  const base = baseFija ?? oscuros[0]?.hex ?? baseSugerida(acento)

  // En fondo oscuro, lo oscuro del logo pasa a blanco; en fondo claro, lo claro pasa al color base.
  return {
    claro: variante(lienzo, '#ffffff', (s, l) => l < 0.3),
    oscuro: variante(lienzo, paletaDesde({ acento, base }).primario, (s, l) => l > 0.85 && s < 0.35),
    colores: colores.map((c) => c.hex),
    acento,
    base,
  }
}
