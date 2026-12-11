import 'package:flutter/material.dart';

import '../core/tema.dart';

/// Iconos del menú: la API manda el nombre del icono lucide de la web; aquí su equivalente de Material.
IconData iconoDe(String nombre) => const {
      'Home': Icons.home_outlined,
      'Package': Icons.inventory_2_outlined,
      'Star': Icons.star_outline,
      'Heart': Icons.favorite_border,
      'Factory': Icons.factory_outlined,
      'FileText': Icons.description_outlined,
      'ShieldCheck': Icons.verified_user_outlined,
      'MessageSquareWarning': Icons.report_outlined,
      'PackageCheck': Icons.inventory_outlined,
      'Banknote': Icons.payments_outlined,
      'Receipt': Icons.receipt_long_outlined,
      'Handshake': Icons.handshake_outlined,
      'MessageSquare': Icons.chat_bubble_outline,
      'Gift': Icons.card_giftcard_outlined,
      'Crown': Icons.workspace_premium_outlined,
      'UserCog': Icons.manage_accounts_outlined,
      'LifeBuoy': Icons.support_outlined,
      'Inbox': Icons.inbox_outlined,
      'BadgeCheck': Icons.verified_outlined,
      'Users': Icons.groups_outlined,
      'Wallet': Icons.account_balance_wallet_outlined,
      'CalendarDays': Icons.calendar_month_outlined,
      'CalendarRange': Icons.date_range_outlined,
      'Store': Icons.storefront_outlined,
      'Shirt': Icons.checkroom_outlined,
      'MapPinned': Icons.share_location_outlined,
    }[nombre] ??
    Icons.circle_outlined;

/// Tarjeta de indicador (TarjetaIndicador de la web). Si tiene acción, se toca para ir al detalle.
class TarjetaIndicador extends StatelessWidget {
  const TarjetaIndicador({super.key, required this.etiqueta, required this.valor, required this.icono, this.detalle, this.alTocar});

  final String etiqueta;
  final String valor;
  final IconData icono;
  final String? detalle;
  final VoidCallback? alTocar;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: alTocar,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(children: [
                Expanded(child: Text(etiqueta, style: t.bodyMedium?.copyWith(color: Colores.textoSuave), maxLines: 2)),
                Icon(icono, size: 18, color: Colores.textoSuave),
              ]),
              const SizedBox(height: 8),
              Text(valor, style: t.headlineSmall?.copyWith(fontWeight: FontWeight.w600, fontFeatures: const [FontFeature.tabularFigures()])),
              if (detalle != null) ...[
                const SizedBox(height: 4),
                Text(detalle!, style: t.bodySmall?.copyWith(color: Colores.textoSuave), maxLines: 2),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// Bloque con título y acción opcional (Tarjeta de la web).
class Bloque extends StatelessWidget {
  const Bloque({super.key, required this.titulo, required this.hijo, this.accion});

  final String titulo;
  final Widget hijo;
  final Widget? accion;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 10, 8, 14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(children: [
              Expanded(child: Text(titulo, style: Theme.of(context).textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600))),
              if (accion != null) accion! else const SizedBox(height: 40),
            ]),
            const SizedBox(height: 4),
            Padding(padding: const EdgeInsets.only(right: 8), child: hijo),
          ],
        ),
      ),
    );
  }
}

class EstadoVacio extends StatelessWidget {
  const EstadoVacio(this.mensaje, {super.key});
  final String mensaje;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 16),
        child: Text(mensaje, textAlign: TextAlign.center, style: Theme.of(context).textTheme.bodyMedium?.copyWith(color: Colores.textoSuave)),
      );
}

/// Error de carga con «Reintentar» (MensajeError de la web).
class MensajeError extends StatelessWidget {
  const MensajeError({super.key, required this.mensaje, required this.alReintentar});
  final String mensaje;
  final VoidCallback alReintentar;

  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            const Icon(Icons.cloud_off_outlined, size: 40, color: Colores.textoSuave),
            const SizedBox(height: 12),
            Text(mensaje, textAlign: TextAlign.center),
            const SizedBox(height: 16),
            OutlinedButton.icon(onPressed: alReintentar, icon: const Icon(Icons.refresh), label: const Text('Reintentar')),
          ]),
        ),
      );
}

class Cargando extends StatelessWidget {
  const Cargando({super.key, this.texto});
  final String? texto;

  @override
  Widget build(BuildContext context) => Center(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          const CircularProgressIndicator(color: Colores.dorado),
          if (texto != null) ...[const SizedBox(height: 12), Text(texto!, style: const TextStyle(color: Colores.textoSuave))],
        ]),
      );
}

/// Avance de una orden por sus 6 hitos TRADE PROTECT (BarraAvance de la web).
class BarraAvance extends StatelessWidget {
  const BarraAvance({super.key, required this.hito, this.ancho = 96});
  final int hito;
  final double ancho;

  @override
  Widget build(BuildContext context) => Semantics(
        label: 'Hito $hito de 6',
        child: SizedBox(
          width: ancho,
          child: Row(children: [
            for (var i = 1; i <= 6; i++)
              Expanded(
                child: Container(
                  height: 6,
                  margin: EdgeInsets.only(right: i < 6 ? 2 : 0),
                  decoration: BoxDecoration(
                    color: i <= hito ? Colores.exito : Colores.superficieAlt,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
              ),
          ]),
        ),
      );
}

/// Miniatura de producto (imagen firmada de la API) con un recuadro si no hay foto.
class Miniatura extends StatelessWidget {
  const Miniatura(this.url, {super.key, this.lado = 44});
  final String? url;
  final double lado;

  @override
  Widget build(BuildContext context) {
    final vacio = Container(width: lado, height: lado, decoration: BoxDecoration(color: Colores.superficieAlt, borderRadius: BorderRadius.circular(6)));
    if (url == null) return vacio;
    return ClipRRect(
      borderRadius: BorderRadius.circular(6),
      child: Image.network(url!, width: lado, height: lado, fit: BoxFit.cover, errorBuilder: (_, _, _) => vacio),
    );
  }
}

/// Aviso breve en la parte inferior.
void avisar(BuildContext context, String mensaje, {bool error = false}) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(mensaje), backgroundColor: error ? Colores.peligro : Colores.noche));
}
