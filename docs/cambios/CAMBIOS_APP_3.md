# APP-3 · Parte comercial del fabricante en la app

Fecha: 10/12/2026. Análisis: `docs/analisis/ANALISIS_APP_MOVIL.md` (sección 4). Código: `jcb-conecta-app`. Entrega anterior: `docs/cambios/CAMBIOS_APP_2.md`.

## 1. Qué se construyó

| Pantalla | Detalle |
|---|---|
| Mis productos (pestaña «Productos») | Uso del plan (productos del límite y duración máxima del video). Tarjetas dinámicas: publicados, en revisión, rechazados y pausados. Filtros de estado y categoría, y búsqueda. Cada fila muestra foto, precio, pedido mínimo, duración del video, estado y el motivo del rechazo. Tocar la fila abre la ficha; el menú «⋮» permite editar, pausar o reactivar (un rechazado no se pausa: se edita) y eliminar con confirmación. «Subir producto» avisa si el plan está lleno. |
| Subir y editar producto | Nombre, categoría, precio con o sin impuesto, pedido mínimo y tallas. **Hasta 4 fotos** de la galería o de la cámara, reducidas antes de subirlas (límite del servidor: 5 MB), con vista previa y botón para quitar. **Video** de la galería: la app mide su duración y la rechaza si pasa el límite del plan (el servidor la vuelve a medir). **Variantes:** colores y tallas separados por coma, con la grilla de stock de cada combinación. Especificaciones técnicas. Al editar, avisa qué cambios vuelven a revisión. Si JCB lo rechazó, muestra el motivo. Si hay cambios sin guardar, «atrás» pide confirmación. |
| Ficha del propio producto | La misma ficha del comprador, sin favorito, cotización, chat ni similares. Lleva el botón «Editar producto». |
| Solicitudes de cotización | Tarjetas: por responder, contraofertas por resolver, esperando al comprador y aceptadas. Filtros de estado, comprador y ciudad, y búsqueda. Cada fila muestra el comprador y su ciudad. |
| Detalle de la solicitud | Producto, comprador, cantidad, indicaciones, entrega, variantes y el pedido mínimo del fabricante. **Responder con precio y plazo** abre el formulario con las escalas sugeridas del catálogo (hasta 5, editables), precios con o sin impuesto, plazo, validez y condición de pago. La **contraoferta** del comprador se acepta (el precio cambia) o se rechaza con «Mantener mi precio». También tiene «Chat sobre esta cotización». |
| Muestras | Ya estaba en APP-2. Ahora se comprobó en el emulador «Marcar enviada» con el courier y la guía. |
| Perfil del fabricante | Razón social, estado, plan, RUC, rubro, punto de producción, ciudad y fecha de alta. Uso del plan: productos y publicados, y video por producto. Atajo a Mis productos. |
| Búsqueda global | Los productos del fabricante abren su ficha y las cotizaciones abren su detalle (antes solo lo hacía el comprador). |

Para elegir fotos y videos se agregó `image_picker` (selector de fotos del sistema en Android). En iPhone se agregaron los textos de permiso de fotos, cámara y micrófono (`ios/Runner/Info.plist`).

El backend no cambió: la app usa las rutas de la web (`/mis-productos`, `/cotizaciones/{id}/responder`, `/cotizaciones/{id}/contraoferta/resolver`, `/mi-empresa`, `/muestras`).

## 2. Diferencias con la web y motivo

| Tema | Web | App | Motivo |
|---|---|---|---|
| Lista de productos | Tabla con botones por fila | Lista con menú «⋮» por fila | Espacio de la pantalla. |
| Formulario de producto y respuesta | Ventanas sobre la lista | Pantallas completas | Formularios largos en el celular. |
| Fotos | Archivo del computador | Galería (varias a la vez) o cámara; se reducen antes de subir | Las fotos del teléfono suelen pasar de 5 MB. |
| Escalas de la respuesta | Las tres sugeridas | Las sugeridas, más «Agregar escala» y quitar (de 1 a 5) | La API acepta hasta 5; en el celular es más fácil ajustar ahí mismo. |
| «Subir producto» con el plan lleno | Botón desactivado | El botón avisa el motivo | Un botón desactivado no explica por qué en el celular. |
| Salir del formulario con cambios | Se cierra la ventana | Pide confirmación | El gesto «atrás» del teléfono es fácil de tocar sin querer. |

## 3. Verificación

**Pruebas automáticas** (`flutter test`, 34 de 34; 11 nuevas):
- Mis productos: uso del plan, tarjeta de rechazados y su motivo;
- pausar y eliminar desde el menú; el rechazado no ofrece «Pausar»;
- subir producto: campos, decimal con coma, pedido mínimo por defecto y variantes con su stock;
- plan lleno: «Subir producto» avisa y no abre el formulario;
- video más largo que el plan: se rechaza antes de subirlo;
- editar un rechazado: carga sus datos y variantes y los envía;
- salir del formulario con cambios pide confirmación;
- ficha propia sin favorito, chat ni cotización, con «Editar producto»;
- responder una solicitud con las escalas sugeridas, plazo, validez y condición de pago;
- aceptar la contraoferta del comprador;
- perfil del fabricante.

