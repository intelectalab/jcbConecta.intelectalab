import {
  AlarmClock, AlertCircle, AlertTriangle, BadgeCheck, Ban, CalendarClock, CheckCheck, CheckCircle2, CircleCheck, Clock, FileClock, FileWarning, Hourglass, Inbox,
  MessageSquareWarning, PackageCheck, ShieldAlert, TriangleAlert, XCircle,
} from 'lucide-react'

/** V8: color del icono de una tarjeta según lo que significa: rojo = atender ya, ámbar = pendiente, verde = listo, gris = cerrado. */
const TONOS = new Map([
  ...[AlarmClock, AlertCircle, AlertTriangle, TriangleAlert, ShieldAlert, FileWarning].map((i) => [i, 'peligro']),
  ...[Clock, FileClock, CalendarClock, Hourglass, Inbox, MessageSquareWarning].map((i) => [i, 'aviso']),
  ...[CheckCircle2, CircleCheck, CheckCheck, BadgeCheck, PackageCheck].map((i) => [i, 'exito']),
  ...[Ban, XCircle].map((i) => [i, 'neutro']),
])
const CLASES = {
  peligro: 'bg-peligro-fondo text-peligro', aviso: 'bg-aviso-fondo text-aviso', exito: 'bg-exito-fondo text-exito',
  neutro: 'bg-neutro-fondo text-neutro', acento: 'bg-acento/15 text-acento-fuerte',
}

/** En cero no hay nada que atender: el rojo y el ámbar se apagan. */
export function claseTono(icono, valor, fijo) {
  if (fijo) return CLASES[fijo]
  const tono = TONOS.get(icono) ?? 'acento'
  return CLASES[(tono === 'peligro' || tono === 'aviso') && (valor === 0 || valor === '—') ? 'neutro' : tono]
}
