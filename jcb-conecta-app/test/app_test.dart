import 'dart:io';

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:jcb_conecta/core/api.dart';
import 'package:jcb_conecta/core/formato.dart';
import 'package:jcb_conecta/core/sesion.dart';
import 'package:jcb_conecta/datos/fabricante.dart';
import 'package:jcb_conecta/datos/impuestos.dart';
import 'package:jcb_conecta/datos/modelos.dart';
import 'package:jcb_conecta/estado/datos.dart';
import 'package:jcb_conecta/estado/fabricante.dart';
import 'package:jcb_conecta/estado/operacion.dart';
import 'package:jcb_conecta/estado/push.dart';
import 'package:jcb_conecta/main.dart';
import 'package:jcb_conecta/widgets/impuestos.dart';

import 'api_simulada.dart';

/// Abre la app con la API simulada y un almacén de sesión en memoria.
Future<ApiSimulada> abrirApp(WidgetTester tester, Map<String, (int, Object?)> respuestas,
    {String? token, List<Override> overrides = const [], ServicioPush? push}) async {
  final api = ApiSimulada(respuestas);
  await tester.pumpWidget(ProviderScope(
    overrides: [
      adaptadorHttpProvider.overrideWithValue(api),
      almacenProvider.overrideWithValue(AlmacenMemoria(token)),
      servicioPushProvider.overrideWithValue(push ?? PushSimulado(disponible: false)),
      ...overrides,
    ],
    child: const AppJcb(fuenteArchivo: false),
  ));
  await tester.pumpAndSettle();
  return api;
}

/// Desplaza la lista vertical de la pantalla de arriba hasta que se vea [f] (no la de un campo de texto de varias
/// líneas, que también es desplazable). scrollUntilVisible no vuelve a dibujar después de mostrar el elemento:
/// sin el pumpAndSettle, el siguiente toque usaría la posición anterior.
Future<void> bajarHasta(WidgetTester tester, Finder f) async {
  await tester.scrollUntilVisible(f, 200,
      scrollable: find
          .byElementPredicate((e) =>
              e.widget is Scrollable && (e.widget as Scrollable).axisDirection == AxisDirection.down && (e.widget as Scrollable).physics is! NeverScrollableScrollPhysics && e.findAncestorWidgetOfExactType<EditableText>() == null)
          .last);
  await tester.pumpAndSettle();
}

/// Selector de fotos y videos simulado: devuelve un video de la duración indicada, sin abrir la galería.
class SelectorSimulado implements SelectorArchivos {
  SelectorSimulado({this.segundosVideo = 30});
  final int segundosVideo;

  @override
  Future<List<ArchivoElegido>> fotosDeGaleria(int maximo) async => const [];

  @override
  Future<ArchivoElegido?> fotoDeCamara() async => null;

  @override
  Future<ArchivoElegido?> video() async => const ArchivoElegido(ruta: 'video.mp4', nombre: 'video.mp4');

  @override
  Future<int?> duracion(ArchivoElegido video) async => segundosVideo;
}

/// Firebase simulado: token fijo y avisos que la prueba empuja a mano.
class PushSimulado implements ServicioPush {
  PushSimulado({this.disponible = true, this.permiso = true, this.datosIniciales});
  final bool disponible;
  final bool permiso;
  final Map<String, dynamic>? datosIniciales;
  final tocadasCtrl = StreamController<Map<String, dynamic>>.broadcast();
  final primerPlanoCtrl = StreamController<String>.broadcast();
  final tokenCtrl = StreamController<String>.broadcast();

  @override
  Future<bool> iniciar() async => disponible;
  @override
  Future<bool> pedirPermiso() async => permiso;
  @override
  Future<String?> token() async => 'fcm-telefono-1';
  @override
  Stream<String> get tokenNuevo => tokenCtrl.stream;
  @override
  Stream<Map<String, dynamic>> get tocadas => tocadasCtrl.stream;
  @override
  Future<Map<String, dynamic>?> inicial() async => datosIniciales;
  @override
  Stream<String> get enPrimerPlano => primerPlanoCtrl.stream;
  @override
  String get plataforma => 'android';
}

/// Campos de texto de un formulario con archivos enviado a la API simulada.
Map<String, String> camposDe(RequestOptions pedido) => {for (final e in (pedido.data as FormData).fields) e.key: e.value};

/// Toca una tarjeta dinámica (chip): primero la trae a la vista, porque la fila se desliza de lado.
Future<void> tocarTarjeta(WidgetTester tester, Pattern etiqueta) async {
  final f = find.bySemanticsLabel(etiqueta);
  await tester.ensureVisible(f);
  await tester.pumpAndSettle();
  await tester.tap(f);
}

Future<void> ingresar(WidgetTester tester, String correo, String password) async {
  await tester.enterText(find.widgetWithText(TextField, 'Correo'), correo);
  await tester.enterText(find.widgetWithText(TextField, 'Contraseña'), password);
  await tester.tap(find.widgetWithText(FilledButton, 'Ingresar'));
  await tester.pumpAndSettle();
}

