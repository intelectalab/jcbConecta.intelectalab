# JCB CONECTA · App móvil (Flutter)

App de Google Play y App Store para **compradores y fabricantes**. Usa la misma API de Laravel que la web (`jcb-conecta-backend`): las reglas de negocio, permisos y cálculos están en un solo lugar.

Análisis y plan de entregas: `docs/analisis/ANALISIS_APP_MOVIL.md`. Cambios de cada entrega: `docs/cambios/CAMBIOS_APP_*.md`.

## Requisitos

- Flutter 3.41 (Dart 3.11) o superior.
- Android Studio con el SDK de Android 36 y un emulador o un teléfono con depuración USB.
- Para iPhone: una Mac con Xcode (APP-8).

## Estructura

| Carpeta | Contenido |
|---|---|
| `lib/core` | Configuración, cliente de la API (dio), sesión segura, errores, formatos y tema JCB. |
| `lib/datos` | Modelos de la API: base (`modelos.dart`), parte comercial (`comercial.dart`), del fabricante (`fabricante.dart`) la operación: órdenes, anticipos, pagos, casos y planificación (`operacion.dart`), y cuenta y red: seguridad, membresía, referidos, verificación, ayuda y registro (`cuenta.dart`). |
| `lib/estado` | Proveedores de Riverpod. Las pantallas leen estos proveedores, nunca la API directo (regla E35 de la web). `fabricante.dart` incluye el selector de fotos y videos y `operacion.dart` el selector de documentos y la apertura de archivos con el menú del teléfono; las pruebas los reemplazan por simulados. |
| `lib/pantallas` | Pantallas por módulo. |
| `lib/widgets` | Componentes comunes: marco de pantalla, ayuda, campana, tarjetas, filtros con tarjetas dinámicas (`filtros.dart`) y piezas comerciales (`comercial.dart`). |
| `lib/rutas.dart` | Rutas (go_router): cinco pestañas y los demás módulos encima. |
| `assets/ayuda/empresas.json` | Autoayuda de las pantallas, exportada de la web. |
| `test` | Pruebas con una API simulada. |

## Comandos

```powershell
flutter pub get
flutter analyze
flutter test
```

Ayuda de las pantallas, cada vez que cambie `jcb-conecta-frontend/src/ayuda/contenido/empresas.js`:

```powershell
node tool/exportar_ayuda.mjs
```

Icono y pantalla de inicio, si cambia el logo (`assets/marca`):

```powershell
dart run flutter_launcher_icons
```

```powershell
dart run flutter_native_splash:create
```

## Probar contra el backend local en el emulador

1. Levanta el backend local en el puerto 8000.
2. Conecta el puerto del emulador con el del equipo: `adb reverse tcp:8000 tcp:8000`.
3. Compila apuntando al backend local (solo las compilaciones de depuración permiten HTTP sin cifrar hacia `localhost`):

```powershell
flutter build apk --debug --split-per-abi --dart-define=API_URL=http://localhost:8000/api
```

4. Instala `build/app/outputs/flutter-apk/app-x86_64-debug.apk` en el emulador.

Si la instalación falla por falta de espacio (`INSUFFICIENT_STORAGE`), desinstala la versión anterior (`adb uninstall pe.jcbconecta.app`) o limpia las cachés del emulador (`adb shell pm trim-caches 999G`) y vuelve a instalar.

Sin `--dart-define`, la app usa el servidor de desarrollo (`https://conecta-peru.intelectalab.com`), hasta que exista el de producción (P-66).

## APK de prueba para teléfonos Android

```powershell
flutter build apk --release --split-per-abi
```

El archivo para la mayoría de teléfonos es `app-arm64-v8a-release.apk`. La versión release se firma con la llave de JCB, que vive fuera del repositorio. `android/key.properties`, ignorado por git, dice dónde está:

```
storeFile=<ruta del archivo .jks>
storePassword=<contraseña>
keyAlias=jcb-conecta
keyPassword=<contraseña>
```

Sin ese archivo la versión sale sin firmar y no se puede instalar. Todas las versiones deben llevar la misma llave: si se pierde, quien tenga la app tendrá que desinstalarla para recibir la siguiente. Las versiones hasta la 1.0.5 se firmaron con la llave de desarrollo, así que ese cambio obliga a desinstalarlas una vez.
