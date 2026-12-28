import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/api.dart';
import '../datos/modelos.dart';

/// Estado de la sesión (equivale a AuthContext de la web).
class EstadoSesion {
  const EstadoSesion({this.restaurando = true, this.usuario, this.aviso});

  final bool restaurando; // leyendo la sesión guardada al abrir la app
  final Usuario? usuario;
  final String? aviso; // por qué terminó la sesión (se muestra en el ingreso)

  bool get conSesion => usuario != null;
}

/// Respuesta del primer paso del ingreso.
sealed class ResultadoIngreso {
  const ResultadoIngreso();
}

class IngresoListo extends ResultadoIngreso {
  const IngresoListo();
}

class IngresoDosPasos extends ResultadoIngreso {
  const IngresoDosPasos(this.tokenTemporal);
  final String tokenTemporal;
}

/// Usuario de JCB que aún no configuró la verificación en dos pasos: lo hace en la web (P-63).
class IngresoInternoSinConfigurar extends ResultadoIngreso {
  const IngresoInternoSinConfigurar();
}

final sesionProvider = NotifierProvider<SesionNotifier, EstadoSesion>(SesionNotifier.new);

class SesionNotifier extends Notifier<EstadoSesion> with WidgetsBindingObserver {
  StreamSubscription<String>? _avisos;
  Timer? _reloj;
  DateTime _ultimaActividad = DateTime.now();
  bool _mantener = true;

  @override
  EstadoSesion build() {
    // Un 401 que llega cuando la sesión ya terminó (por ejemplo, justo después de eliminar la cuenta) no cambia el aviso.
    _avisos = ref.read(avisosSesionProvider).finalizada.listen((m) {
      if (state.restaurando || state.usuario != null) _terminar(m);
    });
    WidgetsBinding.instance.addObserver(this);
    ref.onDispose(() {
      _avisos?.cancel();
      _reloj?.cancel();
      WidgetsBinding.instance.removeObserver(this);
    });
    Future.microtask(_restaurar);
    return const EstadoSesion();
  }

  /// Recupera la sesión guardada al abrir la app.
  Future<void> _restaurar() async {
    final almacen = ref.read(almacenProvider);
    final token = await almacen.leer();
    if (token == null) {
      state = const EstadoSesion(restaurando: false);
      return;
    }
    try {
      final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/auth/yo');
      _iniciarSesion(Usuario.desdeJson(r.data!));
    } catch (_) {
      await almacen.borrar();
      state = const EstadoSesion(restaurando: false);
    }
  }

  Future<ResultadoIngreso> ingresar(String correo, String password, {required bool mantener}) async {
    _mantener = mantener;
    final r = await ref.read(dioProvider).post<Map<String, dynamic>>('/auth/login', data: {'correo': correo, 'password': password});
    final d = r.data!;
    if (d['requiere_dos_pasos'] == true) {
      // Solo los usuarios de JCB llegan sin configurar (para las empresas es opcional y lo activan ellas).
      if (d['configurar'] == true) return const IngresoInternoSinConfigurar();
      return IngresoDosPasos(d['token_temporal'] as String);
    }
    await _completar(d);
    return const IngresoListo();
  }

  Future<void> verificarDosPasos(String tokenTemporal, String codigo) async {
    final r = await ref.read(dioProvider).post<Map<String, dynamic>>(
          '/auth/dos-pasos',
          data: {'codigo': codigo},
          options: _conToken(tokenTemporal),
        );
    await _completar(r.data!);
  }

  Future<String> pedirRecuperacion(String correo) async {
    final r = await ref.read(dioProvider).post<Map<String, dynamic>>('/auth/recuperar', data: {'correo': correo});
    return r.data?['message'] as String? ?? 'Si el correo está registrado, te enviamos un enlace.';
  }

  Future<void> salir() async {
    try {
      await ref.read(dioProvider).post('/auth/logout');
    } catch (_) {
      // la sesión puede haber vencido
    }
    await _terminar(null);
  }

  /// La API ya cerró la sesión (por ejemplo, al eliminar la cuenta): solo se borra en el teléfono.
  Future<void> olvidar(String aviso) async {
    _reloj?.cancel();
    state = EstadoSesion(restaurando: false, aviso: aviso);
    await ref.read(almacenProvider).borrar();
  }

  /// Vuelve a leer el usuario (después de cambiar el nombre o la verificación en dos pasos).
  Future<void> recargarUsuario() async {
    final r = await ref.read(dioProvider).get<Map<String, dynamic>>('/auth/yo');
    if (state.usuario != null) state = EstadoSesion(restaurando: false, usuario: Usuario.desdeJson(r.data!));
  }

  /// Cualquier toque en la pantalla cuenta como actividad (cierre por inactividad).
  void marcarActividad() => _ultimaActividad = DateTime.now();

  Future<void> _completar(Map<String, dynamic> d) async {
    await ref.read(almacenProvider).guardar(d['token'] as String, mantener: _mantener);
    _iniciarSesion(Usuario.desdeJson(d['usuario'] as Map<String, dynamic>));
  }

  void _iniciarSesion(Usuario u) {
    _ultimaActividad = DateTime.now();
    state = EstadoSesion(restaurando: false, usuario: u);
    _reloj?.cancel();
    _reloj = Timer.periodic(const Duration(seconds: 30), (_) => _revisarInactividad());
  }

  Future<void> _revisarInactividad() async {
    final u = state.usuario;
    if (u == null) return;
    if (DateTime.now().difference(_ultimaActividad) > Duration(minutes: u.inactividadMinutos)) {
      _reloj?.cancel();
      // E91: el token se borra después de avisar a la API, que lo necesita para cerrar la sesión.
      try {
        await ref.read(dioProvider).post<void>('/auth/logout').timeout(const Duration(seconds: 5));
      } catch (_) {
        // Sin conexión, el servidor la cierra por inactividad.
      }
      if (state.usuario?.id != u.id) return;
      await _terminar('Tu sesión se cerró por inactividad. Ingresa de nuevo.');
    }
  }

  Future<void> _terminar(String? aviso) async {
    _reloj?.cancel();
    await ref.read(almacenProvider).borrar();
    state = EstadoSesion(restaurando: false, aviso: aviso);
  }

  /// Al volver a la app después de un rato en segundo plano, se revisa la inactividad.
  @override
  void didChangeAppLifecycleState(AppLifecycleState estado) {
    if (estado == AppLifecycleState.resumed) _revisarInactividad();
  }
}

/// El segundo paso del ingreso usa el token temporal, no el de la sesión.
Options _conToken(String token) => Options(extra: {'tokenTemporal': token});
