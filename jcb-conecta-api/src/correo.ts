import nodemailer from 'nodemailer'
import { config } from './config.ts'

interface Correo { para: string; asunto: string; nombre: string; lineas: string[]; boton?: { texto: string; url: string }; final?: string }

const transporte = config.correo.modo === 'smtp'
  ? nodemailer.createTransport({
      host: config.correo.host, port: config.correo.puerto, secure: config.correo.puerto === 465,
      ...(config.correo.usuario ? { auth: { user: config.correo.usuario, pass: config.correo.clave } } : {}),
    })
  : null

/** Correos que se habrían enviado, para las pruebas. */
export const enviados: Correo[] = []

const seguro = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** Envía un correo. Si el servidor de correo falla, se anota y la acción de la persona sigue. */
export async function enviarCorreo(c: Correo): Promise<void> {
  if (!transporte) {
    if (process.env.NODE_ENV === 'test') enviados.push(c)
    else console.info(`Correo sin enviar (modo log): ${c.asunto}`)
    return
  }
  const texto = [`Hola, ${c.nombre}`, ...c.lineas, c.boton && `${c.boton.texto}: ${c.boton.url}`, c.final, config.nombre].filter(Boolean).join('\n\n')
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1b2430;max-width:560px;margin:auto;padding:24px">
<h1 style="font-size:19px">Hola, ${seguro(c.nombre)}</h1>${c.lineas.map((l) => `<p>${seguro(l)}</p>`).join('')}
${c.boton ? `<p><a href="${seguro(c.boton.url)}" style="background:#1b2430;color:#fff;padding:11px 18px;border-radius:6px;text-decoration:none;display:inline-block">${seguro(c.boton.texto)}</a></p>` : ''}
${c.final ? `<p>${seguro(c.final)}</p>` : ''}<p style="color:#667">${seguro(config.nombre)}</p></div>`
  await transporte.sendMail({ from: { name: config.nombre, address: config.correo.remitente }, to: c.para, subject: c.asunto, text: texto, html })
    .catch((e: Error) => console.error('No se pudo enviar un correo:', e.message))
}
