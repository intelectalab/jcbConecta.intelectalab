import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:jcb_conecta/core/api.dart';
import 'package:jcb_conecta/core/formato.dart';
import 'package:jcb_conecta/core/sesion.dart';
import 'package:jcb_conecta/datos/modelos.dart';
import 'package:jcb_conecta/estado/datos.dart';
import 'package:jcb_conecta/main.dart';

import 'api_simulada.dart';

/// Abre la app con la API simulada y un almacén de sesión en memoria.
Future<ApiSimulada> abrirApp(WidgetTester tester, Map<String, (int, Object?)> respuestas, {String? token}) async {
  final api = ApiSimulada(respuestas);
  await tester.pumpWidget(ProviderScope(
    overrides: [
      adaptadorHttpProvider.overrideWithValue(api),
      almacenProvider.overrideWithValue(AlmacenMemoria(token)),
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
              e.widget is Scrollable && (e.widget as Scrollable).axisDirection == AxisDirection.down && e.findAncestorWidgetOfExactType<EditableText>() == null)
          .last);
  await tester.pumpAndSettle();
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
      await tester.scrollUntilVisible(find.text('Cerrar sesión'), 200);
      await tester.tap(find.text('Cerrar sesión'));
      await tester.pumpAndSettle();
      expect(api.recibio('POST /auth/logout'), isTrue);
      expect(find.text('Ingresa a JCB CONECTA'), findsOneWidget);
    });

    testWidgets('un módulo que aún no está en la app lo dice y ofrece la web', (tester) async {
      await abrirApp(tester, apiComprador(), token: 't-1');
      await tester.tap(find.text('Cuenta').last);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Mis órdenes'));
      await tester.pumpAndSettle();
      expect(find.textContaining('llega a la app en la entrega APP-4'), findsOneWidget);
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
      await tester.tap(find.bySemanticsLabel(RegExp(r'^Pedido mínimo bajo: 1')));
      await tester.pumpAndSettle();
      expect(find.text('Polo pique'), findsNothing);
      expect(find.text('Casaca denim'), findsOneWidget);
      await tester.tap(find.text('Limpiar filtros'));
      await tester.pumpAndSettle();
      await tester.enterText(find.widgetWithText(TextField, 'Buscar producto o fabricante'), 'zzz');
      await tester.pumpAndSettle();
      expect(find.text('Ningún producto coincide con los filtros.'), findsOneWidget);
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
      await bajarHasta(tester, find.text('Enviar solicitud'));
      await tester.tap(find.text('Enviar solicitud'));
      await tester.pumpAndSettle();
      expect(find.text('El pedido mínimo es 120 unidades (tienes 100).'), findsOneWidget);
      expect(api.recibio('POST /cotizaciones'), isFalse);
      await tester.drag(find.byType(ListView).last, const Offset(0, 600));
      await tester.pumpAndSettle();
      await tester.enterText(celdas.at(1), '20');
      await bajarHasta(tester, find.text('Enviar solicitud'));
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
}
