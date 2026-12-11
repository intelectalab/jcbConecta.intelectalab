import 'dart:io' show Platform;

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'config.dart';
import 'sesion.dart';

final almacenProvider = Provider<AlmacenSesion>((ref) => AlmacenSeguro());
final avisosSesionProvider = Provider<AvisosSesion>((ref) => AvisosSesion());

/// Solo para las pruebas: reemplaza la red por una API simulada.
final adaptadorHttpProvider = Provider<HttpClientAdapter?>((ref) => null);

/// Cliente único de la API (equivale a api/axios.js de la web): agrega el token y avisa los 401.
final dioProvider = Provider<Dio>((ref) {
  final almacen = ref.watch(almacenProvider);
  final avisos = ref.watch(avisosSesionProvider);
  final dio = Dio(BaseOptions(
    baseUrl: Config.apiUrl,
    // El backend reconoce la app por «JCBConectaApp» y muestra «App JCB CONECTA · Android» en Sesiones activas.
    headers: {'Accept': 'application/json', 'User-Agent': 'JCBConectaApp/1.0 (${Platform.isIOS ? 'iPhone' : (Platform.isAndroid ? 'Android' : Platform.operatingSystem)})'},
    connectTimeout: const Duration(seconds: 15),
    receiveTimeout: const Duration(seconds: 30),
  ));
  final adaptador = ref.watch(adaptadorHttpProvider);
  if (adaptador != null) dio.httpClientAdapter = adaptador;
  dio.interceptors.add(InterceptorsWrapper(
    onRequest: (opciones, siguiente) {
      final token = opciones.extra['tokenTemporal'] as String? ?? almacen.actual;
      if (token != null) opciones.headers['Authorization'] = 'Bearer $token';
      siguiente.next(opciones);
    },
    onError: (error, siguiente) {
      final opciones = error.requestOptions;
      final esIngreso = opciones.path.startsWith('/auth/login');
      if (error.response?.statusCode == 401 && opciones.extra['tokenTemporal'] == null && !esIngreso) {
        final datos = error.response?.data;
        avisos.avisar(datos is Map && datos['message'] is String ? datos['message'] as String : 'Tu sesión terminó. Ingresa de nuevo.');
      }
      siguiente.next(error);
    },
  ));
  return dio;
});
