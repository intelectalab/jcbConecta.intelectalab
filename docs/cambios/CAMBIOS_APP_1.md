# APP-1 · Base de la app móvil en Flutter

Fecha: 10/12/2026. Análisis: `docs/analisis/ANALISIS_APP_MOVIL.md` (versión 2, Flutter). Código: `jcb-conecta-app`.

## 1. Qué se construyó

| Parte | Detalle |
|---|---|
| Proyecto | Flutter 3.41, identificador `pe.jcbconecta.app` (P-64), nombre «JCB CONECTA», Android e iPhone. |
| Tema | Material 3 con la paleta de la web (azul noche, dorado, colores de estado) y la tipografía Archivo. |
| API | Cliente único (dio) con el token en cada pedido y los mensajes de error en español del backend. La dirección se fija al compilar (`--dart-define=API_URL`); por defecto, el servidor de desarrollo (P-66). |
| Sesión | Token en el almacenamiento seguro del teléfono con «Mantener sesión»; solo en memoria sin esa opción. Si la API responde 401, vuelve al ingreso con el motivo. Cierre por inactividad con el tiempo del backend (30 minutos), también al volver de segundo plano. |
| Ingreso | Correo y contraseña, mostrar u ocultar la contraseña, «Mantener sesión», «¿Olvidaste tu contraseña?», verificación en dos pasos con código de 6 dígitos, «Crear cuenta en la web» (el registro llega en APP-5). |
| Personal de JCB | Ve el aviso «Usa la versión web» con el enlace (P-63). Si aún no configuró la verificación en dos pasos, no se configura en la app. |
| Pestañas | Inicio, Catálogo (comprador) o Productos (fabricante), Pedidos, Chat y Cuenta, como el prototipo móvil. Cada pestaña guarda su propio historial; un punto rojo marca pendientes. |
| Inicio | Comprador: saludo, «Explorar catálogo», 4 indicadores, aviso de plan premiado, Recomienda y gana, compras por mes, favoritos, recomendados, órdenes con avance de hitos y cotizaciones por responder. Fabricante: panel, «Subir producto», 4 indicadores, Recomienda y gana, ventas por mes, más vistos, solicitudes por cotizar y uso del plan. Los indicadores llevan a su módulo. Se actualiza deslizando hacia abajo. |
| Cuenta | Datos del usuario, todos los módulos de su menú agrupados como en la web (con contadores) y «Cerrar sesión». |
| Ayuda | Botón de ayuda en cada pantalla, con el mismo contenido de la web (exportado con `tool/exportar_ayuda.mjs`) y «Escribir a soporte», que abre un ticket. |
| Notificaciones | Campana con el número sin leer, lista, «Marcar todas como leídas» y enlace al módulo. Se actualiza cada minuto. |
| Módulos de otras entregas | Dicen en qué entrega llegan (APP-2 a APP-5) y ofrecen «Abrir en la web» y su ayuda. |
| Icono y pantalla de inicio | Logo JCB sobre azul noche, también como icono adaptable de Android. |

El backend no cambió: la app usa las mismas rutas que la web (`/auth/*`, `/menu`, `/menu/contadores`, `/inicio`, `/notificaciones`, `/ayuda/tickets`).

## 2. Diferencias con la web y motivo

| Tema | Web | App | Motivo |
|---|---|---|---|
| Personal de JCB | Todas sus pantallas | Aviso para usar la web | P-63: sus pantallas están pensadas para computadora. |
| Configurar dos pasos | En el primer ingreso de un usuario de JCB | No se hace en la app | Solo lo necesita el personal de JCB, que usa la web. |
| Ayuda | Panel lateral | Hoja inferior | Patrón del celular. |
| Todos los módulos | Menú lateral | Pestaña «Cuenta» | Navegación del prototipo móvil. |
| Búsqueda global (Ctrl+K) | Sí | No en APP-1 | Llega con el catálogo (APP-2). |

## 3. Verificación

**Pruebas automáticas** (`flutter test`, 13 de 13): formatos de monto y duración; enlace de una notificación a su módulo; variante de la ayuda por tipo de empresa; credenciales incorrectas con el mensaje bajo el correo; ingreso del comprador con indicadores y pestañas; segundo paso con el token temporal; usuario de JCB con y sin dos pasos configurado; sesión guardada; 401 que vuelve al ingreso con el aviso; «Cuenta» con el menú y cierre de sesión; módulo de otra entrega. `flutter analyze`: sin observaciones.

**En el emulador de Android** (API 36), contra el backend local con usuarios temporales que se borraron al terminar:
- ingreso del comprador y del fabricante, con sus Inicios y datos reales (indicadores, gráfico, imágenes firmadas de productos, avance de hitos);
- ayuda de Inicio, pestaña «Cuenta» con el menú del rol, módulo pendiente y botón «atrás»;
- usuario de JCB: código de dos pasos y aviso de la versión web.

**Versión release** contra el servidor de desarrollo: conecta por HTTPS y muestra el mensaje del servidor ante una contraseña incorrecta.

**Lo que no se pudo comprobar:**
- un teléfono físico (solo emulador);
- iPhone (falta Mac, P-70);
- la recuperación de contraseña de punta a punta, porque el servidor todavía no envía correos (SMTP);
- «Escribir a soporte»: no se probó ni en el emulador ni en las pruebas automáticas;
- notificaciones con datos: los usuarios de prueba no tenían notificaciones.

## 4. Cómo probarla

- APK de prueba (sin firmar para tienda): `flutter build apk --release --split-per-abi` en `jcb-conecta-app`. El archivo para la mayoría de teléfonos es `build/app/outputs/flutter-apk/app-arm64-v8a-release.apk` (18,6 MB). Apunta al servidor de desarrollo.
- Contra el backend local: ver `jcb-conecta-app/README.md`.

## 5. Pendiente

- **Tipografía:** Archivo se descarga la primera vez que se abre la app; sin internet en ese momento se usa la letra del sistema. Antes de publicar (APP-6) se incluye dentro de la app.
- **Licencias de Android:** el SDK de este equipo tiene licencias sin aceptar (P-78, paso del cliente). No impidió compilar.
- **Versiones de librerías:** go_router 18 y google_fonts 9 piden un Flutter más nuevo que el instalado (3.41.5); se usan go_router 17 y google_fonts 8. Riverpod sí está en la versión 3.
- **Firma:** la versión release usa la llave de depuración; la llave de JCB se crea al publicar (APP-8).

## 6. Capturas

| Captura | Qué muestra |
|---|---|
| ![](../capturas/app-1/01-ingresar.jpg) | Ingreso. |
| ![](../capturas/app-1/02-dos-pasos.jpg) | Verificación en dos pasos. |
| ![](../capturas/app-1/03-inicio-comprador.jpg) | Inicio del comprador. |
| ![](../capturas/app-1/04-inicio-comprador-graficos.jpg) | Inicio del comprador: Recomienda y gana, compras por mes y favoritos. |
| ![](../capturas/app-1/05-inicio-fabricante.jpg) | Inicio del fabricante con la pestaña «Productos». |
| ![](../capturas/app-1/06-ayuda.jpg) | Ayuda de la pantalla. |
| ![](../capturas/app-1/07-cuenta.jpg) | Pestaña «Cuenta» con el menú del rol. |
| ![](../capturas/app-1/08-modulo-pendiente.jpg) | Módulo que llega en otra entrega. |
| ![](../capturas/app-1/09-aviso-interno.jpg) | Usuario de JCB: usar la versión web. |
