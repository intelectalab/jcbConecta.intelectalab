import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'estado/auth.dart';
import 'pantallas/catalogo/fabricantes.dart';
import 'pantallas/catalogo/ficha.dart';
import 'pantallas/catalogo/productos.dart';
import 'pantallas/chat/chat.dart';
import 'pantallas/comunes/aviso_interno.dart';
import 'pantallas/cuenta/mi_cuenta.dart';
import 'pantallas/cuenta/pagos.dart';
import 'pantallas/cuenta/red.dart';
import 'pantallas/comunes/buscar.dart';
import 'pantallas/comunes/cuenta.dart';
import 'pantallas/comunes/pendiente.dart';
import 'pantallas/comunes/pestanas.dart';
import 'pantallas/cotizaciones/carrito.dart';
import 'pantallas/cotizaciones/cotizaciones.dart';
import 'pantallas/cotizaciones/muestras.dart';
import 'pantallas/fabricante/formulario_producto.dart';
import 'pantallas/fabricante/perfil.dart';
import 'pantallas/ingreso/ingresar.dart';
import 'pantallas/cuenta/politica.dart';
import 'pantallas/ingreso/registro.dart';
import 'pantallas/inicio/inicio.dart';
import 'pantallas/operacion/casos.dart';
import 'pantallas/operacion/dinero.dart';
import 'pantallas/operacion/planificacion.dart';
import 'pantallas/operacion/seguimiento.dart';
import 'pantallas/ordenes/ordenes.dart';
import 'widgets/comunes.dart';

