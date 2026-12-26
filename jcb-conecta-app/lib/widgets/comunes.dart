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
      'ShoppingCart': Icons.shopping_cart_outlined,
      'Megaphone': Icons.campaign_outlined,
    }[nombre] ??
    Icons.circle_outlined;

/// Indicador en mosaico (TarjetaIndicador de la web): ícono en un círculo de color suave, valor grande y etiqueta.
/// Si tiene acción, se toca para ir al detalle.
class TarjetaIndicador extends StatelessWidget {
  const TarjetaIndicador({super.key, required this.etiqueta, required this.valor, required this.icono, this.detalle, this.alTocar, this.tono = Colores.dorado});

  final String etiqueta;
  final String valor;
  final IconData icono;
  final String? detalle;
  final VoidCallback? alTocar;
  final Color tono; // color del ícono y de su círculo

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
                Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(color: tono.withValues(alpha: 0.14), shape: BoxShape.circle),
                  child: Icon(icono, size: 20, color: tono),
                ),
                const Spacer(),
                if (alTocar != null) const Icon(Icons.chevron_right, size: 20, color: Colores.textoSuave),
              ]),
              const SizedBox(height: 12),
              FittedBox(
                fit: BoxFit.scaleDown,
                alignment: Alignment.centerLeft,
                child: Text(valor, style: t.headlineSmall?.copyWith(fontWeight: FontWeight.w700, fontFeatures: const [FontFeature.tabularFigures()])),
              ),
              const SizedBox(height: 2),
              Text(etiqueta, style: t.bodyMedium?.copyWith(fontWeight: FontWeight.w500), maxLines: 2),
              if (detalle != null) Text(detalle!, style: t.bodySmall?.copyWith(color: Colores.textoSuave), maxLines: 2),
            ],
          ),
        ),
      ),
    );
  }
}

/// Fila de una lista como tarjeta (APP-9): en una app los elementos se separan en tarjetas, no con líneas de tabla.
class ElementoLista extends StatelessWidget {
  const ElementoLista({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16),
        child: Card(clipBehavior: Clip.antiAlias, child: child),
      );
}

/// Bloque con título y acción opcional (Tarjeta de la web): superficie redondeada sin borde.
class Bloque extends StatelessWidget {
  const Bloque({super.key, required this.titulo, required this.hijo, this.accion});

  final String titulo;
  final Widget hijo;
  final Widget? accion;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 8, 16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(children: [
              Expanded(child: Text(titulo, style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700))),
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
  const EstadoVacio(this.mensaje, {super.key, this.icono = Icons.inbox_outlined});
  final String mensaje;
  final IconData icono;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 24, horizontal: 16),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          Container(
            padding: const EdgeInsets.all(14),
            decoration: const BoxDecoration(color: Colores.superficieAlt, shape: BoxShape.circle),
            child: Icon(icono, size: 28, color: Colores.textoSuave),
          ),
          const SizedBox(height: 10),
          Text(mensaje, textAlign: TextAlign.center, style: Theme.of(context).textTheme.bodyMedium?.copyWith(color: Colores.textoSuave)),
        ]),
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
