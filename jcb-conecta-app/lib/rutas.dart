import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'estado/auth.dart';
import 'pantallas/comunes/aviso_interno.dart';
import 'pantallas/comunes/cuenta.dart';
import 'pantallas/comunes/pendiente.dart';
import 'pantallas/comunes/pestanas.dart';
import 'pantallas/ingreso/ingresar.dart';
import 'pantallas/inicio/inicio.dart';
import 'widgets/comunes.dart';

/// Rutas de la app. Las cinco pestañas siguen el prototipo móvil: Inicio, Catálogo o Productos,
/// Pedidos, Chat y Cuenta. Los demás módulos se abren encima de las pestañas.
class Rutas {
  static const cargando = '/cargando';
  static const ingresar = '/ingresar';
  static const avisoInterno = '/aviso-interno';
  static const inicio = '/inicio';
  static const segunda = '/explorar'; // catálogo del comprador o productos del fabricante
  static const pedidos = '/pedidos';
  static const chat = '/chat';
  static const cuenta = '/cuenta';
  static String modulo(String clave) => '/modulo/$clave';
}

/// Módulos que viven en una pestaña.
const _pestanas = {
  'inicio': Rutas.inicio,
  'catalogo': Rutas.segunda,
  'mis_productos': Rutas.segunda,
  'mis_ordenes': Rutas.pedidos,
  'chat': Rutas.chat,
};

String rutaDeModulo(String clave) => _pestanas[clave] ?? Rutas.modulo(clave);
bool esPestana(String clave) => _pestanas.containsKey(clave);

/// Avisa a go_router cuando cambia la sesión, para recalcular la redirección.
class _AvisoSesion extends ChangeNotifier {
  _AvisoSesion(Ref ref) {
    ref.listen<EstadoSesion>(sesionProvider, (_, _) => notifyListeners());
  }
}

final routerProvider = Provider<GoRouter>((ref) {
  final aviso = _AvisoSesion(ref);
  ref.onDispose(aviso.dispose);
  return GoRouter(
    initialLocation: Rutas.cargando,
    refreshListenable: aviso,
    redirect: (context, estado) {
      final sesion = ref.read(sesionProvider);
      final lugar = estado.matchedLocation;
      if (sesion.restaurando) return lugar == Rutas.cargando ? null : Rutas.cargando;
      final usuario = sesion.usuario;
      if (usuario == null) {
        return lugar == Rutas.ingresar || lugar == Rutas.avisoInterno ? null : Rutas.ingresar;
      }
      // P-63: la app es para compradores y fabricantes.
      if (usuario.esInterno) return lugar == Rutas.avisoInterno ? null : Rutas.avisoInterno;
      if (lugar == Rutas.cargando || lugar == Rutas.ingresar || lugar == Rutas.avisoInterno || lugar == '/') return Rutas.inicio;
      return null;
    },
    routes: [
      GoRoute(path: Rutas.cargando, builder: (_, _) => const Scaffold(body: Cargando())),
      GoRoute(path: Rutas.ingresar, builder: (_, _) => const PantallaIngresar()),
      GoRoute(path: Rutas.avisoInterno, builder: (_, _) => const AvisoInterno()),
      StatefulShellRoute.indexedStack(
        builder: (context, estado, navegacion) => MarcoPestanas(navegacion: navegacion),
        branches: [
          StatefulShellBranch(routes: [GoRoute(path: Rutas.inicio, builder: (_, _) => const PantallaInicio())]),
          StatefulShellBranch(routes: [GoRoute(path: Rutas.segunda, builder: (_, _) => const PestanaSegunda())]),
          StatefulShellBranch(routes: [GoRoute(path: Rutas.pedidos, builder: (_, _) => const PantallaPendiente(clave: 'mis_ordenes', enPestana: true))]),
          StatefulShellBranch(routes: [GoRoute(path: Rutas.chat, builder: (_, _) => const PantallaPendiente(clave: 'chat', enPestana: true))]),
          StatefulShellBranch(routes: [GoRoute(path: Rutas.cuenta, builder: (_, _) => const PantallaCuenta())]),
        ],
      ),
      GoRoute(path: '/modulo/:clave', builder: (_, estado) => PantallaPendiente(clave: estado.pathParameters['clave']!)),
    ],
  );
});