/// Rutas de la app. Las cinco pestañas siguen el prototipo móvil: Inicio, Catálogo o Productos,
/// Pedidos, Chat y Cuenta. Los demás módulos se abren encima de las pestañas.
class Rutas {
  static const cargando = '/cargando';
  static const ingresar = '/ingresar';
  static const registro = '/registro';
  static const avisoInterno = '/aviso-interno';
  static const privacidad = '/privacidad'; // pública, con o sin sesión
  static const inicio = '/inicio';
  static const segunda = '/explorar'; // catálogo del comprador o productos del fabricante
  static const pedidos = '/pedidos';
  static const chat = '/chat';
  static const cuenta = '/cuenta';
  static const buscar = '/buscar';
  static String modulo(String clave) => '/modulo/$clave';
  static String producto(int id) => '/producto/$id';
  static String fabricante(int id) => '/fabricante/$id';
  static String cotizacion(int id) => '/cotizacion/$id';
  static String conversacion(int id) => '/conversacion/$id';
  static const productoNuevo = '/mi-producto/nuevo';
  static String miProducto(int id) => '/mi-producto/$id';
  static String orden(int id) => '/orden/$id';
  static String caso(int id) => '/caso/$id';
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

/// Pantalla de un módulo que se abre encima de las pestañas; los que aún no están en la app muestran el aviso.
Widget pantallaDeModulo(String clave) => switch (clave) {
      'recomendados' => const PantallaListaProductos.recomendados(),
      'favoritos' => const PantallaListaProductos.favoritos(),
      'fabricantes_verificados' => const PantallaFabricantes(),
      'mis_cotizaciones' => const PantallaCotizaciones(),
      'carrito' => const PantallaCarrito(),
      'muestras' => const PantallaMuestras(),
      'solicitudes' => const PantallaCotizaciones.solicitudes(),
      'perfil_fabricante' => const PantallaPerfilEmpresa(),
      'mis_anticipos' => const PantallaAnticipos(),
      'estado_cuenta' => const PantallaEstadoCuenta(),
      'mis_pagos' => const PantallaMisPagos(),
      'mis_casos' => const PantallaCasos(),
      'seguimiento' => const PantallaSeguimiento(),
      'planificacion' => const PantallaPlanificacion(),
      'mis_proveedores' => const PantallaProveedores(),
      'mis_clientes' => const PantallaClientes(),
      'cuenta' => const PantallaMiCuenta(),
      'membresia' => const PantallaMembresia(),
      'mi_publicidad' => const PantallaMiPublicidad(),
      'recomienda' => const PantallaRecomienda(),
      'verificacion' => const PantallaVerificacion(),
      'ayuda' => const PantallaAyudaSoporte(),
      _ => PantallaPendiente(clave: clave),
    };

int _id(GoRouterState estado) => int.tryParse(estado.pathParameters['id'] ?? '') ?? 0;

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
      if (lugar == Rutas.privacidad) return null;
      final usuario = sesion.usuario;
      if (usuario == null) {
        // Sin sesión solo se puede ingresar, crear una cuenta o leer la política de privacidad.
        return lugar == Rutas.ingresar || lugar == Rutas.avisoInterno || lugar == Rutas.registro ? null : Rutas.ingresar;
      }
      // P-63: la app es para compradores y fabricantes.
      if (usuario.esInterno) return lugar == Rutas.avisoInterno ? null : Rutas.avisoInterno;
      if (lugar == Rutas.cargando || lugar == Rutas.ingresar || lugar == Rutas.avisoInterno || lugar == Rutas.registro || lugar == '/') return Rutas.inicio;
      return null;
    },
    routes: [
      GoRoute(path: Rutas.cargando, builder: (_, _) => const Scaffold(body: Cargando())),
      GoRoute(path: Rutas.ingresar, builder: (_, _) => const PantallaIngresar()),
      GoRoute(path: Rutas.avisoInterno, builder: (_, _) => const AvisoInterno()),
      GoRoute(path: Rutas.privacidad, builder: (_, _) => const PantallaPolitica()),
      GoRoute(path: Rutas.registro, builder: (_, estado) => PantallaRegistro(codigoReferido: estado.uri.queryParameters['ref'])),
      StatefulShellRoute.indexedStack(
        builder: (context, estado, navegacion) => MarcoPestanas(navegacion: navegacion),
        branches: [
          StatefulShellBranch(routes: [GoRoute(path: Rutas.inicio, builder: (_, _) => const PantallaInicio())]),
          StatefulShellBranch(routes: [GoRoute(path: Rutas.segunda, builder: (_, _) => const PestanaSegunda())]),
          StatefulShellBranch(routes: [GoRoute(path: Rutas.pedidos, builder: (_, _) => const PantallaOrdenes())]),
          StatefulShellBranch(routes: [GoRoute(path: Rutas.chat, builder: (_, _) => const PantallaChat())]),
          StatefulShellBranch(routes: [GoRoute(path: Rutas.cuenta, builder: (_, _) => const PantallaCuenta())]),
        ],
      ),
      GoRoute(path: '/modulo/:clave', builder: (_, estado) => pantallaDeModulo(estado.pathParameters['clave']!)),
      GoRoute(path: Rutas.buscar, builder: (_, _) => const PantallaBuscar()),
      GoRoute(path: '/producto/:id', builder: (_, estado) => PantallaFicha(id: _id(estado))),
      GoRoute(path: '/fabricante/:id', builder: (_, estado) => PantallaPerfilFabricante(id: _id(estado))),
      GoRoute(path: '/cotizacion/:id', builder: (_, estado) => PantallaCotizacion(id: _id(estado))),
      GoRoute(path: '/conversacion/:id', builder: (_, estado) => PantallaConversacion(id: _id(estado))),
      GoRoute(path: '/orden/:id', builder: (_, estado) => PantallaExpediente(id: _id(estado))),
      GoRoute(path: '/caso/:id', builder: (_, estado) => PantallaCaso(id: _id(estado))),
      GoRoute(path: Rutas.productoNuevo, builder: (_, _) => const PantallaFormularioProducto()),
      GoRoute(path: '/mi-producto/:id', builder: (_, estado) => PantallaFormularioProducto(id: _id(estado))),
    ],
  );
});
