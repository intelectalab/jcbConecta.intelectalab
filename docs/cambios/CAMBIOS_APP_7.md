# APP-7 · Notificaciones push

Fecha: 11/12/2026. Análisis: `docs/analisis/ANALISIS_APP_MOVIL.md` (P-69: notificaciones con los eventos de la campana). Código: `jcb-conecta-backend` y `jcb-conecta-app`. Entrega anterior: `docs/cambios/CAMBIOS_APP_6.md`.

## 1. Qué se construyó

Cada aviso que hoy aparece en la campana llega también al teléfono como notificación, aunque la app esté cerrada. No se agregaron eventos nuevos: son los mismos de la campana (P-69).

| Situación | Qué pasa |
|---|---|
| Primer ingreso en la app | Android 13 en adelante (y el iPhone) pregunta si permite notificaciones. Si el usuario acepta, la app registra el teléfono en el backend. Si no acepta, todo sigue igual y los avisos quedan en la campana. |
| App cerrada o en segundo plano | El sistema muestra la notificación «JCB CONECTA» con el texto del aviso. Al tocarla se abre la app en el módulo del aviso, igual que al tocarlo en la campana. Si la app estaba cerrada, primero recupera la sesión y luego abre el módulo. |
| App abierta | El aviso aparece abajo en la pantalla y la campana se actualiza al momento, sin esperar el minuto de actualización. |
| Preferencias | El push sigue la preferencia «En la app» de cada aviso (Mi cuenta → Notificaciones). Si está apagada, no hay campana ni push. |
| Cerrar sesión, cerrar otra sesión, cambiar la contraseña (cierra las demás sesiones) o eliminar la cuenta | Los teléfonos de las sesiones cerradas dejan de recibir avisos: se borran junto con su sesión. |
| Dos cuentas en el mismo teléfono | El teléfono recibe los avisos de la última cuenta que ingresó. |
| Teléfono que desinstaló la app | Firebase avisa que el token ya no vale y el backend lo olvida. |

### Backend

| Archivo | Cambio |
|---|---|
| `database/migrations/2026_12_18_100000_crear_dispositivos.php` y `app/Models/Dispositivo.php` | Tabla `dispositivos`: usuario, sesión de la app (`token_acceso_id`, se borra con ella), token de Firebase (único) y plataforma. |
| `app/Services/PushService.php` | Nuevo. Envía con la API HTTP v1 de Firebase Cloud Messaging. Firma la credencial de Google con OpenSSL (sin librerías nuevas) y guarda el permiso de Google 55 minutos. Se envía después de responder al usuario (`defer`), así no hace falta un worker de colas. Un error de Firebase nunca rompe la acción que generó el aviso: queda en el log. |
| `app/Services/NotificacionService.php` | Cada aviso que se guarda en la campana también se envía por push. |
| `NotificacionController::registrarDispositivo`, ruta `POST /api/notificaciones/dispositivo` | La app registra el teléfono (cualquier usuario con sesión). |
| `config/services.php` y `.env.example` | `FCM_MODO` (`log`, `firebase` o `apagado`) y `FCM_CREDENCIALES`. Por defecto es `log`: escribe en el log lo que enviaría. |

Base de datos: una tabla nueva, documentada en `docs/DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql` (sección 21) y en `docs/ACTUALIZACION_BD_WORKBENCH.sql` (cambio 013).

### App

- `firebase_core` y `firebase_messaging` (paquetes oficiales de Firebase).
- `lib/estado/push.dart`: pide permiso, registra el teléfono al ingresar y cuando Firebase cambia el token, abre el módulo al tocar una notificación y muestra el aviso con la app abierta.
- Android:
  - permiso `POST_NOTIFICATIONS`;
  - canal «Avisos de JCB CONECTA»;
  - el plugin de Google Services se aplica solo si existe `android/app/google-services.json`. **Sin ese archivo la app compila y funciona igual, sin push**.
- Se usa el token de registro clásico de Firebase, que es el que acepta el envío del backend. La versión 17 del paquete lo marca como obsoleto y propone un identificador de instalación. Se cambiará cuando la API de envío lo acepte; hoy no hay que hacer nada.

## 2. Diferencias con la web y motivo

La web no tiene push: sigue con la campana y los correos. El push es solo para la app, que es donde el usuario no tiene la pantalla abierta todo el tiempo.

## 3. Verificación

**Pruebas automáticas:**
- Backend (`NotificacionesPushTest`, 5 nuevas). Suite completa: 111 de 111.
  - Registra el teléfono ligado a la sesión, sin duplicarlo, y lo borra al cerrar sesión.
  - El mismo teléfono pasa a la otra cuenta.
  - Cada aviso de la campana sale por push y respeta la preferencia «En la app».
  - En modo `firebase`, firma la credencial, envía el mensaje con título, texto y enlace, y olvida un token que Firebase rechaza.
  - Un error de Firebase no impide guardar el aviso.
- App (`flutter test`): 66 de 66, con 5 nuevas.
  - Registra el teléfono al ingresar.
  - Sin permiso no registra nada.
  - Tocar la notificación abre el módulo.
  - Abrir la app desde una notificación lleva al módulo después de recuperar la sesión.
  - Con la app abierta muestra el aviso y actualiza la campana.
- `flutter analyze`: sin observaciones.

**En el emulador y el backend local:**
- La app compilada sin `google-services.json` arranca, ingresa y funciona igual (`docs/capturas/app-7/01-inicio-sin-firebase.png`). Firebase solo deja en el registro del teléfono que no tiene configuración, y la app no registra el teléfono.
- Con la API real (backend local en modo `log`):
  - se registró un teléfono de prueba;
  - se generó un aviso para el comprador;
  - el log mostró el push con su texto y enlace.
- Los usuarios temporales se borraron al terminar, y con ellos el teléfono de prueba (0 dispositivos en la base local).

**No se pudo comprobar:**
- **Recibir una notificación real** en el teléfono: hace falta el proyecto de Firebase de JCB.
- **El iPhone:** necesita la llave de Apple Push (APNs) en Firebase y la compilación de APP-8.
- **El icono de la notificación en Android:** por defecto usa el de la app. Con Firebase activo hay que revisar si se ve bien en la barra de estado; si no, se agrega un icono en blanco y negro.

## 4. Para activar las notificaciones reales (lo hace JCB, P-71)

1. Crear el proyecto en https://console.firebase.google.com con la cuenta de JCB.
2. Agregar una app Android con el paquete `pe.jcbconecta.app` y descargar `google-services.json`. Ese archivo va en `jcb-conecta-app/android/app/`. Me lo pasas y vuelvo a compilar.
3. En «Configuración del proyecto → Cuentas de servicio», generar una clave privada (JSON). Va **solo en el servidor**, nunca en git ni por chat: se copia por `scp` a una carpeta fuera de `public/`, dueño `conecta`, permiso 600.
4. En el `.env` del servidor: `FCM_MODO=firebase` y `FCM_CREDENCIALES=/ruta/al/archivo.json`. Luego `php artisan config:cache`.
5. Para el iPhone (APP-8): subir a Firebase la llave de Apple Push (APNs) de la cuenta de Apple de JCB.

Además, falta publicar el backend con su migración (`php artisan migrate`) y la app nueva.
