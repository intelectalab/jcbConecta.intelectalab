import 'package:intl/intl.dart';

/// Formatos únicos de la app, iguales a utils/formato.js de la web.

final _monto = NumberFormat('#,##0.00', 'en_US');
final _entero = NumberFormat('#,##0', 'en_US');

/// Montos siempre sin impuesto y en US$ (regla 7).
String monto(num? valor) => valor == null ? '—' : 'US\$ ${_monto.format(valor)}';

String entero(num? valor) => valor == null ? '—' : _entero.format(valor);

/// Fecha sin hora ('AAAA-MM-DD') o con hora (ISO), como «7 ene 2027».
String fecha(String? valor) {
  if (valor == null || valor.isEmpty) return '—';
  final f = DateTime.tryParse(valor);
  if (f == null) return valor;
  return DateFormat.yMMMd('es').format(valor.length == 10 ? f : f.toLocal());
}

String fechaHora(String? valor) {
  if (valor == null || valor.isEmpty) return '—';
  final f = DateTime.tryParse(valor);
  if (f == null) return valor;
  return DateFormat('dd/MM/yy HH:mm', 'es').format(f.toLocal());
}

/// Mes 'AAAA-MM' abreviado, como «dic».
String mesCorto(String valor) {
  final partes = valor.split('-');
  if (partes.length != 2) return valor;
  return DateFormat.MMM('es').format(DateTime(int.parse(partes[0]), int.parse(partes[1])));
}

/// Duración de video en segundos como «m:ss min».
String duracion(int? segundos) {
  if (segundos == null || segundos == 0) return 'Sin video';
  return '${segundos ~/ 60}:${(segundos % 60).toString().padLeft(2, '0')} min';
}

/// Primer nombre para el saludo.
String primerNombre(String? nombre) => (nombre ?? '').trim().split(RegExp(r'\s+')).first;

/// Fecha de hoy en Lima (UTC-5, sin horario de verano), la zona del servidor. El teléfono puede ir adelantado
/// (en Venezuela ya es el día siguiente entre las 00:00 y la 01:00) y el servidor rechazaría la fecha por futura.
DateTime hoyEnLima([DateTime? ahora]) {
  final l = (ahora ?? DateTime.now()).toUtc().subtract(const Duration(hours: 5));
  return DateTime(l.year, l.month, l.day);
}
