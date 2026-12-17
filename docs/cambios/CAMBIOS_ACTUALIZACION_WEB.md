# Actualización web · E44 a E50

Fecha: 17/12/2026. Origen: el documento de JCB `ACTUALIZACION/jcb-actualizado.pdf` (4 páginas, con capturas del servidor de desarrollo). Cinco pedidos se resolvieron en componentes compartidos, así que valen para todo el sistema.

## 1. Qué se cambió

| N.° | Pedido de JCB | Qué se hizo |
|---|---|---|
| E44 | Cotizaciones: botones Ver, Editar y Eliminar | Columna «Acciones» con **Ver**, **Descargar PDF** (si tiene precio) y **Anular** (JCB con nivel «Aprobar», solo «Solicitada» o «Respondida» sin orden). La fila entera abre el detalle. En lugar de editar o eliminar se anula con motivo (D-25). Las mismas acciones Ver y PDF están en «Mis cotizaciones» y «Solicitudes». |
| E45 | Ver la cotización con formato de cotización y descargarla en PDF | El detalle es un documento: encabezado con código, fechas y estado; recuadros de comprador y fabricante; tabla con importe y total; condiciones; escalas y tallas. Botón «Descargar PDF» con la plantilla `pdf/cotizacion` (cada parte la descarga con lo que ve en pantalla). |
| E46 | Cursor de mano en lo que se puede pulsar | Tailwind 4 deja la flecha en los botones. Una regla global en `index.css` pone la mano en botones habilitados, elementos con rol de botón, `summary`, etiquetas de campos y listas desplegables. |
| E47 | Botones con color, no tan blancos | El botón secundario (`Boton` variante `secundario`) lleva un tono del azul noche con texto azul noche. Las ventanas cuyo único botón es «Cerrar» lo muestran como principal. |
| E48 | Ficha del producto desalineada | Galería e información lado a lado y alineadas arriba; el video pasa a su propia sección debajo, a todo el ancho y con alto máximo. |
| E49 | Error al ver un PDF desde el ojo | El visor funcionaba: los archivos de prueba no eran PDF reales (15 a 45 bytes, solo el encabezado). Se reemplazaron por un PDF legible, en local y en el servidor. Además, la pestaña muestra el nombre del archivo y no el código del blob. |
| E50 | Ventanas muy blancas | `Modal` tiene la cabecera en azul noche con el título en blanco, para todas las ventanas del sistema. |

## 2. Archivos

### Backend
- `database/migrations/2026_12_24_100000_anular_cotizaciones.php`: estado «Anulada», `motivo_anulacion` y `anulada_por`.
- `app/Models/Cotizacion.php`: constante `ANULADA`.
- `app/Services/CotizacionService.php`: `anular()` (motivo, aviso a las dos partes, cierra una contraoferta pendiente) y `usadasEnElMes()` sin las anuladas.
- `app/Http/Controllers/API/CotizacionController.php`: `pdf()`, `anular()`, `puede_anular` en la lista y en el detalle, `motivo_anulacion` en el detalle.
- `resources/views/pdf/cotizacion.blade.php` (nueva) y `pdf/base.blade.php` (pie reemplazable).
- `routes/api.php`, `config/permisos_rutas.php` y `config/niveles_rutas.php` (anular pide «Aprobar»).
- `tests/Feature/MotorComercialTest.php`: 2 pruebas nuevas.

### Web
- `components/common/Boton.jsx`, `components/common/Modal.jsx`, `index.css`.
- `components/cotizaciones/TablaCotizaciones.jsx`, `DetalleCotizacion.jsx` y `ModalAnular.jsx` (nueva).
- `hooks/useCotizaciones.js`, `services/cotizaciones.js`, `services/archivos.js` (`descargarArchivo` y nombre en la pestaña).
- `views/cotizaciones/Cotizaciones.jsx`, `MisCotizaciones.jsx`, `Solicitudes.jsx`; `components/catalogo/FichaProducto.jsx`.
- `views/almacen/Almacen.jsx`, `views/pagos/PagosFabricante.jsx`, `views/trading/Trading.jsx` («Cerrar» principal).
- `components/common/Insignia.jsx` y `utils/estados.js` (estado «Anulada»).
- Ayuda: `ayuda/contenido/jcbOperacion.js` (Cotizaciones) y `ayuda/contenido/empresas.js` (Mis cotizaciones y Solicitudes).

### App Android
- `lib/datos/comercial.dart`, `lib/pantallas/cotizaciones/cotizaciones.dart`, `lib/widgets/comercial.dart`: estado «Anulada», su motivo en el detalle y la tarjeta «Cerradas».

### Base de datos
- SQL de Workbench: cambio 019. Documentación de la base: sección 27.

## 3. Capturas (`docs/capturas/actualizacion-web`)
1. `01-cotizaciones-acciones.jpg`: columna «Acciones» y botones con color.
2. `02-cotizacion-formato.jpg`: detalle con formato de cotización y cabecera azul noche.
3. `03-anular-cotizacion.jpg`: ventana para anular con motivo.
4. `04-cotizacion-anulada.jpg`: la cotización anulada pasa a «Rechazadas, vencidas o anuladas».
5. `05-ficha-producto.jpg`: ficha del producto ordenada.
6. `06-documentos.jpg`: documentos de un comprador.
7. `07-ventana-pagos.jpg`: la misma ventana del ejemplo del PDF de JCB, ya con la mejora.
8. `08-cotizacion-CT-0005.pdf`: cotización descargada en PDF.

## 4. Pruebas
- **Backend:** `MotorComercialTest` con 2 pruebas nuevas (anular: solo JCB con «Aprobar», motivo obligatorio, sin orden, no cuenta en el límite; PDF: cada parte, solo con precio, otro fabricante no la ve). Suite completa: 138 de 138.
- **Script de Workbench:** corrido dos veces sobre una base vacía, da lo mismo: 86 tablas y 37 migraciones, y el mismo esquema que las migraciones (solo cambia el orden de tres índices, como antes).
- **Web:** `npm run build` correcto, `npm run lint` sin advertencias nuevas. Revisado en el navegador: acciones, detalle, PDF, anular, ficha del producto, documentos y ventana de pagos; cursor de mano comprobado con el estilo calculado; sin errores en la consola.
- **App:** `flutter analyze` sin observaciones y `flutter test` 71 de 71.
