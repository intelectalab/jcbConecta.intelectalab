import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'

/** Códigos de 6 dígitos de la app autenticadora (RFC 6238, cada 30 segundos). */
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
export const nuevoSecreto = () => Array.from({ length: 32 }, () => BASE32[randomInt(32)]).join('')
export const pasoActual = () => Math.floor(Date.now() / 30_000)

function bytes(secreto: string): Buffer {
  let bits = ''
  for (const c of secreto.toUpperCase().replace(/=+$/, '')) bits += BASE32.indexOf(c).toString(2).padStart(5, '0')
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)))
}

export function codigoDe(secreto: string, paso: number): string {
  const contador = Buffer.alloc(8)
  contador.writeBigUInt64BE(BigInt(paso))
  const h = createHmac('sha1', bytes(secreto)).update(contador).digest()
  const i = h[h.length - 1]! & 15
  return String((h.readUInt32BE(i) & 0x7fffffff) % 1_000_000).padStart(6, '0')
}

/** Paso de tiempo del código si es correcto y posterior al último usado; si no, null. Admite un paso de diferencia de reloj. */
export function verificarCodigo(secreto: string, codigo: string, ultimo: number | null): number | null {
  const ahora = pasoActual()
  for (let p = Math.max(ahora - 1, (ultimo ?? -1) + 1); p <= ahora + 1; p++) {
    if (timingSafeEqual(Buffer.from(codigoDe(secreto, p)), Buffer.from(codigo))) return p
  }
  return null
}

export const direccionQr = (emisor: string, correo: string, secreto: string) =>
  `otpauth://totp/${encodeURIComponent(emisor)}:${encodeURIComponent(correo)}?secret=${secreto}&issuer=${encodeURIComponent(emisor)}&algorithm=SHA1&digits=6&period=30`
