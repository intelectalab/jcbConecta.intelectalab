import 'package:flutter/material.dart';

/// Datos de la cuenta bancaria del fabricante (D-26), con los nombres de la API. Es opcional, pero se completa entera
/// (menos el CCI). Solo la ven el propio fabricante y JCB.
const camposCuenta = ['banco', 'cuenta_moneda', 'cuenta_titular', 'cuenta_numero', 'cuenta_cci', 'cuenta_detracciones'];
const _obligatorios = ['banco', 'cuenta_moneda', 'cuenta_titular', 'cuenta_numero'];

/// Errores de la cuenta en el teléfono; vacío si no se escribió nada o si está completa.
Map<String, String> erroresCuenta(Map<String, String> v) {
  // La cuenta de detracciones va aparte: no obliga a llenar la de pagos.
  if (camposCuenta.every((k) => k == 'cuenta_detracciones' || (v[k] ?? '').isEmpty)) return const {};
  return {
    for (final k in _obligatorios)
      if ((v[k] ?? '').isEmpty) k: 'Completa este dato de la cuenta.',
    if ((v['cuenta_cci'] ?? '').isNotEmpty && !RegExp(r'^\d{20}$').hasMatch(v['cuenta_cci']!)) 'cuenta_cci': 'El CCI tiene 20 dígitos.',
  };
}

class CamposCuenta extends StatelessWidget {
  const CamposCuenta({super.key, required this.controles, required this.errores, required this.alCambiarMoneda, this.sinDetracciones, this.alCambiarSinDetracciones});
  final Map<String, TextEditingController> controles;
  final Map<String, String> errores;
  final VoidCallback alCambiarMoneda;

  /// Solo al crear la cuenta (D-32): el titular es la razón social y se declara si no hay cuenta de detracciones.
  final bool? sinDetracciones;
  final ValueChanged<bool>? alCambiarSinDetracciones;

  @override
  Widget build(BuildContext context) {
    Widget campo(String k, String etiqueta, {int max = 120, TextInputType? teclado, String? ejemplo}) => Padding(
          padding: const EdgeInsets.only(bottom: 10),
          child: TextField(
            controller: controles[k],
            maxLength: max,
            keyboardType: teclado,
            decoration: InputDecoration(labelText: etiqueta, hintText: ejemplo, counterText: '', errorText: errores[k]),
          ),
        );
    final registro = sinDetracciones != null;
    final moneda = controles['cuenta_moneda']!;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      campo('banco', 'Banco', max: 80, ejemplo: 'Ej.: BCP, BBVA, Interbank…'),
      Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: DropdownButtonFormField<String>(
          key: ValueKey(moneda.text),
          initialValue: moneda.text.isEmpty ? null : moneda.text,
          decoration: InputDecoration(labelText: 'Moneda de la cuenta', errorText: errores['cuenta_moneda']),
          items: const [
            DropdownMenuItem(value: 'PEN', child: Text('Soles (S/)')),
            DropdownMenuItem(value: 'USD', child: Text('Dólares (US\$)')),
          ],
          onChanged: (v) {
            moneda.text = v ?? '';
            alCambiarMoneda();
          },
        ),
      ),
      if (!registro) campo('cuenta_titular', 'Titular de la cuenta', max: 160),
      campo('cuenta_numero', 'Número de cuenta', max: 30, teclado: TextInputType.text),
      campo('cuenta_cci', 'CCI (opcional)', max: 20, teclado: TextInputType.number),
      if (sinDetracciones != true) campo('cuenta_detracciones', registro ? 'Cuenta de detracciones' : 'Cuenta de detracciones (opcional)', max: 20, ejemplo: 'Banco de la Nación'),
      if (registro)
        CheckboxListTile(
          contentPadding: EdgeInsets.zero,
          controlAffinity: ListTileControlAffinity.leading,
          value: sinDetracciones,
          onChanged: (v) => alCambiarSinDetracciones?.call(v ?? false),
          title: const Text('Mi empresa no tiene cuenta de detracciones'),
        ),
    ]);
  }
}
