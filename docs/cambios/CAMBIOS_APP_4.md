# APP-4 · Operación en la app (comprador y fabricante)

Fecha: 10/12/2026. Análisis: `docs/analisis/ANALISIS_APP_MOVIL.md` (sección 4). Código: `jcb-conecta-app`. Entrega anterior: `docs/cambios/CAMBIOS_APP_3.md`.

## 1. Qué se construyó

| Pantalla | Detalle |
|---|---|
| Mis órdenes (pestaña «Pedidos») | Para el comprador y el fabricante. Tarjetas: valor en curso (suma de las activas), atrasadas, entregadas y con reclamo. Filtros: etapa, contraparte, modalidad y riesgo. Búsqueda. Cada fila muestra modalidad, riesgo, avance por hitos, total (el fabricante ve el valor de su mercadería) y entrega prometida. |
| Expediente de la orden | Pestañas **Resumen, Producción, Documentos, Pagos** (solo el comprador) y **Términos**. Avisos de orden cancelada y de términos por aceptar. **Resumen:** producto y condiciones, partes con contacto protegido, modalidad bloqueada (el comprador ve la comisión en A; el fabricante, el valor de su mercadería), riesgo y plazos, recepción en JCB, casos de la orden con «Abrir caso» y calificación del fabricante. **Producción:** los seis hitos con plan, real y desvío, y las evidencias. **Documentos:** proforma, orden de compra, comprobante, guía, packing list, factura y constancia; los disponibles se descargan y se abren con el menú del teléfono (ver, imprimir, guardar o enviar). **Pagos:** cronograma de anticipo y saldo, y «Registrar anticipo». **Términos:** los términos TRADE PROTECT, la casilla y «Aceptar términos», y las aceptaciones de ambas partes. |
| Acciones del fabricante en la orden | «Marcar «{hito}»» (producción iniciada, control de calidad y despacho) con confirmación. «Cargar» evidencia: foto de la galería o la cámara, video o el informe en PDF. |
| Acciones del comprador en la orden | Aceptar términos, registrar el anticipo (monto sugerido según la condición de pago, referencia, fecha y comprobante en PDF o imagen), abrir un caso y calificar al fabricante (1 a 5 estrellas y comentario) cuando la orden se entrega. |
| Mis anticipos (comprador) | Tarjetas: órdenes por pagar, en verificación, confirmados y aplicados (con sumas en US$). Filtros: estado, orden y mes de pago. Comprobante descargable y «Registrar anticipo», eligiendo la orden. |
| Estado de cuenta (comprador) | Saldo por pagar (de la API) y tarjetas de órdenes, abonos y anticipos por confirmar. Filtros: tipo, estado y mes. Movimientos del más reciente al más antiguo, con cargo, abono, saldo acumulado y «No suma al saldo». Botón para descargar el PDF. |
| Mis pagos y saldos (fabricante) | Tarjetas: por cobrar, pago en camino, cobrado y ajustes (con signo). Filtros: estado del pago y etapa. El detalle de cada orden muestra los pagos recibidos con su comprobante, los ajustes aplicados y el enlace a la orden. |
| Reclamos y devoluciones | Para ambos. Al entrar se ven los casos en curso, como en la web. Tarjetas: en curso, plazo vencido, resueltos y rechazados. «Nuevo caso»: orden, tipo (los no disponibles se muestran desactivados con el motivo), motivo de al menos 10 caracteres y evidencia opcional. **Detalle:** datos, motivo, cancelación con el reembolso (comprador), respuesta de JCB y conversación con adjuntos descargables. El fabricante acepta o no la cancelación, con su comentario. |
| Planificación y capacidad (fabricante) | Capacidad mensual con su barra, cronograma de cada orden activa con los seis hitos (real o plan) y tarjetas: activas, atrasadas, en riesgo y entregan en 7 días. Filtros: etapa, riesgo y mes de entrega. |
| Mis proveedores (comprador) | Proveedores con calificación, órdenes y total. Por cada orden, «Recomprar» con confirmación (nueva cotización con la misma cantidad); al terminar abre Mis cotizaciones. «Escribir» abre el chat. |
| Mis clientes (fabricante) | Clientes con ciudad, órdenes, valor de la mercadería y última orden. Tarjetas: activos (90 días), sin pedidos recientes, frecuentes y valor. |
| Navegación | «Ver orden» en una cotización aceptada, las órdenes de la búsqueda global y los casos de la orden abren su detalle. |

