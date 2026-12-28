import 'package:flutter/services.dart';

const _canal = MethodChannel('jcb_conecta/portapapeles');

/// Copia un dato secreto. En Android se marca como privado: el teléfono no lo muestra en la vista previa de lo copiado.
Future<void> copiarPrivado(String texto) async {
  try {
    await _canal.invokeMethod<void>('copiarPrivado', texto);
  } on MissingPluginException {
    await Clipboard.setData(ClipboardData(text: texto));
  }
}