`flutter analyze`: sin observaciones.

**En el emulador de Android**, contra el backend local con un fabricante y un comprador temporales que se borraron al terminar:
- Mis productos con datos reales;
- subir un producto con una foto de la galería (selector de fotos del sistema), y otro con colores, tallas y stock;
- editar ese producto agregando foto y tallas: la foto y la grilla de stock se guardaron;
- ficha propia con «Editar producto» y sin controles del comprador;
- eliminar un producto con su confirmación;
- el comprador (por la API) pidió CT-0005; el fabricante la respondió en la app con las escalas sugeridas (precio vigente US$ 4.61 para 400 u.);
- el comprador (por la API) envió una contraoferta; el fabricante la vio en el detalle y mantuvo su precio;
- el comprador pidió CT-0006 con muestra; el fabricante marcó MU-0002 como enviada con la guía (pendiente de APP-2);
- perfil del fabricante y el botón «Subir producto» del Inicio, que abre Mis productos.

**Corregido durante la prueba:**
- las celdas de stock empezaban con «0» y había que borrarlo antes de escribir; ahora empiezan vacías;
- «Comercial Prueba Uno C.A..» salía con doble punto en la respuesta;
- «1 publicados» en el perfil;
- el perfil decía «Mi cuenta»; el menú la llama «Mi cuenta y seguridad».

**Un fallo sin explicar:** el primer envío de un producto en el emulador mostró «Ocurrió un error» y no llegó al servidor (no quedó en el registro de Laravel). No se repitió en cuatro envíos más (con foto, con variantes y con ambas). Si el error no viene de la API, la app ahora dice «No se pudo leer una de las fotos o el video. Quítalo y elígelo de nuevo.», que es la causa más probable.

**Datos de prueba en la base local:**
- cuatro productos de prueba del fabricante 1 («Prueba curl», «Prueba curl 2», «Polo basico de prueba app» y «Polo con variantes»), ya eliminados: están en la papelera de JCB;
- la cotización CT-0005, respondida con la contraoferta rechazada;
- la cotización CT-0006, solicitada, con la muestra MU-0002 enviada.

**Lo que no se pudo comprobar:**
- un teléfono físico ni iPhone;
- la cámara: el emulador no tiene;
- subir un video real: no había videos en el emulador. El límite del plan sí está en las pruebas automáticas.

## 4. Pendiente

- Lo de APP-1 sigue igual: tipografía dentro de la app (APP-6), licencias de Android (P-78), versiones de librerías y firma.
- Órdenes, anticipos, pagos y planificación del fabricante llegan con APP-4.
- El emulador de este equipo tiene poco espacio: para reinstalar hay que desinstalar antes o limpiar cachés (`adb shell pm trim-caches 999G`).

## 5. Capturas

| Captura | Qué muestra |
|---|---|
| ![](../capturas/app-3/01-mis-productos.jpg) | Mis productos con el uso del plan y las tarjetas. |
| ![](../capturas/app-3/02-acciones-producto.jpg) | Menú de la fila: editar, pausar y eliminar. |
| ![](../capturas/app-3/03-subir-producto.jpg) | Formulario para subir un producto. |
| ![](../capturas/app-3/04-elegir-foto.jpg) | Selector de fotos del sistema. |
| ![](../capturas/app-3/05-fotos-y-stock.jpg) | Foto elegida, video y grilla de stock por color y talla. |
| ![](../capturas/app-3/06-eliminar.jpg) | Confirmación para eliminar. |
| ![](../capturas/app-3/07-ficha-propia.jpg) | Ficha del propio producto con «Editar». |
| ![](../capturas/app-3/08-solicitudes.jpg) | Solicitudes de cotización. |
| ![](../capturas/app-3/09-solicitud.jpg) | Solicitud por responder. |
| ![](../capturas/app-3/10-responder.jpg) | Respuesta con las escalas sugeridas. |
| ![](../capturas/app-3/11-respondida.jpg) | Cotización respondida. |
| ![](../capturas/app-3/12-contraoferta.jpg) | Contraoferta del comprador por resolver. |
| ![](../capturas/app-3/13-contraoferta-resuelta.jpg) | Contraoferta resuelta manteniendo el precio. |
| ![](../capturas/app-3/14-muestra-enviada.jpg) | Muestra marcada como enviada con la guía. |
| ![](../capturas/app-3/15-perfil.jpg) | Perfil del fabricante. |
