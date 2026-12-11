import 'dart:async';
import 'dart:io' show Platform;

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/api.dart';
import '../rutas.dart';
import 'datos.dart';

/// Notificaciones push (APP-7, P-69): los mismos avisos de la campana llegan al teléfono aunque la app esté cerrada.
///
/// Sin la configuración de Firebase (google-services.json) la app funciona igual, sin push.

/// Lo que la app necesita de Firebase Cloud Messaging. Las pruebas usan uno simulado.
abstract class ServicioPush {
  /// Prepara Firebase. Devuelve false si el teléfono o la compilación no tienen Firebase.
  Future<bool> iniciar();

  /// Pide permiso para mostrar notificaciones (Android 13 en adelante e iPhone).
  Future<bool> pedirPermiso();

  Future<String?> token();

  Stream<String> get tokenNuevo;

  /// El usuario tocó una notificación con la app en segundo plano: datos del aviso.
  Stream<Map<String, dynamic>> get tocadas;

  /// La app se abrió tocando una notificación (estaba cerrada).
  Future<Map<String, dynamic>?> inicial();

  /// Aviso recibido con la app abierta: el sistema no lo muestra, lo muestra la app.
  Stream<String> get enPrimerPlano;

  String get plataforma;
}

class PushFirebase implements ServicioPush {
  @override
  Future<bool> iniciar() async {
    try {
      await Firebase.initializeApp();
      return true;
    } catch (_) {
      return false; // compilación sin google-services.json
    }
  }

  @override
  Future<bool> pedirPermiso() async {
    final r = await FirebaseMessaging.instance.requestPermission();
    return r.authorizationStatus == AuthorizationStatus.authorized || r.authorizationStatus == AuthorizationStatus.provisional;
  }

  // Se usa el token de registro clásico, que es el que acepta la API HTTP v1 de envío (messages:send) del backend.
  // firebase_messaging 17 propone register()/onRegistered con el identificador de instalación (FID): cambiar cuando
  // el envío del backend lo soporte.
  @override
  // ignore: deprecated_member_use
  Future<String?> token() => FirebaseMessaging.instance.getToken();

  @override
  // ignore: deprecated_member_use
  Stream<String> get tokenNuevo => FirebaseMessaging.instance.onTokenRefresh;

  @override
  Stream<Map<String, dynamic>> get tocadas => FirebaseMessaging.onMessageOpenedApp.map((m) => m.data);

  @override
  Future<Map<String, dynamic>?> inicial() async => (await FirebaseMessaging.instance.getInitialMessage())?.data;

  @override
  Stream<String> get enPrimerPlano => FirebaseMessaging.onMessage.map((m) => m.notification?.body ?? '').where((t) => t.isNotEmpty);

  @override
  String get plataforma => Platform.isIOS ? 'ios' : 'android';
}

final servicioPushProvider = Provider<ServicioPush>((ref) => PushFirebase());

/// Avisos breves desde fuera de una pantalla (por ejemplo, una notificación que llega con la app abierta).
final mensajeroProvider = Provider<GlobalKey<ScaffoldMessengerState>>((ref) => GlobalKey<ScaffoldMessengerState>());

final pushProvider = Provider<ControlPush>((ref) {
  final control = ControlPush(ref);
  ref.onDispose(control.cerrar);
  control.iniciar();
  return control;
});

/// Registra el teléfono al ingresar y abre el módulo del aviso al tocar una notificación.
class ControlPush {
  ControlPush(this._ref);
  final Ref _ref;
  final _suscripciones = <StreamSubscription<dynamic>>[];
  bool _disponible = false;
  String? _enlacePendiente;

  ServicioPush get _servicio => _ref.read(servicioPushProvider);

  Future<void> iniciar() async {
    _disponible = await _servicio.iniciar();
    if (!_disponible) return;
    _suscripciones
      ..add(_servicio.tokenNuevo.listen(_registrarToken))
      ..add(_servicio.tocadas.listen(_abrir))
      ..add(_servicio.enPrimerPlano.listen(_mostrar));
    _ref.listen<int?>(usuarioIdProvider, (_, id) {
      if (id != null) _registrar();
    }, fireImmediately: true);
    final inicial = await _servicio.inicial();
    if (inicial != null) _abrir(inicial);
  }

  void cerrar() {
    for (final s in _suscripciones) {
      s.cancel();
    }
  }

  Future<void> _registrar() async {
    try {
      if (!await _servicio.pedirPermiso()) return;
      final t = await _servicio.token();
      if (t != null) await _registrarToken(t);
      final pendiente = _enlacePendiente;
      _enlacePendiente = null;
      if (pendiente != null) await _irA(pendiente);
    } catch (_) {
      // sin push no se interrumpe nada: los avisos siguen en la campana
    }
  }

  Future<void> _registrarToken(String token) async {
    if (_ref.read(usuarioIdProvider) == null) return;
    try {
      await _ref.read(dioProvider).post('/notificaciones/dispositivo', data: {'token_push': token, 'plataforma': _servicio.plataforma});
    } catch (_) {
      // se reintenta en el próximo ingreso o cambio de token
    }
  }

  void _abrir(Map<String, dynamic> datos) {
    final enlace = datos['enlace'] as String?;
    _ref.read(notificacionesProvider.notifier).actualizar();
    if (enlace == null || enlace.isEmpty) return;
    // Si la sesión todavía se está recuperando, se abre después de ingresar.
    if (_ref.read(usuarioIdProvider) == null) {
      _enlacePendiente = enlace;
      return;
    }
    _irA(enlace);
  }

  /// Abre el módulo del aviso, igual que al tocarlo en la campana.
  Future<void> _irA(String enlace) async {
    try {
      final item = (await _ref.read(menuProvider.future)).itemDeRuta(enlace);
      if (item == null) return;
      final router = _ref.read(routerProvider);
      esPestana(item.clave) ? router.go(rutaDeModulo(item.clave)) : router.push(rutaDeModulo(item.clave));
    } catch (_) {
      // sin menú no se navega; el aviso queda en la campana
    }
  }

  void _mostrar(String texto) {
    _ref.read(notificacionesProvider.notifier).actualizar();
    _ref.read(mensajeroProvider).currentState
      ?..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(texto)));
  }
}
