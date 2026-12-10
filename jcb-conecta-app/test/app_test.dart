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
      await tester.tap(find.text('Muestras'));
      await tester.pumpAndSettle();
      expect(find.textContaining('llega a la app en la entrega APP-2'), findsOneWidget);
      expect(find.text('Abrir en la web'), findsOneWidget);
    });
  });
}
