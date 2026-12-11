# APP-9 · Aspecto de aplicación nativa

Fecha: 11/12/2026. Código: solo `jcb-conecta-app` (sin cambios en el backend ni en la web). Entrega anterior de la app: `docs/cambios/CAMBIOS_APP_7.md`. APP-8 (iPhone y publicación) sigue pendiente; esta entrega se adelantó a pedido.

## 1. Por qué

La app se sentía como el sitio web adaptado al teléfono:
- títulos chicos con un párrafo de explicación debajo;
- cajas con borde, como paneles de escritorio;
- filas de tabla separadas por líneas;
- la pestaña Cuenta repetía el menú lateral de la web.

APP-9 cambia el aspecto a los patrones propios de una app. Los datos, los permisos y los flujos no cambian.

## 2. Qué cambió

| Dónde | Antes | Ahora |
|---|---|---|
| Barra superior | Título chico, fondo blanco con línea. | **Pestañas:** título grande (24, negrita) sobre el fondo de la app, sin línea. **Pantallas internas:** título de 18 pegado a la flecha, para que entre completo (p. ej. «Orden OC-2612-004»). |
| Párrafos de explicación | Debajo del título de cada lista (órdenes, reclamos, muestras, seguimiento, fabricantes, planificación, clientes, dinero, catálogo). | Se quitaron. La explicación sigue en «Ayuda» (ícono de pregunta). Se mantienen los avisos importantes, como el del chat retenido y el uso del plan. |
| Búsqueda y filtros | Campo con borde y botón de texto. | Búsqueda en forma de píldora blanca y botón redondo de filtros. |
| Tarjetas dinámicas de las listas | Cajas con borde. | Chips redondeadas con ícono, nombre y conteo. La activa se pinta oscura; las informativas no se pueden tocar. La fila se desliza de lado. |
| Filas de las listas | Filas separadas por líneas, como una tabla. | Cada elemento es una tarjeta redondeada con espacio entre ellas: órdenes, cotizaciones, mis productos, reclamos, clientes, anticipos, estado de cuenta y pagos. |
| Inicio | «Bienvenido», texto de introducción, botones «Explorar catálogo» y «Subir producto» dentro de la página, indicadores con borde. | «Hola, {nombre}» con la empresa debajo. El comprador tiene un buscador que abre el catálogo. Hay accesos rápidos en círculos que se deslizan de lado. Los indicadores son tarjetas con ícono de color y flecha. El fabricante tiene el botón flotante «Subir producto». |
| Cuenta | Lista larga con todos los módulos, como el menú lateral de la web. | Tarjeta oscura con tu nombre, empresa y correo. Los módulos aparecen como cuadrícula de accesos por sección, con el contador de pendientes. Abajo, la lista corta de ajustes (cuenta y seguridad, membresía, verificación, ayuda) y «Cerrar sesión». |
| Tema general | Bordes finos en tarjetas, campos y botones. | Sin bordes: tarjetas de radio 16, campos rellenos de radio 14, botones de 52 de alto, hojas inferiores con asa y radio 28, barra de navegación inferior más alta. |
| Estado vacío | Texto solo. | Ícono en un círculo y el texto. |

### Archivos

| Archivo | Cambio |
|---|---|
| `lib/core/tema.dart` | Tema nuevo: barra superior, tarjetas, botones, campos, chips, hojas, diálogos, pestañas, navegación inferior y avisos. |
| `lib/widgets/marco.dart` | Título grande en pestañas y chico en pantallas internas. |
| `lib/widgets/filtros.dart` | Búsqueda en píldora, botón redondo de filtros y tarjetas dinámicas como chips. Se construyen todas, así la fila deslizable no pierde ninguna. |
| `lib/widgets/comunes.dart` | `TarjetaIndicador` con ícono de color (`tono`) y flecha si se puede tocar. `EstadoVacio` con ícono. Nuevo `ElementoLista`, que muestra cada fila como tarjeta. |
| `lib/pantallas/inicio/inicio.dart` | Saludo con el nombre, buscador, accesos rápidos y botón flotante del fabricante. |
| `lib/pantallas/comunes/cuenta.dart` | Tarjeta de perfil, cuadrícula de accesos y lista de ajustes. |
| Listas: `ordenes.dart`, `cotizaciones.dart`, `mis_productos.dart`, `casos.dart`, `planificacion.dart`, `dinero.dart`, `muestras.dart`, `seguimiento.dart`, `fabricantes.dart`, `productos.dart` | Sin párrafo de introducción; filas como tarjetas. |
| `test/app_test.dart` | `tocarTarjeta` desliza la fila de chips antes de tocar. Para ir a un módulo, se baja hasta él en la cuadrícula de Cuenta. |

## 3. Capturas (`docs/capturas/app-9`)

| Captura | Qué muestra | Comparar con |
|---|---|---|
| `01-inicio-comprador.jpg` | Saludo, buscador, accesos rápidos e indicadores. | `app-1/03-inicio-comprador.jpg` |
| `02-catalogo.jpg` | Accesos en chips, búsqueda en píldora y tarjetas dinámicas. | `app-2/01-catalogo.jpg` |
| `03-mis-ordenes.jpg` | Órdenes como tarjetas. | `app-4/01-mis-ordenes.jpg` |
| `04-cuenta.jpg` | Perfil y cuadrícula de accesos del comprador. | `app-1/07-cuenta.jpg` |
| `05-expediente.jpg` | Pantalla interna con título chico completo. | `app-4/02-expediente-resumen.jpg` |
| `06-inicio-fabricante.jpg` | Inicio del fabricante con «Subir producto» flotante. | `app-1/05-inicio-fabricante.jpg` |
| `07-cuenta-fabricante.jpg` | Cuadrícula «Mi taller» y lista de ajustes. | — |

## 4. Pruebas

- `flutter analyze`: sin observaciones.
- `flutter test`: 67 de 67.
- Revisado en el emulador Android con la base local, como comprador y como fabricante.
