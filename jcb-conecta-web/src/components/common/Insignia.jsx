/*
  Insignia de estado. El tono de cada etiqueta sale de un catálogo único,
  así un mismo estado se ve igual en todo el sistema.
*/
const TONOS = {
  exito: 'bg-exito-fondo text-exito',
  aviso: 'bg-aviso-fondo text-aviso',
  peligro: 'bg-peligro-fondo text-peligro',
  info: 'bg-info-fondo text-info',
  neutro: 'bg-neutro-fondo text-neutro',
}

const TONO_POR_ESTADO = {
  Solicitada: 'aviso', Respondida: 'info', Vencida: 'neutro', Enviada: 'info', Recibida: 'info', Aprobada: 'exito',
  Bloqueado: 'peligro',
  Activo: 'exito', Aprobado: 'exito', Publicado: 'exito', Aceptada: 'exito', Verificado: 'exito', Aplicada: 'exito',
  Pendiente: 'aviso', 'En revisión': 'aviso',
  Invitado: 'info',
  Suspendido: 'peligro', Rechazado: 'peligro', Rechazada: 'peligro',
  Inactivo: 'neutro', Pausado: 'neutro', Anulada: 'neutro',
  // Casos de postventa y órdenes canceladas (F2-1)
  Abierto: 'aviso', 'En análisis': 'info', Resuelto: 'exito', Cancelada: 'neutro',
  // Anticipos, órdenes, recepción y pagos (E4)
  'En verificación': 'aviso', Observado: 'peligro', Confirmado: 'info', Comprometido: 'info', Aplicado: 'exito', Reembolsado: 'neutro', Cerrado: 'neutro',
  Conforme: 'exito', 'Con observaciones': 'aviso',
  Completado: 'exito', 'En curso': 'aviso', Programado: 'neutro', 'Por cobrar': 'aviso', 'Por confirmar': 'info', Pagado: 'exito',
  // Almacén y envíos (E5)
  'Sin datos': 'neutro', Embalada: 'info', 'En tránsito': 'aviso', Entregada: 'exito',
  Ingreso: 'exito', 'Salida a despacho': 'aviso', Despachada: 'exito',
  // Pagos al fabricante y trading (F2-2)
  Solicitado: 'aviso', 'Por pagar': 'neutro', Fabricante: 'neutro', JCB: 'info',
  // Kardex (F2-3)
  Ajuste: 'info', Reverso: 'neutro', 'Por aprobar': 'aviso', Revertido: 'neutro',
  // Exportación (F2-4)
  'En preparación': 'info', Entregado: 'exito', 'Por consolidar': 'neutro', Cargado: 'exito',
  // Membresías y publicidad (F2-5)
  Anulado: 'neutro', Vencido: 'neutro', Cancelado: 'neutro', Publicidad: 'aviso',
}

export default function Insignia({ children, tono }) {
  const t = tono ?? TONO_POR_ESTADO[children] ?? 'neutro'
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${TONOS[t]}`}>{children}</span>
}
