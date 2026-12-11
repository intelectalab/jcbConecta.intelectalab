# APP-2 · Parte comercial del comprador en la app

Fecha: 10/12/2026. Análisis: `docs/analisis/ANALISIS_APP_MOVIL.md` (sección 4). Código: `jcb-conecta-app`. Entrega anterior: `docs/cambios/CAMBIOS_APP_1.md`.

## 1. Qué se construyó

| Pantalla | Detalle |
|---|---|
| Catálogo (pestaña) | Grilla de productos con foto, duración del video, precio, pedido mínimo, afinidad y corazón de favoritos. Atajos a Recomendados, Mis favoritos y Fabricantes verificados. Búsqueda, tarjetas dinámicas (muy afines, favoritos, con video, pedido mínimo bajo) y panel «Filtros» con categoría, fabricante, precio máximo y orden, que aplica la API igual que la web. |
| Recomendados y Mis favoritos | Mismas tarjetas y filtros de la web (categoría y fabricante). Un favorito quitado desaparece de Mis favoritos sin recargar; el cambio se ve en todas las listas abiertas. |
| Ficha del producto | Fotos deslizables, video dentro de la app (reproducir, pausar, avanzar), precio, pedido mínimo, tallas y colores, fabricante con calificación y contacto protegido, stock por color y talla, precios por volumen, especificaciones y productos similares. «Ver perfil del fabricante» y «Consultar por chat». |
| Solicitar cotización | En la ficha: cantidad (con el mínimo), indicaciones, muestra y uso del plan del mes; se desactiva al llegar al límite. «Cotización por tallas y colores» abre la grilla de cantidades por color y talla con total por fila, entrega (incoterm), fecha requerida, muestra y especificaciones; avisa si no llega al pedido mínimo. Al enviar lleva a Mis cotizaciones. |
| Fabricantes verificados y perfil | Lista con plan, rubro, productos publicados y calificación; tarjetas (bien calificados, con pedidos entregados, con productos, sin opiniones) y filtros de rubro y plan. Perfil público con «Verificado por JCB», opiniones de compradores, productos y botón «Chat». |
| Mis cotizaciones | Uso del plan, tarjetas (por decidir, esperando al fabricante, aceptadas, rechazadas o vencidas), filtros de estado y fabricante, búsqueda y «Nueva cotización». |
| Detalle de la cotización | Precio, total, plazo, indicaciones, entrega, variantes solicitadas, escalas con la vigente marcada, validez y condición de pago. El comprador **acepta** eligiendo la modalidad A (intermediación, con la comisión) o B (trading, solo el total; P-34), con el aviso de que queda bloqueada; **rechaza** con confirmación; o envía una **contraoferta** con el precio sugerido. «Chat sobre esta cotización» y «Ver orden». |
| Muestras | Tarjetas por estado y filtros de estado y contraparte. El comprador marca «Recibí la muestra» y luego aprueba o rechaza (con confirmación). El fabricante marca «Enviada» con el courier y la guía. |
| Chat protegido (pestaña) | Lista de conversaciones con tarjetas (activas esta semana, sobre una orden, sin mensajes) y filtros de tema y empresa. La conversación se actualiza cada 10 segundos, conserva el texto si el envío falla, avisa cuando JCB retiene un mensaje con datos de contacto y permite apelar. Sirve al comprador y al fabricante. |
| Búsqueda global | Botón «Buscar» en la barra de cada pantalla (en la web, Ctrl+K). Órdenes, cotizaciones, productos y fabricantes que el usuario puede ver; abre la ficha, el perfil o la cotización, y el resto, su módulo. |

Componentes nuevos de la app, para las próximas entregas: barra de filtros con búsqueda, panel de desplegables y tarjetas dinámicas (`lib/widgets/filtros.dart`); insignias de estado, calificación, tarjeta y grilla de productos, confirmaciones y lista con carga (`lib/widgets/comercial.dart`).

El backend no cambió: la app usa las rutas de la web (`/catalogo`, `/favoritos`, `/recomendados`, `/fabricantes-verificados`, `/cotizaciones`, `/muestras`, `/chat`, `/buscar`).

## 2. Diferencias con la web y motivo

| Tema | Web | App | Motivo |
|---|---|---|---|
| Ficha y perfil | Ventanas sobre la lista | Pantallas completas con «atrás» | Patrón del celular. |
| Filtros | Barra con desplegables | Búsqueda a la vista; desplegables en el panel «Filtros», con el número de filtros activos | Espacio de la pantalla. |
| Tarjetas dinámicas | Grilla de 4 | Fila deslizable | Espacio de la pantalla. |
| Búsqueda del catálogo | La aplica la API | La aplica el teléfono sobre la lista recibida (categoría, fabricante, precio y orden sí los aplica la API) | Respuesta inmediata al escribir; la API ya envía todos los productos que cumplen los demás filtros. |
| Aceptar y rechazar | Botones del detalle | Aceptar en una hoja inferior con las modalidades; rechazar pide confirmación | Evita toques accidentales en el celular. |
| «Ver orden» | Abre la orden | Abre la pestaña Pedidos | Las órdenes llegan a la app en APP-4. |
| Búsqueda global | Ctrl+K | Botón «Buscar» | El celular no tiene teclado de atajos. |