**Mejoras a componentes comunes:**
- **Tarjetas dinámicas:** pueden mostrar sumas en US$, ser solo informativas (no filtran) o calcular su detalle según la lista.
- **Desplegables:** pueden mostrar un texto propio por opción, por ejemplo «diciembre 2026» o «En riesgo».
- **Búsqueda:** no distingue tildes, igual que en la web.

**Paquete nuevo:** `file_picker`, para elegir PDF (comprobantes, informe de calidad y adjuntos). Los archivos de la API se descargan con la sesión y se abren con el menú del teléfono (`share_plus`).

**Backend:** no cambió. La app usa las rutas de la web: `/ordenes`, `/anticipos`, `/estado-cuenta`, `/mis-pagos`, `/casos`, `/planificacion`, `/mis-proveedores` y `/mis-clientes`.

## 2. Diferencias con la web y motivo

| Tema | Web | App | Motivo |
|---|---|---|---|
| Lista de órdenes | Tabla o tablero por etapa, y exportar a Excel | Lista con barra de avance; sin tablero ni Excel | En el celular una fila con el avance se lee mejor. Exportar queda en la web. |
| Expediente | Pestañas en una página ancha | Pestañas deslizables bajo el título | Espacio de la pantalla. |
| Abrir documentos | Se abren en otra pestaña del navegador | Se descargan y se abren con el menú del teléfono | Es la forma del celular de ver, imprimir, guardar o enviar un archivo. |
| Planificación | Diagrama de Gantt y calendario de entregas | Tarjeta por orden con los seis hitos y su fecha, y la entrega en la fila | Un Gantt no cabe en el ancho del teléfono. |
| Estado de cuenta | Tabla del más antiguo al más reciente, y exportar a Excel | Del más reciente al más antiguo; PDF sí, Excel no | En el celular interesa primero lo último. |
| Fecha del pago del anticipo | Fecha de hoy en Lima | Fecha de hoy en Lima, aunque el teléfono esté en otra zona | Ver «Corregido durante la prueba». |

## 3. Verificación

**Pruebas automáticas** (`flutter test`, 48 de 48; 14 nuevas):
- Mis órdenes: valor en curso solo de las activas, tarjeta de atrasadas y búsqueda sin distinguir mayúsculas;
- términos: el botón se habilita al marcar la casilla y se envía la aceptación;
- registrar anticipo desde la orden con el monto sugerido, la referencia y la fecha;
- documento PDF: se descarga y se abre con el nombre del documento;
- abrir caso: tipo no disponible con su motivo y el mínimo de 10 caracteres;
- fabricante: marca el siguiente hito con confirmación y no ve la pestaña Pagos;
- Mis anticipos: sumas por estado, comprobante y monto sugerido al elegir la orden;
- estado de cuenta: saldo de la API, movimiento que no suma, filtro por tarjeta y PDF;
- reclamos: se abre en «En curso» y se responde en la conversación;
- fabricante: responde la cancelación con su motivo;
- fabricante: Mis pagos con el detalle de pagos y ajustes y el comprobante;
- fabricante: planificación con capacidad y cronograma, y Mis clientes;
- Mis proveedores: recompra con confirmación;
- la fecha de Lima cuando el teléfono ya está en el día siguiente.

`flutter analyze`: sin observaciones.

**En el emulador de Android**, contra el backend local, con un comprador, un fabricante y un usuario de JCB temporales (se borraron al terminar):

*Comprador*
- Mis órdenes con datos reales.
- En OC-2612-004, aceptó los términos y registró el anticipo AN-0005 (US$ 358.28) con un comprobante en PDF del selector de archivos.
- Abrió la proforma en PDF con el menú del teléfono.

*JCB, por la API*
- Verificó, confirmó y vinculó el anticipo, y la orden pasó a «Anticipo confirmado».

*Fabricante*
- Aceptó los términos y marcó «Producción iniciada»; la orden quedó en 2 de 6.
- Subió una foto de la galería como evidencia, y su miniatura se ve desde la URL firmada.
- Revisó Mis pagos (con el detalle de pagos y el ajuste de OC-2612-001), Planificación con la capacidad y Mis clientes.