void main() {
  setUpAll(() => initializeDateFormatting('es'));

  group('Formatos (iguales a la web)', () {
    test('montos en US\$ con dos decimales y separador de miles', () {
      expect(monto(6023.52), 'US\$ 6,023.52');
      expect(monto(0), 'US\$ 0.00');
      expect(monto(null), '—');
    });

    test('la fecha de hoy es la de Lima aunque el teléfono ya esté en el día siguiente', () {
      // 00:30 en Caracas (UTC-4) = 04:30 UTC = 23:30 del día anterior en Lima.
      expect(hoyEnLima(DateTime.utc(2026, 12, 11, 4, 30)), DateTime(2026, 12, 10));
      expect(hoyEnLima(DateTime.utc(2026, 12, 11, 5, 30)), DateTime(2026, 12, 11));
    });

    test('duración del video y primer nombre', () {
      expect(duracion(60), '1:00 min');
      expect(duracion(0), 'Sin video');
      expect(primerNombre('Ana María Pérez'), 'Ana');
    });
  });

  group('Menú', () {
    final menu = Menu.desdeJson(menuComprador);

    test('el enlace de una notificación lleva a su módulo', () {
      expect(menu.itemDeRuta('/mis-ordenes/2')?.clave, 'mis_ordenes');
      expect(menu.itemDeRuta('/mis-cotizaciones')?.clave, 'mis_cotizaciones');
      expect(menu.itemDeRuta('/otra-cosa'), isNull);
    });

    test('la ayuda elige la variante del tipo de empresa', () {
      final contenido = {
        'inicio': {
          'comprador': {'proposito': 'Para compradores'},
          'fabricante': {'proposito': 'Para fabricantes'},
        },
        'catalogo': {'proposito': 'Igual para todos'},
      };
      expect(ayudaDe(contenido, 'inicio', 'fabricante')?.proposito, 'Para fabricantes');
      expect(ayudaDe(contenido, 'catalogo', 'comprador')?.proposito, 'Igual para todos');
      expect(ayudaDe(contenido, 'no_existe', 'comprador'), isNull);
    });
  });

  group('Ingreso', () {
    testWidgets('credenciales incorrectas: muestra el mensaje de la API bajo el correo', (tester) async {
      final api = await abrirApp(tester, {
        'POST /auth/login': (422, {
          'message': 'El correo o la contraseña no son correctos.',
          'errors': {'correo': ['El correo o la contraseña no son correctos.']},
        }),
      });
      await ingresar(tester, 'ana@comercial.test', 'mala');
      expect(find.text('El correo o la contraseña no son correctos.'), findsOneWidget);
      expect(find.text('Ingresa a JCB CONECTA'), findsOneWidget);
      expect(api.recibio('POST /auth/login'), isTrue);
    });

    testWidgets('comprador: ingresa y ve su Inicio con indicadores y pestañas', (tester) async {
      await abrirApp(tester, apiComprador());
      await ingresar(tester, 'ana@comercial.test', 'clave-de-prueba');
      expect(find.text('Hola, Ana'), findsOneWidget);
      expect(find.text('3 / 5'), findsOneWidget);
      expect(find.text('US\$ 1,250.50'), findsOneWidget);
      for (final pestana in ['Inicio', 'Catálogo', 'Pedidos', 'Chat', 'Cuenta']) {
        expect(find.text(pestana), findsWidgets);
      }
    });

    testWidgets('segundo paso: pide el código y envía el token temporal', (tester) async {
      final respuestas = apiComprador()
        ..['POST /auth/login'] = (200, {'requiere_dos_pasos': true, 'configurar': false, 'token_temporal': 'temporal-1'})
        ..['POST /auth/dos-pasos'] = (200, {'token': 't-2', 'usuario': usuarioComprador});
      final api = await abrirApp(tester, respuestas);
      await ingresar(tester, 'ana@comercial.test', 'clave-de-prueba');
      expect(find.text('Verificación en dos pasos'), findsOneWidget);
      await tester.enterText(find.widgetWithText(TextField, 'Código'), '123456');
      await tester.tap(find.widgetWithText(FilledButton, 'Verificar'));
      await tester.pumpAndSettle();
      final pedido = api.pedidos.firstWhere((p) => p.path == '/auth/dos-pasos');
      expect(pedido.headers['Authorization'], 'Bearer temporal-1');
      expect(find.text('Hola, Ana'), findsOneWidget);
    });

    testWidgets('usuario de JCB: la app indica usar la versión web (P-63)', (tester) async {
      final respuestas = apiComprador()
        ..['POST /auth/login'] = (200, {'token': 't-3', 'usuario': usuarioInterno});
      final api = await abrirApp(tester, respuestas);
      await ingresar(tester, 'luis@jcb.test', 'clave-de-prueba');
      expect(find.text('Abrir la versión web'), findsOneWidget);
      expect(api.recibio('GET /inicio'), isFalse);
    });

    testWidgets('usuario de JCB sin dos pasos configurado: no se configura en la app', (tester) async {
      final respuestas = apiComprador()
        ..['POST /auth/login'] = (200, {'requiere_dos_pasos': true, 'configurar': true, 'token_temporal': 'temporal-2', 'secreto': 'X'});
      await abrirApp(tester, respuestas);
      await ingresar(tester, 'luis@jcb.test', 'clave-de-prueba');
      expect(find.text('Usa la versión web'), findsOneWidget);
    });
  });

  group('Sesión', () {
    testWidgets('sesión guardada: abre directo en Inicio', (tester) async {
      final api = await abrirApp(tester, apiComprador(), token: 't-guardado');
      expect(find.text('Hola, Ana'), findsOneWidget);
      expect(api.pedidos.first.headers['Authorization'], 'Bearer t-guardado');
    });

    testWidgets('si la API responde 401, vuelve al ingreso con el aviso', (tester) async {
      final respuestas = apiComprador()..['GET /inicio'] = (401, {'message': 'Tu sesión no es válida o venció. Ingresa de nuevo.'});
      await abrirApp(tester, respuestas, token: 't-vencido');
      expect(find.text('Ingresa a JCB CONECTA'), findsOneWidget);
      expect(find.text('Tu sesión no es válida o venció. Ingresa de nuevo.'), findsOneWidget);
    });

    testWidgets('Cuenta muestra el menú del rol y cierra la sesión', (tester) async {
      final api = await abrirApp(tester, apiComprador(), token: 't-1');
      await tester.tap(find.text('Cuenta').last);
      await tester.pumpAndSettle();
      expect(find.text('Muestras'), findsOneWidget);
      await bajarHasta(tester, find.text('Cerrar sesión'));
      await tester.tap(find.text('Cerrar sesión'));
      await tester.pumpAndSettle();
      expect(api.recibio('POST /auth/logout'), isTrue);
      expect(find.text('Ingresa a JCB CONECTA'), findsOneWidget);
    });

    testWidgets('un módulo que aún no está en la app lo dice y ofrece la web', (tester) async {
      // Un módulo nuevo de la web que la app todavía no tiene.
      final menu = {
        ...menuComprador,
        'secciones': [
          ...menuComprador['secciones'] as List,
          {
            'seccion': 'Nuevos',
            'items': [
              {'clave': 'modulo_nuevo', 'titulo': 'Módulo nuevo', 'ruta': '/modulo-nuevo', 'icono': 'Package'},
            ],
          },
        ],
      };
      await abrirApp(tester, apiComprador()..['GET /menu'] = (200, menu), token: 't-1');
      await tester.tap(find.text('Cuenta').last);
      await tester.pumpAndSettle();
      await bajarHasta(tester, find.text('Módulo nuevo'));
      await tester.tap(find.text('Módulo nuevo'));
      await tester.pumpAndSettle();
      expect(find.textContaining('todavía no está en la app'), findsOneWidget);
      expect(find.text('Abrir en la web'), findsOneWidget);
    });
  });

  group('APP-2 Comercial del comprador', () {
    Future<ApiSimulada> abrirCatalogo(WidgetTester tester) async {
      final api = await abrirApp(tester, apiComercial(), token: 't-1');
      await tester.tap(find.text('Catálogo').last);
      await tester.pumpAndSettle();
      return api;
    }

    testWidgets('catálogo: tarjetas dinámicas con conteo y búsqueda', (tester) async {
      await abrirCatalogo(tester);
      expect(find.text('Polo pique'), findsOneWidget);
      expect(find.text('Casaca denim'), findsOneWidget);
      // «Pedido mínimo bajo» cuenta solo la casaca (40 u.) y filtra al tocarla.
      await tocarTarjeta(tester, RegExp(r'^Pedido mínimo bajo: 1'));
      await tester.pumpAndSettle();
      expect(find.text('Polo pique'), findsNothing);
      expect(find.text('Casaca denim'), findsOneWidget);
      await tester.tap(find.text('Limpiar filtros'));
      await tester.pumpAndSettle();
      await tester.enterText(find.widgetWithText(TextField, 'Buscar producto o fabricante'), 'zzz');
      await tester.pumpAndSettle();
      expect(find.text('Ningún producto coincide con los filtros.'), findsOneWidget);
    });

    testWidgets('catálogo (F2-5): banner de marcas y productos con la etiqueta «Publicidad»', (tester) async {
      final productos = [{...(catalogo['productos'] as List).first as Map<String, dynamic>, 'publicidad': true}, (catalogo['productos'] as List).last];
      await abrirApp(tester, {
        ...apiComercial(),
        'GET /catalogo': (200, {
          ...catalogo,
          'productos': productos,
          'publicidad': {
            'banner': [{'id': 1, 'razon_social': 'Confecciones Prueba SAC', 'rubro': 'Polos', 'ciudad': 'Lima', 'imagen': null, 'productos': 2}],
            'categoria': null,
          },
        }),
      }, token: 't-1');
      await tester.tap(find.text('Catálogo').last);
      await tester.pumpAndSettle();
      expect(find.text('Publicidad'), findsNWidgets(2));
      expect(find.text('Polos · Lima · 2 productos'), findsOneWidget);
    });

    testWidgets('el filtro de categoría lo aplica la API', (tester) async {
      final api = await abrirCatalogo(tester);
      await tester.tap(find.byTooltip('Filtros'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Todas las categorías').last);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Polos').last);
      await tester.pumpAndSettle();
      expect(api.pedidos.last.path, '/catalogo');
      expect(api.pedidos.where((p) => p.path == '/catalogo').last.queryParameters['categoria_id'], 1);
    });

    testWidgets('favorito: el corazón guarda el producto y avisa', (tester) async {
      final api = await abrirCatalogo(tester);
      await tester.tap(find.byTooltip('Añadir a favoritos').first);
      await tester.pumpAndSettle();
      expect(api.recibio('POST /favoritos/1'), isTrue);
      expect(find.text('Guardado en favoritos.'), findsOneWidget);
      expect(find.byTooltip('Quitar de favoritos'), findsOneWidget);
    });

    testWidgets('ficha: stock, escalas y solicitud de cotización', (tester) async {
      final api = await abrirCatalogo(tester);
      await tester.tap(find.text('Polo pique'));
      await tester.pumpAndSettle();
      await bajarHasta(tester, find.text('Agotado'));
      await bajarHasta(tester, find.text('360 u. o más'));
      await bajarHasta(tester, find.widgetWithText(FilledButton, 'Solicitar cotización'));
      expect(find.textContaining('Cotizaciones del mes: 3 / 5'), findsOneWidget);
      await tester.enterText(find.widgetWithText(TextField, 'Cantidad'), '300');
      await tester.tap(find.widgetWithText(FilledButton, 'Solicitar cotización'));
      await tester.pumpAndSettle();
      final pedido = api.pedidos.firstWhere((p) => p.method == 'POST' && p.path == '/cotizaciones');
      expect(pedido.data, containsPair('cantidad', 300));
      expect(pedido.data, containsPair('producto_id', 1));
      expect(find.text('Mis cotizaciones'), findsWidgets);
    });

    testWidgets('por tallas y colores: exige el mínimo, envía la grilla y vuelve a la ficha', (tester) async {
      final api = await abrirCatalogo(tester);
      await tester.tap(find.text('Polo pique'));
      await tester.pumpAndSettle();
      await bajarHasta(tester, find.text('Cotización por tallas y colores'));
      await tester.tap(find.text('Cotización por tallas y colores'));
      await tester.pumpAndSettle();
      final celdas = find.byType(TextField);
      await tester.enterText(celdas.at(0), '100');
      // El botón queda en la zona de precarga de la lista: se baja hasta construirlo y luego se trae a la vista.
      await tester.dragUntilVisible(find.text('Enviar solicitud', skipOffstage: false), find.byType(ListView).last, const Offset(0, -300));
      await tester.ensureVisible(find.text('Enviar solicitud', skipOffstage: false));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Enviar solicitud'));
      await tester.pumpAndSettle();
      expect(find.text('El pedido mínimo es 120 unidades (tienes 100).'), findsOneWidget);
      expect(api.recibio('POST /cotizaciones'), isFalse);
      await tester.drag(find.byType(ListView).last, const Offset(0, 600));
      await tester.pumpAndSettle();
      await tester.enterText(celdas.at(1), '20');
      // El botón queda en la zona de precarga de la lista: se baja hasta construirlo y luego se trae a la vista.
      await tester.dragUntilVisible(find.text('Enviar solicitud', skipOffstage: false), find.byType(ListView).last, const Offset(0, -300));
      await tester.ensureVisible(find.text('Enviar solicitud', skipOffstage: false));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Enviar solicitud'));
      await tester.pumpAndSettle();
      final pedido = api.pedidos.firstWhere((p) => p.method == 'POST' && p.path == '/cotizaciones');
      expect((pedido.data as Map)['variantes'], [
        {'color': 'Negro', 'talla': 'S', 'cantidad': 100},
        {'color': 'Negro', 'talla': 'M', 'cantidad': 20},
      ]);
      expect(find.text('Solicitud CT-0005 enviada al fabricante.'), findsOneWidget);
      // Atrás desde Mis cotizaciones vuelve a la ficha, no al formulario.
      await tester.tap(find.byTooltip('Atrás'));
      await tester.pumpAndSettle();
      expect(find.text('Enviar solicitud'), findsNothing);
      expect(find.text('Cotización por tallas y colores'), findsOneWidget);
    });

    testWidgets('cotización respondida: aceptar con la modalidad elegida', (tester) async {
      final api = await abrirApp(tester, apiComercial(), token: 't-1');
      await tester.tap(find.text('Cuenta').last);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Mis cotizaciones'));
      await tester.pumpAndSettle();
      expect(find.bySemanticsLabel(RegExp(r'^Por decidir: 1')), findsOneWidget);
      await tester.tap(find.text('CT-0004'));
      await tester.pumpAndSettle();
      await bajarHasta(tester, find.widgetWithText(FilledButton, 'Aceptar'));
      await tester.tap(find.widgetWithText(FilledButton, 'Aceptar'));
      await tester.pumpAndSettle();
      expect(find.textContaining('la modalidad queda bloqueada'), findsOneWidget);
      await tester.tap(find.text('B · Trading'));
      await tester.tap(find.text('Aceptar y crear orden'));
      await tester.pumpAndSettle();
      final pedido = api.pedidos.firstWhere((p) => p.path == '/cotizaciones/4/aceptar');
      expect(pedido.data, {'modalidad': 'B'});
      expect(find.text('Cotización aceptada: se creó la orden OC-2612-009.'), findsOneWidget);
    });

    testWidgets('contraoferta: envía el precio propuesto', (tester) async {
      final api = await abrirApp(tester, apiComercial(), token: 't-1');
      await tester.tap(find.text('Cuenta').last);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Mis cotizaciones'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('CT-0004'));
      await tester.pumpAndSettle();
      await bajarHasta(tester, find.text('Enviar contraoferta'));
      expect(find.text('4.85'), findsOneWidget);
      await tester.tap(find.text('Enviar contraoferta'));
      await tester.pumpAndSettle();
      expect(api.pedidos.firstWhere((p) => p.path == '/cotizaciones/4/contraoferta').data, {'precio': 4.85, 'comentario': null});
    });

    testWidgets('carrito: se agrega desde la ficha y el aviso lleva al carrito', (tester) async {
      final api = await abrirCatalogo(tester);
      await tester.tap(find.text('Polo pique'));
      await tester.pumpAndSettle();
      await bajarHasta(tester, find.text('Agregar al carrito'));
      await tester.enterText(find.widgetWithText(TextField, 'Cantidad'), '200');
      await tester.tap(find.text('Agregar al carrito'));
      await tester.pumpAndSettle();
      expect(api.pedidos.firstWhere((p) => p.method == 'POST' && p.path == '/carrito').data, {'producto_id': 1, 'cantidad': 200, 'indicaciones': null, 'solicita_muestra': false});
      expect(api.recibio('POST /cotizaciones'), isFalse);
      await tester.tap(find.text('Ver carrito'));
      await tester.pumpAndSettle();
      expect(find.text('Mi carrito'), findsOneWidget);
    });

    testWidgets('carrito: envía solo los productos listos, edita y quita', (tester) async {
      final api = await abrirApp(tester, apiComercial(), token: 't-1');
      await tester.tap(find.text('Cuenta').last);
      await tester.pumpAndSettle();
      await bajarHasta(tester, find.text('Mi carrito'));
      await tester.tap(find.text('Mi carrito'));
      await tester.pumpAndSettle();
      expect(find.text('El pedido mínimo ahora es de 60 unidades.', skipOffstage: false), findsOneWidget);
      // El que no cumple el mínimo no se puede elegir ni cuenta en el botón.
      await tester.tap(find.text('Solicitar 1 cotización'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Enviar solicitudes'));
      await tester.pumpAndSettle();
      final envio = api.pedidos.firstWhere((p) => p.path == '/carrito/enviar').data as Map;
      expect(envio['items'], [11]);
      expect(envio['incoterm'], 'FOB Callao');
      expect(find.text('Mis cotizaciones'), findsWidgets);
      await tester.tap(find.byTooltip('Atrás'));
      await tester.pumpAndSettle();

      await bajarHasta(tester, find.text('Quitar').last);
      await tester.tap(find.text('Editar').last);
      await tester.pumpAndSettle();
      await tester.enterText(find.widgetWithText(TextField, 'Cantidad'), '60');
      await tester.tap(find.text('Guardar cambios'));
      await tester.pumpAndSettle();
      expect(api.pedidos.firstWhere((p) => p.method == 'PATCH').data, {'cantidad': 60, 'indicaciones': null, 'solicita_muestra': false});

      await tester.tap(find.text('Quitar').last);
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(FilledButton, 'Quitar'));
      await tester.pumpAndSettle();
      expect(api.recibio('DELETE /carrito/12'), isTrue);
    });

    testWidgets('impuestos estimados: detalle por país sin sumarse al total', (tester) async {
      final d = EstimadoImpuestos.desdeJson({
        'mercaderia': 1000, 'flete': 50, 'seguro': 5, 'valor_aduana': 1055, 'total': 105.5,
        'lineas': [
          {'pais': 'Venezuela', 'nombre': 'Arancel', 'tasa': 10, 'base': 1055, 'monto': 105.5},
        ],
      });
      expect(EstimadoImpuestos.desdeJson(null), isNull);
      await tester.pumpWidget(MaterialApp(home: Scaffold(body: DetalleImpuestos(d!))));
      expect(find.text('Arancel (10 %)'), findsOneWidget);
      expect(find.textContaining('no forma parte de lo que se paga a JCB'), findsOneWidget);
    });

    testWidgets('muestras: el comprador confirma la recepción', (tester) async {
      final api = await abrirApp(tester, apiComercial(), token: 't-1');
      await tester.tap(find.text('Cuenta').last);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Muestras'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Recibí la muestra'));
      await tester.pumpAndSettle();
      expect(api.pedidos.firstWhere((p) => p.path == '/muestras/1/accion').data, {'accion': 'recibir'});
      expect(find.text('Muestra recibida.'), findsOneWidget);
    });

    testWidgets('chat: mensaje retenido con aviso y opción de apelar', (tester) async {
      final api = await abrirApp(tester, apiComercial(), token: 't-1');
      await tester.tap(find.text('Chat').last);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Confecciones Prueba SAC'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Mensaje retenido por JCB'), findsOneWidget);
      expect(find.text('Apelar'), findsOneWidget);
      await tester.enterText(find.widgetWithText(TextField, 'Escribe un mensaje…'), 'Llámame');
      await tester.pump();
      await tester.tap(find.byTooltip('Enviar'));
      await tester.pumpAndSettle();
      expect(api.pedidos.firstWhere((p) => p.path == '/chat/hilos/1/mensajes').data, {'texto': 'Llámame'});
      expect(find.text('Tu mensaje tiene datos de contacto y pasó a revisión.'), findsOneWidget);
    });

    testWidgets('búsqueda global: secciones y la cotización abre su detalle', (tester) async {
      final api = await abrirApp(tester, apiComercial(), token: 't-1');
      await tester.tap(find.byTooltip('Buscar').first);
      await tester.pumpAndSettle();
      expect(find.text('Escribe al menos 2 letras.'), findsOneWidget);
      await tester.enterText(find.byType(TextField), 'polo');
      await tester.pump(const Duration(milliseconds: 350));
      await tester.pumpAndSettle();
      expect(api.pedidos.last.queryParameters['q'], 'polo');
      expect(find.text('Órdenes'), findsOneWidget);
      expect(find.text('Productos'), findsOneWidget);
      await tester.tap(find.text('CT-0004 · Polo pique'));
      await tester.pumpAndSettle();
      expect(find.text('Cotización CT-0004'), findsOneWidget);
    });
  });

  group('APP-3 Comercial del fabricante', () {
    Future<ApiSimulada> abrirComoFabricante(WidgetTester tester, {Map<String, dynamic>? detalleSolicitud, List<Override> overrides = const []}) async {
      final api = await abrirApp(tester, apiFabricante(detalleSolicitud: detalleSolicitud), token: 't-9', overrides: overrides);
      return api;
    }

    Future<void> irAProductos(WidgetTester tester) async {
      await tester.tap(find.text('Productos').last);
      await tester.pumpAndSettle();
    }

    Future<void> irAModulo(WidgetTester tester, String titulo) async {
      await tester.tap(find.text('Cuenta').last);
      await tester.pumpAndSettle();
      await bajarHasta(tester, find.text(titulo));
      await tester.tap(find.text(titulo));
      await tester.pumpAndSettle();
    }

    testWidgets('Mis productos: uso del plan, tarjetas y motivo del rechazo', (tester) async {
      await abrirComoFabricante(tester);
      await irAProductos(tester);
      expect(find.text('Mis productos'), findsOneWidget);
      expect(find.textContaining('Plan Básico: 2 de 3 productos'), findsOneWidget);
      expect(find.text('La foto principal está borrosa.'), findsOneWidget);
      await tocarTarjeta(tester, RegExp(r'^Rechazados: 1'));
      await tester.pumpAndSettle();
      expect(find.text('Polo pique'), findsNothing);
      expect(find.text('Casaca denim'), findsOneWidget);
    });

    testWidgets('pausar y eliminar desde el menú de la fila', (tester) async {
      final api = await abrirComoFabricante(tester);
      await irAProductos(tester);
      await tester.tap(find.byTooltip('Acciones de Polo pique'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Pausar'));
      await tester.pumpAndSettle();
      expect(api.recibio('PATCH /mis-productos/1/pausa'), isTrue);
      expect(find.text('Producto pausado.'), findsOneWidget);
      // El rechazado no se pausa: se edita.
      await tester.tap(find.byTooltip('Acciones de Casaca denim'));
      await tester.pumpAndSettle();
      expect(find.text('Pausar'), findsNothing);
      await tester.tapAt(const Offset(10, 10));
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip('Acciones de Polo pique'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Eliminar'));
      await tester.pumpAndSettle();
      expect(find.textContaining('JCB puede restaurarlo desde la papelera'), findsOneWidget);
      await tester.tap(find.widgetWithText(FilledButton, 'Eliminar'));
      await tester.pumpAndSettle();
      expect(api.recibio('DELETE /mis-productos/1'), isTrue);
    });

    testWidgets('subir producto: envía el formulario y vuelve con el aviso', (tester) async {
      final api = await abrirComoFabricante(tester);
      await irAProductos(tester);
      await tester.tap(find.text('Subir producto'));
      await tester.pumpAndSettle();
      expect(find.text('Subir producto'), findsOneWidget);
      await tester.enterText(find.widgetWithText(TextField, 'Nombre del producto'), 'Polo básico');
      await tester.tap(find.text('Selecciona…'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Polos').last);
      await tester.pumpAndSettle();
      await tester.enterText(find.widgetWithText(TextField, 'Precio por unidad (US\$)'), '3,9');
      await bajarHasta(tester, find.widgetWithText(TextField, 'Colores'));
      await tester.enterText(find.widgetWithText(TextField, 'Colores'), 'Negro, Blanco');
      await tester.enterText(find.widgetWithText(TextField, 'Tallas de la matriz'), 'S');
      await tester.pumpAndSettle();
      await tester.enterText(find.bySemanticsLabel(RegExp(r'^Stock Negro S')), '80');
      await bajarHasta(tester, find.text('Enviar a revisión'));
      await tester.tap(find.text('Enviar a revisión'));
      await tester.pumpAndSettle();
      final campos = camposDe(api.pedidos.firstWhere((p) => p.method == 'POST' && p.path == '/mis-productos'));
      expect(campos['nombre'], 'Polo básico');
      expect(campos['categoria_id'], '1');
      expect(campos['precio_unitario'], '3.9');
      expect(campos['precio_incluye_impuesto'], '0');
      expect(campos['pedido_minimo'], '60');
      expect(campos['variantes[0][stock]'], '80');
      expect(campos['variantes[1][color]'], 'Blanco');
      expect(campos['variantes[1][stock]'], '0');
      expect(find.text('Producto enviado a revisión de JCB.'), findsOneWidget);
      expect(find.text('Mis productos'), findsOneWidget);
    });

    testWidgets('con el plan lleno, «Subir producto» avisa en lugar de abrir el formulario', (tester) async {
      await abrirApp(tester, apiFabricante()..['GET /mis-productos'] = (200, misProductos(limite: 2)), token: 't-9');
      await irAProductos(tester);
      await tester.tap(find.text('Subir producto'));
      await tester.pumpAndSettle();
      expect(find.text('Llegaste al límite de 2 productos de tu plan Básico.'), findsOneWidget);
      expect(find.text('Enviar a revisión'), findsNothing);
    });

    testWidgets('video más largo que el plan: lo rechaza antes de subirlo', (tester) async {
      await abrirComoFabricante(tester, overrides: [selectorArchivosProvider.overrideWithValue(SelectorSimulado(segundosVideo: 95))]);
      await irAProductos(tester);
      await tester.tap(find.text('Subir producto'));
      await tester.pumpAndSettle();
      await bajarHasta(tester, find.text('Elegir video'));
      await tester.tap(find.text('Elegir video'));
      await tester.pumpAndSettle();
      expect(find.text('Tu plan Básico permite videos de hasta 1:00 min. Tu video dura 1:35 min.'), findsOneWidget);
    });

    testWidgets('editar un rechazado: carga sus datos y envía las variantes', (tester) async {
      final api = await abrirComoFabricante(tester);
      await irAProductos(tester);
      await tester.tap(find.byTooltip('Acciones de Casaca denim'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Editar'));
      await tester.pumpAndSettle();
      expect(find.textContaining('JCB lo rechazó: La foto principal está borrosa.'), findsOneWidget);
      expect(find.text('12.5'), findsOneWidget);
      expect(find.text('Casacas'), findsOneWidget);
      await bajarHasta(tester, find.bySemanticsLabel(RegExp(r'^Stock Azul L')));
      await tester.enterText(find.bySemanticsLabel(RegExp(r'^Stock Azul L')), '30');
      await bajarHasta(tester, find.widgetWithText(FilledButton, 'Guardar'));
      await tester.ensureVisible(find.widgetWithText(FilledButton, 'Guardar'));
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(FilledButton, 'Guardar'));
      await tester.pumpAndSettle();
      final campos = camposDe(api.pedidos.firstWhere((p) => p.method == 'POST' && p.path == '/mis-productos/2'));
      expect(campos['nombre'], 'Casaca denim');
      expect(campos['variantes[0][stock]'], '50');
      expect(campos['variantes[1][talla]'], 'L');
      expect(campos['variantes[1][stock]'], '30');
      expect(campos.containsKey('quitar_video'), isFalse);
      expect(find.text('Producto actualizado y enviado a revisión.'), findsOneWidget);
    });

    testWidgets('salir del formulario con cambios pide confirmación', (tester) async {
      final api = await abrirComoFabricante(tester);
      await irAProductos(tester);
      await tester.tap(find.text('Subir producto'));
      await tester.pumpAndSettle();
      await tester.enterText(find.widgetWithText(TextField, 'Nombre del producto'), 'Borrador');
      await tester.tap(find.byTooltip('Atrás'));
      await tester.pumpAndSettle();
      expect(find.text('¿Salir sin guardar?'), findsOneWidget);
      await tester.tap(find.text('Salir'));
      await tester.pumpAndSettle();
      expect(find.text('Mis productos'), findsOneWidget);
      expect(api.recibio('POST /mis-productos'), isFalse);
    });

    testWidgets('su ficha: se ve como la verá el comprador, sin cotizar ni favorito, y con «Editar»', (tester) async {
      await abrirComoFabricante(tester);
      await irAProductos(tester);
      await tester.tap(find.text('Polo pique'));
      await tester.pumpAndSettle();
      expect(find.byTooltip('Editar producto'), findsOneWidget);
      expect(find.byTooltip('Añadir a favoritos'), findsNothing);
      expect(find.text('Consultar por chat'), findsNothing);
      await bajarHasta(tester, find.text('360 u. o más'));
      expect(find.text('Solicitar cotización'), findsNothing);
    });

    testWidgets('solicitudes: responde con las escalas sugeridas, plazo y condición de pago', (tester) async {
      final api = await abrirComoFabricante(tester);
      await irAModulo(tester, 'Solicitudes');
      expect(find.text('Solicitudes de cotización'), findsOneWidget);
      expect(find.bySemanticsLabel(RegExp(r'^Por responder: 1')), findsOneWidget);
      expect(find.bySemanticsLabel(RegExp(r'^Contraofertas por resolver: 1')), findsOneWidget);
      expect(find.text('Comercial Uno C.A. · Caracas'), findsWidgets);
      await tester.tap(find.text('CT-0004'));
      await tester.pumpAndSettle();
      expect(find.text('Aceptar'), findsNothing);
      await bajarHasta(tester, find.text('Responder con precio y plazo'));
      await tester.tap(find.text('Responder con precio y plazo'));
      await tester.pumpAndSettle();
      expect(find.text('4.80'), findsOneWidget);
      expect(find.text('4.42'), findsOneWidget);
      await tester.enterText(find.widgetWithText(TextField, 'Plazo de entrega (días)'), '20');
      await bajarHasta(tester, find.text('Enviar cotización'));
      await tester.tap(find.text('Enviar cotización'));
      await tester.pumpAndSettle();
      expect(api.pedidos.firstWhere((p) => p.path == '/cotizaciones/4/responder').data, {
        'escalas': [
          {'desde': 120, 'precio': 4.8},
          {'desde': 360, 'precio': 4.61},
          {'desde': 960, 'precio': 4.42},
        ],
        'plazo_dias': 20,
        'validez_dias': 15,
        'condicion_pago': '50 % anticipo · 50 % contra despacho',
        'precio_incluye_impuesto': false,
      });
      expect(find.text('Cotización enviada: US\$ 4.80 por unidad para 600 u.'), findsOneWidget);
      expect(find.text('Cotización CT-0004'), findsOneWidget);
    });

    testWidgets('contraoferta del comprador: el fabricante la acepta', (tester) async {
      final api = await abrirComoFabricante(tester);
      await irAModulo(tester, 'Solicitudes');
      await tester.tap(find.text('CT-0005'));
      await tester.pumpAndSettle();
      await bajarHasta(tester, find.text('Mantener mi precio'));
      expect(find.text('«Recompra mensual»'), findsOneWidget);
      expect(find.text('Enviar contraoferta'), findsNothing);
      await tester.tap(find.widgetWithText(FilledButton, 'Aceptar'));
      await tester.pumpAndSettle();
      expect(api.pedidos.firstWhere((p) => p.path == '/cotizaciones/5/contraoferta/resolver').data, {'aceptar': true});
      expect(find.text('Precio actualizado.'), findsOneWidget);
    });

    testWidgets('perfil del fabricante: datos de la empresa y uso del plan', (tester) async {
      await abrirComoFabricante(tester);
      await irAModulo(tester, 'Perfil del fabricante');
      expect(find.text('20123456789'), findsOneWidget);
      expect(find.text('Lima, Ate'), findsOneWidget);
      expect(find.text('2 de 3 · 1 publicado'), findsOneWidget);
      expect(find.text('hasta 1:00 min'), findsOneWidget);
    });
  });

  group('APP-4 Operación', () {
    /// Archivos que la app abrió con el menú del teléfono (nombre → tamaño).
    late Map<String, int> abiertos;

    Future<ApiSimulada> abrir(WidgetTester tester, {bool fabricante = false, Map<String, dynamic>? detalle, String? archivo}) {
      abiertos = {};
      return abrirApp(
        tester,
        apiOperacion(fabricante: fabricante, detalle: detalle),
        token: 't-1',
        overrides: [
          compartirArchivoProvider.overrideWithValue((bytes, nombre) async => abiertos[nombre] = bytes.length),
          if (archivo != null) selectorDocumentoProvider.overrideWithValue(() async => ArchivoElegido(ruta: archivo, nombre: 'voucher.pdf')),
        ],
      );
    }

    Future<void> irAPedidos(WidgetTester tester) async {
      await tester.tap(find.text('Pedidos').last);
      await tester.pumpAndSettle();
    }

    Future<void> irAModulo(WidgetTester tester, String titulo) async {
      await tester.tap(find.text('Cuenta').last);
      await tester.pumpAndSettle();
      await bajarHasta(tester, find.text(titulo));
      await tester.tap(find.text(titulo));
      await tester.pumpAndSettle();
    }

    Future<void> abrirOrden(WidgetTester tester) async {
      await irAPedidos(tester);
      await tester.tap(find.text('OC-2612-001'));
      await tester.pumpAndSettle();
    }

    testWidgets('Mis órdenes: valor en curso, atrasadas y búsqueda', (tester) async {
      await abrir(tester);
      await irAPedidos(tester);
      expect(find.text('Mis órdenes'), findsOneWidget);
      // Valor en curso: solo las activas (3,060 + 1,000; la entregada no suma).
      expect(find.bySemanticsLabel(RegExp(r'^Valor en curso: US\$ 4,060\.00\. 2 órdenes activas')), findsOneWidget);
      await tocarTarjeta(tester, RegExp(r'^Atrasadas: 1'));
      await tester.pumpAndSettle();
      expect(find.text('OC-2612-001'), findsNothing);
      expect(find.text('OC-2612-002'), findsOneWidget);
      await tester.tap(find.text('Limpiar filtros'));
      await tester.pumpAndSettle();
      await tester.enterText(find.widgetWithText(TextField, 'Buscar orden, producto o empresa'), 'oc-2612-003');
      await tester.pumpAndSettle();
      expect(find.text('OC-2612-003'), findsOneWidget);
      expect(find.text('OC-2612-002'), findsNothing);
    });

    testWidgets('expediente del comprador: acepta los términos', (tester) async {
      final api = await abrir(tester);
      await abrirOrden(tester);
      expect(find.text('Orden OC-2612-001'), findsOneWidget);
      expect(find.text('Falta tu aceptación de los términos TRADE PROTECT de esta orden.'), findsOneWidget);
      await tester.tap(find.text('Revisar términos'));
      await tester.pumpAndSettle();
      final boton = find.widgetWithText(FilledButton, 'Aceptar términos');
      expect(tester.widget<FilledButton>(boton).onPressed, isNull);
      await tester.tap(find.text('Leí y acepto los términos de esta orden.'));
      await tester.pumpAndSettle();
      await tester.tap(boton);
      await tester.pumpAndSettle();
      expect(api.pedidos.firstWhere((p) => p.path == '/ordenes/1/terminos').data, {'acepto': true});
      expect(find.text('Términos aceptados.'), findsOneWidget);
    });

    testWidgets('expediente: registra el anticipo con el monto sugerido', (tester) async {
      final archivo = File('${Directory.systemTemp.path}/voucher_prueba.pdf')..writeAsStringSync('pdf');
      final api = await abrir(tester, archivo: archivo.path);
      await abrirOrden(tester);
      await tester.tap(find.text('Pagos'));
      await tester.pumpAndSettle();
      expect(find.text('Saldo contra despacho (50 %)'), findsOneWidget);
      await tester.tap(find.text('Registrar anticipo'));
      await tester.pumpAndSettle();
      expect(find.text('1621.80'), findsOneWidget);
      expect(find.textContaining('Sugerido: US\$ 1,621.80 (50 %'), findsOneWidget);
      await tester.enterText(find.widgetWithText(TextField, 'Número de operación'), 'BCP-123');
      // El comprobante es obligatorio.
      await bajarHasta(tester, find.widgetWithText(FilledButton, 'Registrar'));
      await tester.tap(find.widgetWithText(FilledButton, 'Registrar'));
      await tester.pumpAndSettle();
      expect(find.text('Adjunta el comprobante del pago.'), findsOneWidget);
      await tester.tap(find.text('Elegir archivo'));
      await tester.pumpAndSettle();
      await bajarHasta(tester, find.widgetWithText(FilledButton, 'Registrar'));
      await tester.runAsync(() async {
        await tester.tap(find.widgetWithText(FilledButton, 'Registrar'));
        await Future<void>.delayed(const Duration(milliseconds: 300));
      });
      await tester.pumpAndSettle();
      final campos = camposDe(api.pedidos.firstWhere((p) => p.method == 'POST' && p.path == '/anticipos'));
      expect(campos['monto'], '1621.8');
      expect(campos['referencia'], 'BCP-123');
      expect(campos['orden_id'], '1');
      expect(campos['fecha_pago'], matches(RegExp(r'^\d{4}-\d{2}-\d{2}$')));
      expect(find.text('Anticipo AN-0003 registrado. JCB verificará el pago.'), findsOneWidget);
    });

    testWidgets('documentos: el PDF se descarga y se abre con el menú del teléfono', (tester) async {
      final api = await abrir(tester);
      await abrirOrden(tester);
      await tester.tap(find.text('Documentos'));
      await tester.pumpAndSettle();
      expect(find.text('Pendiente'), findsOneWidget);
      await tester.tap(find.text('Proforma de la cotización CT-0001'));
      await tester.pumpAndSettle();
      expect(api.recibio('GET /ordenes/1/documentos/proforma'), isTrue);
      expect(abiertos.keys, ['Proforma de la cotización CT-0001.pdf']);
    });

    testWidgets('historial de la orden (V4): qué pasó y quién lo hizo', (tester) async {
      await abrir(tester);
      await abrirOrden(tester);
      await tester.ensureVisible(find.text('Historial'));
      await tester.tap(find.text('Historial'));
      await tester.pumpAndSettle();
      expect(find.text('Orden creada al aceptar la cotización CT-0001'), findsOneWidget);
      expect(find.textContaining('· Comprador'), findsOneWidget);
    });

    testWidgets('abrir caso desde la orden: tipos disponibles y motivo mínimo', (tester) async {
      final api = await abrir(tester);
      await abrirOrden(tester);
      await bajarHasta(tester, find.text('Abrir caso'));
      await tester.tap(find.text('Abrir caso'));
      await tester.pumpAndSettle();
      expect(find.text('Disponible desde el despacho.'), findsOneWidget);
      await tester.tap(find.text('Reclamo'));
      await tester.enterText(find.widgetWithText(TextField, 'Motivo'), 'Corto');
      await tester.pumpAndSettle();
      await bajarHasta(tester, find.widgetWithText(FilledButton, 'Registrar'));
      expect(tester.widget<FilledButton>(find.widgetWithText(FilledButton, 'Registrar')).onPressed, isNull);
      await tester.enterText(find.widgetWithText(TextField, 'Motivo'), 'Faltan 10 prendas en la talla M.');
      await tester.pumpAndSettle();
      // V3: falta elegir sobre qué es.
      expect(tester.widget<FilledButton>(find.widgetWithText(FilledButton, 'Registrar')).onPressed, isNull);
      await tester.dragUntilVisible(find.text('¿Sobre qué es?'), find.byType(ListView).first, const Offset(0, 200));
      await tester.tap(find.text('¿Sobre qué es?'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Cantidad incompleta').last);
      await tester.pumpAndSettle();
      await tester.enterText(find.widgetWithText(TextField, 'Unidades afectadas (opcional)'), '10');
      await tester.pumpAndSettle();
      await bajarHasta(tester, find.widgetWithText(FilledButton, 'Registrar'));
      await tester.tap(find.widgetWithText(FilledButton, 'Registrar'));
      await tester.pumpAndSettle();
      final campos = camposDe(api.pedidos.firstWhere((p) => p.method == 'POST' && p.path == '/ordenes/1/casos'));
      expect(campos, {'tipo': 'Reclamo', 'motivo': 'Faltan 10 prendas en la talla M.', 'asunto': 'Cantidad incompleta', 'prioridad': 'Media', 'cantidad_afectada': '10'});
      expect(find.textContaining('Caso CS-0009 registrado'), findsOneWidget);
    });

    testWidgets('fabricante: marca el siguiente hito con confirmación', (tester) async {
      final api = await abrir(tester,
          fabricante: true,
          detalle: expediente(parte: 'fabricante', hito: 2, terminos: false, permisos: {'hito_siguiente': {'numero': 3, 'nombre': 'Control de calidad'}, 'subir_evidencia': true}));
      await abrirOrden(tester);
      expect(find.text('Pagos'), findsNothing);
      expect(find.text('Valor de la mercadería'), findsOneWidget);
      await tester.tap(find.text('Marcar «Control de calidad»'));
      await tester.pumpAndSettle();
      expect(find.textContaining('se avisará a las partes'), findsOneWidget);
      await tester.tap(find.widgetWithText(FilledButton, 'Marcar hito'));
      await tester.pumpAndSettle();
      expect(api.pedidos.firstWhere((p) => p.path == '/ordenes/1/hitos').data, {'numero': 3});
      expect(find.text('Hito registrado: Control de calidad.'), findsOneWidget);
    });

    testWidgets('Mis anticipos: sumas por estado y registro eligiendo la orden', (tester) async {
      final api = await abrir(tester);
      await irAModulo(tester, 'Mis anticipos');
      expect(find.bySemanticsLabel(RegExp(r'^En verificación: US\$ 1,621\.80')), findsOneWidget);
      expect(find.bySemanticsLabel(RegExp(r'^Órdenes por pagar: 1\. Esperan tu anticipo')), findsOneWidget);
      expect(find.text('Orden OC-2612-001 (indicada)'), findsOneWidget);
      await tester.tap(find.text('Comprobante'));
      await tester.pumpAndSettle();
      expect(api.recibio('GET /anticipos/1/comprobante'), isTrue);
      await tester.tap(find.text('Registrar anticipo'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Sin orden por ahora'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('OC-2612-001 · Polo pique').last);
      await tester.pumpAndSettle();
      expect(find.text('1621.80'), findsOneWidget);
    });

    testWidgets('estado de cuenta: saldo de la API y movimiento que no suma', (tester) async {
      final api = await abrir(tester);
      await irAModulo(tester, 'Estado de cuenta');
      expect(find.bySemanticsLabel(RegExp(r'^Saldo por pagar: US\$ 3,243\.60')), findsOneWidget);
      expect(find.text('No suma al saldo'), findsOneWidget);
      await tocarTarjeta(tester, RegExp(r'^Anticipos por confirmar: 1'));
      await tester.pumpAndSettle();
      expect(find.text('Orden OC-2612-001 · Polo pique'), findsNothing);
      await tester.tap(find.byTooltip('Descargar PDF'));
      await tester.pumpAndSettle();
      expect(api.recibio('GET /estado-cuenta/pdf'), isTrue);
    });

    testWidgets('reclamos: abre en «En curso», responde en la conversación', (tester) async {
      final api = await abrir(tester);
      await irAModulo(tester, 'Reclamos y devoluciones');
      expect(find.text('CS-0001 · Reclamo'), findsOneWidget);
      expect(find.text('CS-0002 · Devolución'), findsNothing);
      await tester.tap(find.text('CS-0001 · Reclamo'));
      await tester.pumpAndSettle();
      expect(find.text('Faltan 10 prendas en la talla M.'), findsOneWidget);
      expect(find.text('Revisamos el caso.'), findsOneWidget);
      await bajarHasta(tester, find.widgetWithText(FilledButton, 'Enviar'));
      await tester.enterText(find.widgetWithText(TextField, 'Escribe un mensaje'), 'Adjunto fotos mañana.');
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(FilledButton, 'Enviar'));
      await tester.pumpAndSettle();
      expect(camposDe(api.pedidos.firstWhere((p) => p.path == '/casos/1/mensajes')), {'texto': 'Adjunto fotos mañana.'});
    });

    testWidgets('fabricante: responde la cancelación que pidió el comprador', (tester) async {
      final api = await abrir(tester, fabricante: true);
      await irAModulo(tester, 'Reclamos y devoluciones');
      // La lista dice «Reclamo»; el detalle simulado del fabricante es una cancelación.
      await tester.tap(find.text('CS-0001 · Reclamo'));
      await tester.pumpAndSettle();
      expect(find.textContaining('el fabricante debe aceptar. Respuesta: pendiente'), findsOneWidget);
      await tester.tap(find.text('No aceptar'));
      await tester.pumpAndSettle();
      await tester.enterText(find.widgetWithText(TextField, 'Motivo'), 'La tela ya está cortada.');
      await tester.tap(find.widgetWithText(FilledButton, 'No aceptar'));
      await tester.pumpAndSettle();
      expect(api.pedidos.firstWhere((p) => p.path == '/casos/1/cancelacion/responder').data, {'acepta': false, 'comentario': 'La tela ya está cortada.'});
    });

    testWidgets('fabricante: mis pagos con el detalle de pagos y ajustes', (tester) async {
      final api = await abrir(tester, fabricante: true);
      await irAModulo(tester, 'Mis pagos y saldos');
      expect(find.bySemanticsLabel(RegExp(r'^Ajustes: − US\$ 50\.00')), findsOneWidget);
      await tester.tap(find.text('OC-2612-001'));
      await tester.pumpAndSettle();
      expect(find.text('Pagos de OC-2612-001'), findsOneWidget);
      expect(find.text('− US\$ 50.00 · Diferencia de calidad'), findsOneWidget);
      await tester.tap(find.text('Comprobante'));
      await tester.pumpAndSettle();
      expect(api.recibio('GET /pagos-fabricante/comprobantes/7'), isTrue);
      expect(abiertos.keys, ['pago.pdf']);
    });

    testWidgets('fabricante: planificación con capacidad y cronograma; mis clientes', (tester) async {
      await abrir(tester, fabricante: true);
      await irAModulo(tester, 'Planificación y capacidad');
      expect(find.text('30 %'), findsOneWidget);
      expect(find.text('Atrasada 5 d'), findsOneWidget);
      expect(find.bySemanticsLabel(RegExp(r'^Atrasadas: 1')), findsOneWidget);
      await tester.tap(find.byTooltip('Atrás'));
      await tester.pumpAndSettle();
      await bajarHasta(tester, find.text('Mis clientes'));
      await tester.tap(find.text('Mis clientes'));
      await tester.pumpAndSettle();
      expect(find.text('Comercial Uno C.A.'), findsOneWidget);
      expect(find.bySemanticsLabel(RegExp(r'^Valor de tu mercadería: US\$ 4,060\.00')), findsOneWidget);
    });

    testWidgets('mis proveedores: recompra con confirmación', (tester) async {
      final api = await abrir(tester);
      await irAModulo(tester, 'Mis proveedores');
      expect(find.bySemanticsLabel(RegExp(r'^Bien calificados: 1')), findsOneWidget);
      await tester.tap(find.text('Recomprar'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Cuenta en el límite mensual de tu plan.'), findsOneWidget);
      await tester.tap(find.text('Enviar cotización'));
      await tester.pumpAndSettle();
      expect(api.recibio('POST /mis-proveedores/recompra/1'), isTrue);
      expect(find.text('Mis cotizaciones'), findsWidgets);
    });
  });

  group('APP-5 Cuenta y red', () {
    Future<ApiSimulada> abrir(WidgetTester tester, {bool fabricante = false, List<Override> overrides = const []}) =>
        abrirApp(tester, apiCuenta(fabricante: fabricante), token: 't-1', overrides: overrides);

    Future<void> irAModulo(WidgetTester tester, String titulo) async {
      await tester.tap(find.text('Cuenta').last);
      await tester.pumpAndSettle();
      await bajarHasta(tester, find.text(titulo));
      await tester.tap(find.text(titulo));
      await tester.pumpAndSettle();
    }

    testWidgets('Mi cuenta: guarda los datos de la empresa y el nombre', (tester) async {
      final api = await abrir(tester);
      await irAModulo(tester, 'Mi cuenta y seguridad');
      expect(find.text('J-12345678-9'), findsOneWidget);
      await tester.enterText(find.widgetWithText(TextField, 'Persona de contacto'), 'Ana María Pérez');
      await bajarHasta(tester, find.widgetWithText(FilledButton, 'Guardar cambios').first);
      await tester.tap(find.widgetWithText(FilledButton, 'Guardar cambios').first);
      await tester.pumpAndSettle();
      expect(api.pedidos.firstWhere((p) => p.method == 'PUT' && p.path == '/mi-empresa').data,
          {'contacto': 'Ana María Pérez', 'contacto_cargo': '', 'telefono': '0212-555', 'correo': 'compras@comercial.test', 'ciudad': 'Caracas'});
      // D-54: el comprador no presenta documentos.
      expect(find.text('Documentos verificados'), findsNothing);
      await bajarHasta(tester, find.widgetWithText(TextField, 'Nombre'));
      await bajarHasta(tester, find.widgetWithText(TextField, 'Rol'));
      final guardarNombre = find.widgetWithText(FilledButton, 'Guardar cambios').last;
      expect(tester.widget<FilledButton>(guardarNombre).onPressed, isNull);
      await tester.enterText(find.widgetWithText(TextField, 'Nombre'), 'Ana P.');
      await tester.pumpAndSettle();
      await tester.tap(guardarNombre);
      await tester.pumpAndSettle();
      expect(api.pedidos.firstWhere((p) => p.path == '/cuenta/perfil').data, {'nombre': 'Ana P.'});
    });

    testWidgets('notificaciones: cada interruptor guarda la lista completa', (tester) async {
      final api = await abrir(tester);
      await irAModulo(tester, 'Mi cuenta y seguridad');
      await tester.tap(find.text('Notificaciones'));
      await tester.pumpAndSettle();
      // Tres columnas por fila (app, correo y WhatsApp): el 5.º es el correo del segundo aviso.
      await tester.ensureVisible(find.byType(Switch).at(4));
      await tester.pumpAndSettle();
      await tester.tap(find.byType(Switch).at(4));
      await tester.pumpAndSettle();
      expect(api.pedidos.firstWhere((p) => p.method == 'PUT' && p.path == '/cuenta/preferencias').data, {
        'preferencias': [
          {'evento': 'cotizacion_respondida', 'app': true, 'correo': true, 'whatsapp': false},
          {'evento': 'hito', 'app': true, 'correo': true, 'whatsapp': false},
        ],
      });
    });

    testWidgets('E93: cambiar la cuenta bancaria pide la contraseña; los demás datos, no', (tester) async {
      final api = await abrir(tester, fabricante: true);
      await irAModulo(tester, 'Mi cuenta y seguridad');
      final guardar = find.widgetWithText(FilledButton, 'Guardar cambios').first;
      Future<void> tocarGuardar() async {
        await bajarHasta(tester, guardar);
        await tester.ensureVisible(guardar);
        await tester.pumpAndSettle();
        await tester.tap(guardar);
        await tester.pumpAndSettle();
      }

      List<dynamic> enviados() => api.pedidos.where((p) => p.method == 'PUT' && p.path == '/mi-empresa').map((p) => p.data).toList();
      await tester.enterText(find.widgetWithText(TextField, 'Persona de contacto'), 'Rosa');
      await tocarGuardar();
      expect(enviados().single, isNot(contains('password_actual')));

      for (final (campo, valor) in [('Banco', 'BCP'), ('Titular de la cuenta', 'Confecciones Prueba SAC'), ('Número de cuenta', '191-000000')]) {
        await bajarHasta(tester, find.widgetWithText(TextField, campo));
        await tester.enterText(find.widgetWithText(TextField, campo), valor);
      }
      final moneda = find.widgetWithText(DropdownButtonFormField<String>, 'Moneda de la cuenta');
      await tester.ensureVisible(moneda);
      await tester.pumpAndSettle();
      await tester.tap(moneda);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Soles (S/)').last);
      await tester.pumpAndSettle();
      await tocarGuardar();
      // Si se cancela, no se envía nada.
      await tester.tap(find.text('Cancelar'));
      await tester.pumpAndSettle();
      expect(enviados(), hasLength(1));
      await tocarGuardar();
      await tester.enterText(find.widgetWithText(TextField, 'Confirma con tu contraseña'), 'Vieja#2026x');
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(FilledButton, 'Guardar'));
      await tester.pumpAndSettle();
      expect(enviados().last, containsPair('password_actual', 'Vieja#2026x'));
    });

    testWidgets('seguridad: contraseña con medidor, dos pasos y sesiones', (tester) async {
      final api = await abrir(tester);
      await irAModulo(tester, 'Mi cuenta y seguridad');
      await tester.tap(find.text('Seguridad'));
      await tester.pumpAndSettle();
      await tester.enterText(find.widgetWithText(TextField, 'Contraseña actual'), 'Vieja#2026x');
      await tester.enterText(find.widgetWithText(TextField, 'Nueva contraseña'), 'NuevaClave#2026');
      await tester.enterText(find.widgetWithText(TextField, 'Repite la nueva contraseña'), 'NuevaClave#2026');
      await tester.pumpAndSettle();
      expect(find.text('Fuerte'), findsOneWidget);
      await tester.tap(find.widgetWithText(FilledButton, 'Actualizar'));
      await tester.pumpAndSettle();
      expect(api.pedidos.firstWhere((p) => p.path == '/cuenta/password').data,
          {'password_actual': 'Vieja#2026x', 'password': 'NuevaClave#2026', 'password_confirmation': 'NuevaClave#2026'});
      expect(find.text('Contraseña actualizada. Se cerraron tus otras sesiones.'), findsOneWidget);
      // Dos pasos: muestra la clave y exige 6 dígitos.
      await bajarHasta(tester, find.text('App autenticadora'));
      await tester.tap(find.text('App autenticadora'));
      await tester.pumpAndSettle();
      // E93: antes pide la contraseña.
      expect(find.text('ABCDEF1234567890'), findsNothing);
      await tester.enterText(find.widgetWithText(TextField, 'Confirma con tu contraseña'), 'Vieja#2026x');
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(FilledButton, 'Continuar'));
      await tester.pumpAndSettle();
      expect(api.pedidos.firstWhere((p) => p.path == '/cuenta/dos-pasos').data, {'password_actual': 'Vieja#2026x'});
      expect(find.text('ABCDEF1234567890'), findsOneWidget);
      final activar = find.widgetWithText(FilledButton, 'Activar');
      await tester.enterText(find.widgetWithText(TextField, 'Código de 6 dígitos'), '12a34');
      await tester.pumpAndSettle();
      expect(tester.widget<FilledButton>(activar).onPressed, isNull);
      await tester.enterText(find.widgetWithText(TextField, 'Código de 6 dígitos'), '123456');
      await tester.pumpAndSettle();
      await tester.tap(activar);
      await tester.pumpAndSettle();
      expect(api.pedidos.firstWhere((p) => p.path == '/cuenta/dos-pasos/confirmar').data, {'codigo': '123456'});
      // Sesiones: la actual no se cierra desde aquí.
      await bajarHasta(tester, find.text('Chrome · Windows'));
      expect(find.text('Esta sesión'), findsOneWidget);
      await tester.tap(find.widgetWithText(TextButton, 'Cerrar'));
      await tester.pumpAndSettle();
      expect(api.recibio('DELETE /cuenta/sesiones/2'), isTrue);
    });

    testWidgets('direcciones de entrega y política de privacidad (comprador)', (tester) async {
      final api = await abrir(tester);
      await irAModulo(tester, 'Mi cuenta y seguridad');
      await tester.tap(find.text('Direcciones'));
      await tester.pumpAndSettle();
      expect(find.text('Principal'), findsOneWidget);
      await tester.tap(find.text('Agregar'));
      await tester.pumpAndSettle();
      await tester.enterText(find.widgetWithText(TextField, 'Nombre'), 'Tienda Valencia');
      await tester.tap(find.text('Guardar'));
      await tester.pumpAndSettle();
      expect(api.pedidos.firstWhere((p) => p.method == 'POST' && p.path == '/mi-empresa/direcciones').data, {'nombre': 'Tienda Valencia', 'direccion': null});
      await bajarHasta(tester, find.text('Aceptar la política'));
      await tester.tap(find.text('Aceptar la política'));
      await tester.pumpAndSettle();
      expect(api.recibio('POST /cuenta/privacidad'), isTrue);
    });

    testWidgets('membresía (F2-5): vencimiento, historial y pago con cupón y voucher', (tester) async {
      final api = await abrir(tester);
      await irAModulo(tester, 'Mi membresía');
      expect(find.text('Plan actual'), findsOneWidget);
      expect(find.textContaining('rige hasta el 10 ene 2027'), findsOneWidget);
      await bajarHasta(tester, find.text('CB-0007 · Business'));
      expect(find.text('1 mes · S/ 183.75 (US\$ 49.00)'), findsOneWidget);
      await bajarHasta(tester, find.text('Pagar el plan Premium'));
      await tester.tap(find.text('Pagar el plan Premium'));
      await tester.pumpAndSettle();
      expect(api.pedidos.firstWhere((p) => p.path == '/mi-membresia/calcular').data, {'plan_id': 3, 'meses': 1, 'moneda': 'USD'});
      expect(find.text('Total a transferir'), findsOneWidget);
      expect(find.textContaining('BCP US\$ 191-0000000-1-00'), findsOneWidget);

      // Un cupón no válido se quita y muestra el motivo.
      api.respuestas['POST /mi-membresia/calcular'] = (422, {'message': 'Ya usaste este cupón.', 'errors': {'cupon': ['Ya usaste este cupón.']}});
      await tester.enterText(find.widgetWithText(TextField, 'Cupón (opcional)'), 'gamarra10');
      await tester.tap(find.text('Aplicar'));
      await tester.pumpAndSettle();
      expect(api.pedidos.where((p) => p.path == '/mi-membresia/calcular').last.data, {'plan_id': 3, 'meses': 1, 'moneda': 'USD'});
      expect(api.pedidos.where((p) => p.path == '/mi-membresia/calcular').any((p) => (p.data as Map)['cupon'] == 'GAMARRA10'), isTrue);
      expect(find.text('Ya usaste este cupón.'), findsWidgets);
      // E38: al corregir el código, el error se borra.
      await tester.enterText(find.widgetWithText(TextField, 'Cupón (opcional)'), 'otro');
      await tester.pump();
      expect(find.text('Ya usaste este cupón.'), findsNothing);
      await tester.enterText(find.widgetWithText(TextField, 'Cupón (opcional)'), '');
      FocusManager.instance.primaryFocus?.unfocus();
      await tester.pumpAndSettle();

      // Sin voucher no se envía.
      api.respuestas['POST /mi-membresia/calcular'] = (200, {'precio': 99, 'descuento': 0, 'monto': 99, 'moneda': 'USD', 'monto_moneda': 99});
      await tester.tap(find.byType(DropdownButtonFormField<int>));
      await tester.pumpAndSettle();
      await tester.tap(find.text('3 meses').last);
      await tester.pumpAndSettle();
      expect(api.pedidos.where((p) => p.path == '/mi-membresia/calcular').last.data, {'plan_id': 3, 'meses': 3, 'moneda': 'USD'});
      // El botón está habilitado (ya hay montos): se pulsa con su acción, sin depender de dónde quedó en la lista.
      await tester.dragUntilVisible(find.text('Registrar pago', skipOffstage: false), find.byType(ListView).last, const Offset(0, -300));
      final boton = tester.widget<FilledButton>(find.ancestor(of: find.text('Registrar pago', skipOffstage: false), matching: find.byType(FilledButton, skipOffstage: false)));
      expect(boton.onPressed, isNotNull);
      boton.onPressed!();
      await tester.pumpAndSettle();
      expect(find.text('Sube el voucher de la transferencia.'), findsOneWidget);
      expect(api.recibio('POST /mi-membresia/pagos'), isFalse);
    });

    testWidgets('Mi publicidad (F2-5): contrataciones, formulario y cancelar una solicitud', (tester) async {
      final api = await abrir(tester, fabricante: true);
      await irAModulo(tester, 'Mi publicidad');
      expect(find.text('Banner del catálogo'), findsWidgets);
      expect(find.textContaining('US\$ 10.00', findRichText: true), findsOneWidget);
      expect(find.bySemanticsLabel(RegExp(r'^Activas: 1')), findsOneWidget);

      // Contratar el destacado por categoría: pide los montos y exige el voucher.
      await tester.drag(find.text('Banner del catálogo').first, const Offset(-300, 0));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Contratar').last);
      await tester.pumpAndSettle();
      expect(api.pedidos.firstWhere((p) => p.path == '/mi-publicidad/calcular').data, {'espacio_id': 2, 'dias': 7, 'moneda': 'USD'});
      expect(find.text('Polos'), findsOneWidget);
      expect(find.text('US\$ 56.00'), findsWidgets);
      // El botón queda en la zona de precarga de la lista: se baja hasta construirlo y luego se trae a la vista.
      await tester.dragUntilVisible(find.text('Enviar solicitud', skipOffstage: false), find.byType(ListView).last, const Offset(0, -300));
      await tester.ensureVisible(find.text('Enviar solicitud', skipOffstage: false));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Enviar solicitud'));
      await tester.pumpAndSettle();
      expect(find.text('Sube el voucher de la transferencia.'), findsOneWidget);
      await tester.tap(find.byTooltip('Atrás'));
      await tester.pumpAndSettle();

      await bajarHasta(tester, find.text('Cancelar'));
      await tester.tap(find.text('Cancelar'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Cancelar solicitud'));
      await tester.pumpAndSettle();
      expect(api.recibio('POST /mi-publicidad/2/cancelar'), isTrue);
      expect(find.text('Publicidad PB-0002 cancelada.'), findsOneWidget);
    });

    testWidgets('Recomienda y gana: recomienda una empresa y canjea un premio', (tester) async {
      final api = await abrir(tester);
      await irAModulo(tester, 'Recomienda y gana');
      expect(find.text('JCB7K2'), findsOneWidget);
      expect(find.text('Textiles Andes'), findsOneWidget);
      await tester.tap(find.text('Recomendar empresa'));
      await tester.pumpAndSettle();
      await tester.enterText(find.widgetWithText(TextField, 'Nombre de la empresa'), 'Confecciones Lima');
      await tester.tap(find.text('Comprador').last);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Fabricante').last);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Enviar recomendación'));
      await tester.pumpAndSettle();
      expect(api.pedidos.firstWhere((p) => p.method == 'POST' && p.path == '/recomienda').data, {'nombre': 'Confecciones Lima', 'tipo': 'Fabricante', 'contacto': null});
      await tester.tap(find.text('Premios'));
      await tester.pumpAndSettle();
      expect(find.text('Te faltan 450 pts'), findsOneWidget);
      await tester.tap(find.text('Canjear premio'));
      await tester.pumpAndSettle();
      expect(find.text('Se descontarán 300 puntos por «1 mes del plan superior».'), findsOneWidget);
      await tester.tap(find.widgetWithText(FilledButton, 'Canjear'));
      await tester.pumpAndSettle();
      expect(api.pedidos.firstWhere((p) => p.path == '/recomienda/canje').data, {'premio_id': 1});
    });

    testWidgets('Mi verificación (fabricante): tarjetas, evaluación y documento por adjuntar', (tester) async {
      await abrir(tester, fabricante: true);
      await irAModulo(tester, 'Mi verificación');
      expect(find.bySemanticsLabel(RegExp(r'^Sin adjuntar: 1\. Te falta subirlos')), findsOneWidget);
      expect(find.bySemanticsLabel(RegExp(r'^Verificados: 1\. De 2 documentos')), findsOneWidget);
      expect(find.text('Adjuntar'), findsOneWidget);
      expect(find.text('Reemplazar'), findsOneWidget);
      // Solo la licencia trae indicaciones y formato (D-30).
      expect(find.text('Descargar formato: Formato de licencia'), findsOneWidget);
      expect(find.text('Vigente y a nombre de la empresa.'), findsNothing);
      await bajarHasta(tester, find.text('Qué debe tener'));
      await tester.tap(find.text('Qué debe tener'));
      await tester.pumpAndSettle();
      expect(find.text('Vigente y a nombre de la empresa.'), findsOneWidget);
      await bajarHasta(tester, find.text('Sin evaluar'));
      expect(find.text('Calidad de confección'), findsOneWidget);
    });

    testWidgets('Ayuda y soporte: preguntas, primeros pasos y respuesta a un ticket', (tester) async {
      final api = await abrir(tester);
      await irAModulo(tester, 'Ayuda y soporte');
      await tester.tap(find.text('Preguntas frecuentes'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField).first, 'plan');
      await tester.pumpAndSettle();
      expect(find.text('¿Cómo cambio mi plan?'), findsOneWidget);
      expect(find.text('¿Qué es TRADE PROTECT?'), findsNothing);
      await tester.tap(find.text('Primeros pasos').last);
      await tester.pumpAndSettle();
      expect(find.text('1/2'), findsOneWidget);
      await tester.tap(find.text('Explora el catálogo y guarda favoritos'));
      await tester.pumpAndSettle();
      expect(api.recibio('POST /ayuda/pasos/2'), isTrue);
      await tester.tap(find.text('Mis tickets'));
      await tester.pumpAndSettle();
      expect(find.text('Ya está visible.'), findsOneWidget);
      await tester.enterText(find.widgetWithText(TextField, 'Escribe una respuesta…'), 'Gracias, ya la veo.');
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip('Enviar'));
      await tester.pumpAndSettle();
      expect(api.pedidos.firstWhere((p) => p.path == '/ayuda/tickets/3/mensajes').data, {'mensaje': 'Gracias, ya la veo.'});
    });

    testWidgets('asistente (F2-6): temas, pregunta sin respuesta y «Hablar con un asesor»', (tester) async {
      final api = await abrir(tester);
      await irAModulo(tester, 'Ayuda y soporte');
      expect(find.text('¿Cómo funciona el anticipo?'), findsOneWidget);
      expect(find.byType(FloatingActionButton), findsNothing, reason: 'En el asistente no se muestra «Nuevo ticket».');
      await tester.enterText(find.widgetWithText(TextField, 'Escribe tu pregunta'), 'factura con dos razones sociales');
      await tester.tap(find.byTooltip('Preguntar'));
      await tester.pumpAndSettle();
      expect(api.pedidos.firstWhere((p) => p.path == '/asistente/preguntar').data, {'pregunta': 'factura con dos razones sociales'});
      expect(find.textContaining('No encontré una respuesta'), findsOneWidget);
      await tester.tap(find.text('Hablar con un asesor'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Abrir ticket'));
      await tester.pumpAndSettle();
      expect(api.recibio('POST /asistente/consultas/40/derivar'), isTrue);
      expect(find.textContaining('Abrimos un ticket'), findsOneWidget);
    });

    testWidgets('WhatsApp (F2-6): la columna se activa al registrar el número', (tester) async {
      final api = await abrir(tester);
      await irAModulo(tester, 'Mi cuenta y seguridad');
      await tester.tap(find.text('Notificaciones'));
      await tester.pumpAndSettle();
      expect(find.text('WhatsApp'), findsOneWidget);
      expect(find.text('La columna WhatsApp se activa cuando registras tu número.'), findsOneWidget);
      // Sin aceptar, el botón no se habilita.
      await tester.enterText(find.widgetWithText(TextField, 'Número de WhatsApp'), '+58 412 1234567');
      await tester.pumpAndSettle();
      expect(tester.widget<FilledButton>(find.widgetWithText(FilledButton, 'Guardar')).onPressed, isNull);
      await tester.tap(find.byType(CheckboxListTile));
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(FilledButton, 'Guardar'));
      await tester.pumpAndSettle();
      expect(api.pedidos.firstWhere((p) => p.method == 'PUT' && p.path == '/cuenta/whatsapp').data, {'numero': '+58 412 1234567', 'acepto': true});
    });

    testWidgets('crear cuenta: datos personales, empresa y tres aceptaciones, sin documentos', (tester) async {
      final descargas = <String>[];
      final api = await abrirApp(tester, apiRegistro(), overrides: [
        compartirArchivoProvider.overrideWithValue((bytes, nombre) async => descargas.add(nombre)),
      ]);
      Future<void> pulsar(String texto) async {
        await bajarHasta(tester, find.text(texto));
        await tester.tap(find.text(texto));
        await tester.pumpAndSettle();
      }

      Future<void> llenar(Map<String, String> campos) async {
        // El formulario es más largo que la pantalla: se vuelve arriba antes de llenarlo.
        await tester.drag(find.byType(ListView).first, const Offset(0, 2000));
        await tester.pumpAndSettle();
        for (final e in campos.entries) {
          await bajarHasta(tester, find.widgetWithText(TextField, e.key));
          await tester.enterText(find.widgetWithText(TextField, e.key), e.value);
        }
      }

      await tester.ensureVisible(find.text('Crear cuenta'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Crear cuenta'));
      await tester.pumpAndSettle();
      expect(find.text('Tu solicitud será evaluada por JCB antes de activarse.'), findsOneWidget);
      await pulsar('Continuar');
      expect(find.text('Datos personales'), findsOneWidget);
      expect(find.text('Cédula'), findsOneWidget);
      await pulsar('Continuar');
      expect(find.text('Revisa los datos marcados.'), findsOneWidget);
      await llenar({
        'Número de documento': 'V-12345678',
        'Nombres': 'Luis',
        'Apellidos': 'Rojas',
        'Cargo': 'Gerente',
        'Teléfono': '+58 412 1234567',
        'Correo electrónico': 'luis@modacaribe',
      });
      await pulsar('Continuar');
      expect(find.text('Escribe un correo válido.'), findsOneWidget);
      await llenar({'Correo electrónico': 'luis@modacaribe.test'});
      await pulsar('Continuar');

      expect(find.text('Datos de la empresa'), findsOneWidget);
      // El rubro es opcional.
      await llenar({'RIF': 'J-98765432-1', 'Razón social': 'Moda Caribe C.A.', 'Dirección': 'Av. Bolívar 20', 'Ciudad': 'Maracaibo'});
      await pulsar('Continuar');

      expect(find.text('Términos y responsabilidades'), findsOneWidget);
      // D-54: el comprador no adjunta documentos.
      expect(find.text('Adjuntar'), findsNothing);
      // Los términos se aceptan después de abrirlos.
      await bajarHasta(tester, find.text('Leí y acepto los términos y condiciones.'));
      expect(tester.widget<CheckboxListTile>(find.byType(CheckboxListTile).first).onChanged, isNull);
      await tester.dragUntilVisible(find.text('Abrir los términos y condiciones'), find.byType(ListView).first, const Offset(0, 100));
      await tester.tap(find.text('Abrir los términos y condiciones'));
      await tester.pumpAndSettle();
      expect(descargas, ['Términos y condiciones.pdf']);
      await pulsar('Leí y acepto los términos y condiciones.');
      await pulsar('Autorizo el uso de mis datos personales según la política de privacidad.');
      await pulsar('Enviar solicitud');
      expect(find.text('Marca las tres aceptaciones para enviar tu solicitud.'), findsOneWidget);
      await tester.dragUntilVisible(find.textContaining('Declaro que represento a Moda Caribe C.A.'), find.byType(ListView).first, const Offset(0, 100));
      await tester.tap(find.textContaining('Declaro que represento a Moda Caribe C.A.'));
      await tester.pumpAndSettle();
      await bajarHasta(tester, find.text('Enviar solicitud'));
      await tester.runAsync(() async {
        await tester.tap(find.text('Enviar solicitud'));
        await Future<void>.delayed(const Duration(milliseconds: 300));
      });
      await tester.pumpAndSettle();
      expect(camposDe(api.pedidos.firstWhere((p) => p.path == '/registro')), {
        'tipo': 'comprador',
        'contacto_pais': 'Venezuela',
        'contacto_tipo_documento': 'Cédula',
        'contacto_documento': 'V-12345678',
        'contacto_nombres': 'Luis',
        'contacto_apellidos': 'Rojas',
        'contacto_cargo': 'Gerente',
        'telefono': '+58 412 1234567',
        'correo': 'luis@modacaribe.test',
        'identificador': 'J-98765432-1',
        'razon_social': 'Moda Caribe C.A.',
        'direccion': 'Av. Bolívar 20',
        'ciudad': 'Maracaibo',
        'acepta_terminos': '1',
        'acepta_datos': '1',
        'acepta_veracidad': '1',
      });
      expect(find.text('Solicitud enviada'), findsOneWidget);
      expect(find.textContaining('Te avisaremos por correo'), findsOneWidget);
    });

    testWidgets('crear cuenta de fabricante: sin invitación, con cuenta bancaria y sus documentos (D-55)', (tester) async {
      final archivo = File('${Directory.systemTemp.path}/ficha_prueba.pdf')..writeAsStringSync('pdf');
      final api = await abrirApp(tester, apiRegistro(), overrides: [
        selectorDocumentoProvider.overrideWithValue(() async => ArchivoElegido(ruta: archivo.path, nombre: 'ficha.pdf')),
        compartirArchivoProvider.overrideWithValue((bytes, nombre) async {}),
      ]);
      Future<void> pulsar(Finder f) async {
        await bajarHasta(tester, f);
        await tester.tap(f);
        await tester.pumpAndSettle();
      }

      Future<void> llenar(Map<String, String> campos) async {
        await tester.drag(find.byType(ListView).first, const Offset(0, 2000));
        await tester.pumpAndSettle();
        for (final e in campos.entries) {
          await bajarHasta(tester, find.widgetWithText(TextField, e.key));
          await tester.enterText(find.widgetWithText(TextField, e.key), e.value);
        }
      }

      await tester.ensureVisible(find.text('Crear cuenta'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Crear cuenta'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Fabricante'));
      await tester.pumpAndSettle();
      expect(find.textContaining('• Ficha RUC'), findsOneWidget);
      await pulsar(find.text('Continuar'));
      expect(find.text('DNI'), findsOneWidget);
      await llenar({'Número de documento': '45678912', 'Nombres': 'Rosa', 'Apellidos': 'Pérez', 'Cargo': 'Gerente', 'Teléfono': '+51 987 654 321', 'Correo electrónico': 'rosa@textiles.test'});
      await pulsar(find.text('Continuar'));
      await llenar({'RUC': '123', 'Razón social': 'Textiles SAC', 'Dirección del local o fábrica': 'Jr. Gamarra 1', 'Ciudad': 'Lima'});
      await pulsar(find.text('Continuar'));
      expect(find.text('Revisa los datos marcados.'), findsOneWidget);
      await llenar({'RUC': '20999999991', 'Banco': 'BCP', 'Número de cuenta': '191-0000000'});
      await tester.drag(find.byType(ListView).first, const Offset(0, 300));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.text('Moneda de la cuenta'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Moneda de la cuenta'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Soles (S/)').last);
      await tester.pumpAndSettle();
      await pulsar(find.text('Mi empresa no tiene cuenta de detracciones'));
      await pulsar(find.text('Continuar'));

      expect(find.text('Documentos y responsabilidades'), findsOneWidget);
      await pulsar(find.text('Enviar solicitud'));
      expect(find.text('Falta adjuntar: Ficha RUC, Carta de responsabilidad de servicios.'), findsOneWidget);
      await tester.drag(find.byType(ListView).first, const Offset(0, 2000));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Descargar con mis datos'));
      await tester.pumpAndSettle();
      expect((api.pedidos.firstWhere((p) => p.path == '/registro/carta').data as Map)['tipo'], 'fabricante');
      for (var i = 0; i < 2; i++) {
        await tester.tap(find.text('Adjuntar').first);
        await tester.pumpAndSettle();
      }
      expect(find.text('ficha.pdf'), findsNWidgets(2));
      await pulsar(find.text('Abrir los términos y condiciones'));
      for (final t in ['Leí y acepto', 'Autorizo el uso', 'Declaro que represento a Textiles SAC y que los datos y documentos']) {
        await pulsar(find.textContaining(t));
      }
      await bajarHasta(tester, find.text('Enviar solicitud'));
      await tester.runAsync(() async {
        await tester.tap(find.text('Enviar solicitud'));
        await Future<void>.delayed(const Duration(milliseconds: 300));
      });
      await tester.pumpAndSettle();
      final envio = api.pedidos.firstWhere((p) => p.path == '/registro');
      final campos = camposDe(envio);
      expect([campos['tipo'], campos['contacto_pais'], campos['identificador'], campos['cuenta_moneda'], campos['sin_detracciones']], ['fabricante', 'Perú', '20999999991', 'PEN', '1']);
      expect((envio.data as FormData).files.map((f) => f.key), ['documentos[ficha_ruc]', 'documentos[carta_responsabilidad]']);
      expect(find.text('Solicitud enviada'), findsOneWidget);
    });
  });

  group('APP-6 Requisitos de tiendas', () {
    Future<void> irASeguridad(WidgetTester tester) async {
      await tester.tap(find.text('Cuenta').last);
      await tester.pumpAndSettle();
      await bajarHasta(tester, find.text('Mi cuenta y seguridad'));
      await tester.tap(find.text('Mi cuenta y seguridad'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Seguridad'));
      await tester.pumpAndSettle();
      await bajarHasta(tester, find.widgetWithText(FilledButton, 'Eliminar mi cuenta'));
    }

    testWidgets('eliminar cuenta: con pendientes dice qué falta cerrar y no deja eliminar', (tester) async {
      await abrirApp(tester, {
        ...apiCuenta(),
        'GET /cuenta/eliminar': (200, {
          'puede': false,
          'pendientes': [
            {'clave': 'ordenes', 'cantidad': 2, 'texto': 'órdenes en curso'},
            {'clave': 'anticipos', 'cantidad': 1, 'texto': 'anticipos sin aplicar ni devolver'},
          ],
        }),
      }, token: 't-1');
      await irASeguridad(tester);
      expect(find.text('Antes de eliminarla debes cerrar:'), findsOneWidget);
      expect(find.text('• 2 órdenes en curso'), findsOneWidget);
      expect(find.text('• 1 anticipos sin aplicar ni devolver'), findsOneWidget);
      expect(tester.widget<FilledButton>(find.widgetWithText(FilledButton, 'Eliminar mi cuenta')).onPressed, isNull);
    });

    testWidgets('eliminar cuenta: pide contraseña y ELIMINAR, y vuelve al ingreso', (tester) async {
      final api = await abrirApp(tester, apiCuenta(), token: 't-1');
      await irASeguridad(tester);
      await tester.tap(find.widgetWithText(FilledButton, 'Eliminar mi cuenta'));
      await tester.pumpAndSettle();
      final eliminar = find.widgetWithText(FilledButton, 'Eliminar definitivamente');
      await tester.enterText(find.widgetWithText(TextField, 'Confirma con tu contraseña'), 'Clave#2026x');
      await tester.enterText(find.widgetWithText(TextField, 'Escribe ELIMINAR'), 'ELIMINA');
      await tester.pumpAndSettle();
      expect(tester.widget<FilledButton>(eliminar).onPressed, isNull);
      await tester.enterText(find.widgetWithText(TextField, 'Escribe ELIMINAR'), 'ELIMINAR');
      await tester.pumpAndSettle();
      await tester.tap(eliminar);
      await tester.pumpAndSettle();
      expect(api.pedidos.firstWhere((p) => p.method == 'DELETE' && p.path == '/cuenta').data, {'password': 'Clave#2026x', 'confirmacion': 'ELIMINAR'});
      expect(api.recibio('POST /auth/logout'), isFalse);
      expect(find.text('Tu cuenta fue eliminada. Se cerraron todas tus sesiones.'), findsOneWidget);
      expect(find.widgetWithText(FilledButton, 'Ingresar'), findsOneWidget);
    });

    testWidgets('política de privacidad pública: se abre desde el ingreso sin sesión', (tester) async {
      await abrirApp(tester, apiRegistro());
      await tester.ensureVisible(find.text('Política de privacidad'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Política de privacidad'));
      await tester.pumpAndSettle();
      expect(find.text('Política de privacidad de JCB CONECTA'), findsOneWidget);
      expect(find.text('Borrador en revisión por JCB.'), findsOneWidget);
      expect(find.text('8. Cómo eliminar tu cuenta'), findsOneWidget);
      await tester.binding.handlePopRoute(); // botón atrás de Android
      await tester.pumpAndSettle();
      expect(find.widgetWithText(FilledButton, 'Ingresar'), findsOneWidget);
    });
  });

  group('APP-7 Notificaciones push', () {
    Map<String, (int, Object?)> api() => {
          ...apiCuenta(),
          'POST /notificaciones/dispositivo': (200, {'message': 'Notificaciones activadas en este teléfono.'}),
        };

    testWidgets('al ingresar registra el teléfono con su token', (tester) async {
      final r = await abrirApp(tester, api(), token: 't-1', push: PushSimulado());
      expect(r.pedidos.firstWhere((p) => p.path == '/notificaciones/dispositivo').data, {'token_push': 'fcm-telefono-1', 'plataforma': 'android'});
    });

    testWidgets('sin permiso del usuario no registra nada', (tester) async {
      final r = await abrirApp(tester, api(), token: 't-1', push: PushSimulado(permiso: false));
      expect(r.recibio('POST /notificaciones/dispositivo'), isFalse);
      expect(find.text('Inicio').first, findsOneWidget);
    });

    testWidgets('tocar la notificación abre el módulo del aviso', (tester) async {
      final push = PushSimulado();
      await abrirApp(tester, api(), token: 't-1', push: push);
      push.tocadasCtrl.add({'enlace': '/muestras', 'notificacion_id': '3'});
      await tester.pumpAndSettle();
      expect(find.text('Muestras'), findsWidgets);
    });

    testWidgets('abrir la app desde una notificación lleva al módulo después de recuperar la sesión', (tester) async {
      final push = PushSimulado(datosIniciales: {'enlace': '/muestras'});
      await abrirApp(tester, api(), token: 't-1', push: push);
      await tester.pumpAndSettle();
      expect(find.text('Muestras'), findsWidgets);
    });

    testWidgets('con la app abierta muestra el aviso y actualiza la campana', (tester) async {
      final push = PushSimulado();
      final r = await abrirApp(tester, api(), token: 't-1', push: push);
      final antes = r.pedidos.where((p) => p.path == '/notificaciones').length;
      push.primerPlanoCtrl.add('Tu cotización fue respondida.');
      await tester.pumpAndSettle();
      expect(find.text('Tu cotización fue respondida.'), findsOneWidget);
      expect(r.pedidos.where((p) => p.path == '/notificaciones').length, greaterThan(antes));
    });
  });

  group('F2-4 Seguimiento de exportación', () {
    Map<String, (int, Object?)> api() => {
          ...apiCuenta(),
          'GET /menu': (200, {
            ...menuComprador,
            'secciones': [
              ...(menuComprador['secciones'] as List),
              {
                'seccion': 'Exportación',
                'items': [
                  {'clave': 'seguimiento', 'titulo': 'Seguimiento de exportación', 'ruta': '/seguimiento-exportacion', 'icono': 'MapPinned'},
                ],
              },
            ],
          }),
          'GET /seguimiento-exportacion': (200, {
            'ordenes': [
              {
                'id': 1, 'codigo': 'OC-2612-001', 'producto': 'Polo piqué', 'cantidad': 600, 'etapa': 'Recibido en JCB', 'bultos': 10, 'estado': 'En tránsito',
                'consolidado': {
                  'codigo': 'C-0001', 'via': 'Aérea', 'destino': 'Caracas', 'estado': 'En tránsito', 'tramo_actual': 1,
                  'tramos': [
                    {'nombre': 'Preparación en Lima', 'fecha': '2026-12-10', 'nota': 'Consolidado creado'},
                    {'nombre': 'Salida del aeropuerto de Lima', 'fecha': '2026-12-11', 'nota': 'Vuelo CM-201'},
                    {'nombre': 'Tránsito por tercer país (Panamá)', 'fecha': null, 'nota': null},
                    {'nombre': 'Llegada a Venezuela', 'fecha': null, 'nota': null},
                    {'nombre': 'Entregado al comprador', 'fecha': null, 'nota': null},
                  ],
                },
              },
              {'id': 2, 'codigo': 'OC-2612-002', 'producto': 'Camisa', 'cantidad': 300, 'etapa': 'Despachado desde Gamarra', 'bultos': null, 'estado': 'Por consolidar', 'consolidado': null},
              {'id': 4, 'codigo': 'OC-2612-003', 'producto': 'Polera', 'cantidad': 150, 'etapa': 'Recibido en JCB', 'bultos': 3, 'estado': 'Por consolidar', 'consolidado': null},
              {
                'id': 3, 'codigo': 'OC-2611-009', 'producto': 'Jean', 'cantidad': 200, 'etapa': 'Entregado al comprador', 'bultos': 4, 'estado': 'Entregado', 'consolidado': null,
                'envio_propio': {'via': 'Terrestre', 'transportista': 'Transportes Andes', 'guia': 'T-1', 'salida': '2026-11-20', 'entrega': '2026-11-28'},
              },
            ],
          }),
        };

    testWidgets('muestra el tramo de cada orden y filtra con las tarjetas', (tester) async {
      await abrirApp(tester, api(), token: 't-1');
      await tester.tap(find.text('Cuenta').last);
      await tester.pumpAndSettle();
      await bajarHasta(tester, find.text('Seguimiento de exportación'));
      await tester.tap(find.text('Seguimiento de exportación'));
      await tester.pumpAndSettle();
      expect(find.text('Consolidado C-0001 · Aérea a Caracas · 10 bultos'), findsOneWidget);
      // El tramo actual va resaltado; los siguientes, atenuados.
      expect(tester.widget<Text>(find.text('Salida del aeropuerto de Lima')).style?.fontWeight, FontWeight.w700);
      expect(tester.widget<Text>(find.text('Llegada a Venezuela')).style?.fontWeight, FontWeight.w400);
      expect(find.textContaining('Vuelo CM-201'), findsOneWidget);
      expect(find.text('Despachado desde Gamarra. Se consolidará cuando llegue a JCB.'), findsOneWidget);
      await bajarHasta(tester, find.text('Recibido en JCB. JCB está preparando su envío.'));
      expect(find.textContaining('Recibido en JCB. Se consolidará'), findsNothing);
      await bajarHasta(tester, find.textContaining('Envío directo'));
      expect(find.textContaining('Envío directo · Terrestre · Transportes Andes'), findsOneWidget);
      await tester.tap(find.text('En tránsito').first);
      await tester.pumpAndSettle();
      expect(find.text('OC-2612-002'), findsNothing);
    });
  });
}