## 3. Verificación

**Pruebas automáticas** (`flutter test`, 23 de 23; 10 nuevas):
- catálogo: conteo y filtro de una tarjeta, búsqueda sin resultados, y que el filtro de categoría lo aplica la API;
- favorito con el aviso de la API;
- ficha: stock agotado y escalas, y solicitud de cotización con la cantidad;
- por tallas y colores: aviso de pedido mínimo, envío de la grilla, y que «atrás» desde Mis cotizaciones vuelve a la ficha;
- aceptar con la modalidad elegida;
- contraoferta con el precio sugerido;
- recepción de una muestra;
- chat con mensaje retenido y apelación;
- búsqueda global.

`flutter analyze`: sin observaciones.

**En el emulador de Android**, contra el backend local con usuarios temporales que se borraron al terminar:
- catálogo con datos reales, panel de filtros, ficha con fotos, video reproducido, stock y escalas;
- cotización por tallas y colores: el aviso de mínimo y luego el envío (creó CT-0004 en la base local);
- con la respuesta del fabricante, aceptación con la modalidad A, que creó la orden OC-2612-004;
- chat: un mensaje con un teléfono quedó retenido con su aviso; desde el fabricante, el mensaje retenido no se ve y el anterior aparece con el dato oculto;
- muestra marcada como recibida, con Aprobar y Rechazar;
- fabricantes verificados, perfil y favoritos (quitar y ver la lista vacía);
- búsqueda global y apertura de una cotización.

**Corregido durante la prueba:**
- después de enviar la cotización por tallas, «atrás» volvía al formulario;
- la referencia del chat se leía mal sobre la barra blanca.

**Datos de prueba en la base local:** quedaron la cotización CT-0004, la orden OC-2612-004, la muestra MU-0001 como «Recibida» y un mensaje retenido en el chat de CT-0001. El favorito que se quitó se volvió a guardar.

**Lo que no se pudo comprobar:**
- un teléfono físico ni iPhone;
- «Marcar enviada» del fabricante, porque no había muestras solicitadas; sí se probaron las acciones del comprador;
- rechazar una cotización y apelar en el emulador; están en las pruebas automáticas.

## 4. Pendiente

- Lo de APP-1 sigue igual: tipografía dentro de la app (APP-6), licencias de Android (P-78), versiones de librerías y firma.
- Las acciones del fabricante sobre cotizaciones (responder, aceptar o mantener contraofertas) llegan con APP-3.
- El emulador de este equipo tiene poco espacio: para reinstalar hay que desinstalar antes o limpiar cachés (`adb shell pm trim-caches 999G`).

## 5. Capturas

| Captura | Qué muestra |
|---|---|
| ![](../capturas/app-2/01-catalogo.jpg) | Catálogo con atajos, búsqueda y tarjetas dinámicas. |
| ![](../capturas/app-2/02-filtros.jpg) | Panel de filtros del catálogo. |
| ![](../capturas/app-2/03-ficha.jpg) | Ficha del producto. |
| ![](../capturas/app-2/04-video.jpg) | Video del producto. |
| ![](../capturas/app-2/05-escalas-y-solicitud.jpg) | Stock, precios por volumen y solicitud de cotización. |
| ![](../capturas/app-2/06-por-tallas.jpg) | Cotización por tallas y colores. |
| ![](../capturas/app-2/07-mis-cotizaciones.jpg) | Mis cotizaciones tras enviar la solicitud. |
| ![](../capturas/app-2/08-cotizacion-respondida.jpg) | Cotización respondida: contraoferta, aceptar y rechazar. |
| ![](../capturas/app-2/09-aceptar-modalidad.jpg) | Aceptar eligiendo la modalidad. |
| ![](../capturas/app-2/10-orden-creada.jpg) | Orden creada. |
| ![](../capturas/app-2/11-chat-retenido.jpg) | Mensaje retenido por datos de contacto. |
| ![](../capturas/app-2/12-chat-fabricante.jpg) | El mismo chat visto por el fabricante. |
| ![](../capturas/app-2/13-muestras.jpg) | Muestra recibida, con aprobar y rechazar. |
| ![](../capturas/app-2/14-fabricantes.jpg) | Fabricantes verificados. |
| ![](../capturas/app-2/15-perfil-fabricante.jpg) | Perfil público del fabricante. |
| ![](../capturas/app-2/16-busqueda.jpg) | Búsqueda global. |