*Comprador, de nuevo*
- Revisó Mis anticipos (AN-0005 ya «Comprometido»), Estado de cuenta y Mis proveedores.
- Abrió el reclamo RC-0002 sobre OC-2612-004 y escribió en su conversación con una foto adjunta.
- Abrió el adjunto y el PDF del estado de cuenta.

**Corregido durante la prueba:**
- **Fecha del anticipo:**
  - El teléfono ya estaba en el 11 de diciembre y en Lima seguía siendo 10, así que el servidor rechazó el anticipo con «La fecha del pago no puede ser futura».
  - A un comprador de Venezuela (UTC-4) le pasaría cada noche entre las 00:00 y la 01:00.
  - Ahora la fecha por defecto y la máxima son las de Lima, y hay una prueba para ese caso.
- La etapa y el riesgo «Pendiente de anticipo» salían repetidos.
- La comisión salía «6.0 %».
- El aviso «Revisar términos» se veía también dentro de la pestaña Términos.
- Los estados de casos, anticipos y pagos salían en gris: ahora tienen color (por ejemplo, «Abierto» en ámbar y «Resuelto» en verde).
- Las fotos elegidas llegaban como «scaled_36.jpg»: ahora se llaman «foto_fecha_hora.jpg».

**Datos de prueba en la base local:**
- OC-2612-004 con los términos aceptados por ambas partes, en «Producción iniciada» y con una foto de evidencia;
- el anticipo AN-0005, comprometido a esa orden, con su comprobante;
- el reclamo RC-0002, abierto, con un mensaje y una foto.

**Lo que no se pudo comprobar:**
- un teléfono físico ni iPhone;
- la cámara, porque el emulador no tiene;
- abrir los PDF en un visor: el emulador no trae uno, pero el menú del teléfono recibe el archivo con su nombre;
- en el emulador, la calificación del fabricante y la respuesta del fabricante a una cancelación, porque no había órdenes en ese estado. Están en las pruebas automáticas.

## 4. Pendiente

- APP-5: cuenta y red (Mi cuenta, membresía, recomienda y gana, verificación, ayuda y tickets, crear cuenta).
- Lo de APP-1 sigue igual: tipografía dentro de la app (APP-6), licencias de Android (P-78), versiones de librerías y firma.
- El emulador de este equipo tiene poco espacio: para reinstalar hay que desinstalar antes o limpiar cachés (`adb shell pm trim-caches 999G`).

## 5. Capturas

| Captura | Qué muestra |
|---|---|
| ![](../capturas/app-4/01-mis-ordenes.jpg) | Mis órdenes en la pestaña Pedidos. |
| ![](../capturas/app-4/02-expediente-resumen.jpg) | Resumen del expediente. |
| ![](../capturas/app-4/03-terminos.jpg) | Términos TRADE PROTECT por aceptar. |
| ![](../capturas/app-4/04-registrar-anticipo.jpg) | Registrar anticipo con comprobante. |
| ![](../capturas/app-4/05-anticipo-registrado.jpg) | Cronograma de pagos con el anticipo registrado. |
| ![](../capturas/app-4/06-documento-pdf.jpg) | Proforma abierta con el menú del teléfono. |
| ![](../capturas/app-4/07-fabricante-marca-hito.jpg) | El fabricante marca «Producción iniciada». |
| ![](../capturas/app-4/08-evidencia-cargada.jpg) | Hitos y evidencia cargada. |
| ![](../capturas/app-4/09-mis-pagos.jpg) | Mis pagos y saldos. |
| ![](../capturas/app-4/10-detalle-pagos.jpg) | Detalle de pagos y ajustes de una orden. |
| ![](../capturas/app-4/11-planificacion.jpg) | Planificación y capacidad. |
| ![](../capturas/app-4/12-mis-clientes.jpg) | Mis clientes. |
| ![](../capturas/app-4/13-mis-anticipos.jpg) | Mis anticipos. |
| ![](../capturas/app-4/14-estado-cuenta.jpg) | Estado de cuenta. |
| ![](../capturas/app-4/15-mis-proveedores.jpg) | Mis proveedores y recompra. |
| ![](../capturas/app-4/16-nuevo-caso.jpg) | Nuevo caso con los tipos disponibles. |
| ![](../capturas/app-4/17-conversacion-caso.jpg) | Conversación del caso con un adjunto. |
| ![](../capturas/app-4/18-fecha-lima.jpg) | La fecha del pago es la de Lima. |
