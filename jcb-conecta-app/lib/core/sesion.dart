import 'dart:async';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Guarda el token de sesión.
/// «Mantener sesión»: en el almacenamiento seguro del teléfono (Keystore / Keychain).
/// Sin «Mantener sesión»: solo en memoria, y se pierde al cerrar la app.
abstract class AlmacenSesion {
  String? get actual;
  Future<String?> leer();
  Future<void> guardar(String token, {required bool mantener});
  Future<void> borrar();
}

class AlmacenSeguro implements AlmacenSesion {
  AlmacenSeguro([FlutterSecureStorage? seguro]) : _seguro = seguro ?? const FlutterSecureStorage();

  static const _clave = 'jcb_token';
  final FlutterSecureStorage _seguro;
  String? _memoria;

  @override
  String? get actual => _memoria;

  @override
  Future<String?> leer() async => _memoria ??= await _seguro.read(key: _clave);

  @override
  Future<void> guardar(String token, {required bool mantener}) async {
    _memoria = token;
    if (mantener) {
      await _seguro.write(key: _clave, value: token);
    } else {
      await _seguro.delete(key: _clave);
    }
  }

  @override
  Future<void> borrar() async {
    _memoria = null;
    await _seguro.delete(key: _clave);
  }
}

/// Almacén en memoria, para las pruebas.
class AlmacenMemoria implements AlmacenSesion {
  AlmacenMemoria([this._token]);
  String? _token;

  @override
  String? get actual => _token;
  @override
  Future<String?> leer() async => _token;
  @override
  Future<void> guardar(String token, {required bool mantener}) async => _token = token;
  @override
  Future<void> borrar() async => _token = null;
}

/// Avisos de la API al resto de la app: sesión vencida, cerrada por inactividad o usuario desactivado (401).
class AvisosSesion {
  final _control = StreamController<String>.broadcast();
  Stream<String> get finalizada => _control.stream;
  void avisar(String mensaje) => _control.add(mensaje);
}
