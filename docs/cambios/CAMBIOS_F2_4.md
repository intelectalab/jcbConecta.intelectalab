# F2-4 · Exportación: consolidados, documentos y seguimiento

Fecha: 11/12/2026. Verificado en local (MySQL 8.0 en Docker, PHP embebido, `npm run dev` y la app Android en el emulador).

Decisiones aplicadas de `docs/analisis/ANALISIS_FASE2.md`:
- **P-55 Consolidado:** puede llevar órdenes de distintos compradores con el mismo destino y vía. Cada comprador ve solo sus órdenes.
- **P-56 Documentos y tracking:** CONECTA genera el packing list consolidado; la factura, las guías y el certificado de origen se suben. Los tramos se configuran por vía.
- **Flujo 3.5:** consolidación → documentos → tracking por tramos → entrega.
- El cliente autorizó decidir los detalles. Quedaron como **D-1 a D-5** en el análisis («Diseño de F2-4»).

## 1. Qué se construyó

### Consolidación y exportación (JCB)
Módulo nuevo en el menú de Operación.
- **Permisos:** Administrador y Gerencia con «Aprobar», Exportaciones con «Editar» y Almacén con «Ver».
- **Tarjetas que filtran:** Por consolidar (órdenes recibidas en JCB sin consolidado), En preparación, En tránsito y Entregados.
- **Pestañas:** «Consolidados» y «Órdenes por consolidar». Filtros por estado, vía y destino, más la búsqueda (consolidado, orden, comprador o guía).
- **Crear consolidado:**
  - Se eligen la vía y el destino, y aparecen marcadas las órdenes que van ahí.
  - Bultos, peso, volumen, transportista y guía son opcionales al crearlo. La ventana sugiere bultos y peso con las fichas de embalaje.
  - Solo entran órdenes recibidas en JCB (etapa 5), no canceladas, sin otro consolidado y sin envío propio que ya salió.
  - Todas deben ir a la misma ciudad del comprador. Si la ficha de envío de una orden ya tiene vía, debe ser la del consolidado.
- **Detalle del consolidado.** Pestaña «Órdenes y carga»:
  - órdenes con su fabricante, comprador y etapa;
  - datos de la carga, que se pueden guardar;
  - mientras está «En preparación»: quitar o agregar órdenes y eliminar el consolidado (las órdenes quedan libres).
- **Detalle del consolidado.** Pestaña «Documentos (n/5)»:
  - el packing list consolidado se genera en PDF, con cada orden, sus variantes, bultos y peso;
  - la factura de exportación, la guía nacional, la guía aérea o conocimiento de embarque y el certificado de origen se suben (PDF, JPG o PNG, hasta 20 MB), con número y fecha;
  - subir otro reemplaza al anterior.
- **Detalle del consolidado.** Pestaña «Tracking»:
  - línea de tiempo con fecha y nota de cada tramo;
  - formulario con el tramo siguiente, la fecha y una nota;
  - el tracking solo avanza, y se pueden saltar tramos, que quedan con la misma fecha.
- **La salida** (primer avance):
  - exige bultos, peso, transportista y guía;
  - completa la ficha de envío de cada orden (consignatario, destino, vía, transportista, guía y fecha de salida);
  - despacha todo su saldo del Kardex, por talla y color, con el detalle «Salida con el consolidado C-0001».
- **«Entregado al comprador»** (último tramo): cada orden pasa al hito 6 con esa fecha y su anticipo se aplica, como al registrar la entrega en «Embalaje y envío».
- **Avisos:** cada avance avisa a los compradores de sus órdenes («OC-… · exportación: {tramo}»), por la campana, el correo y el push de la app, según sus preferencias.

### Seguimiento de exportación (comprador, web y app Android)
- Una tarjeta por orden despachada o recibida en JCB.
  - Con consolidado: muestra el consolidado, la vía y el destino, y la línea de tiempo con el tramo actual resaltado.
  - Sin consolidado: muestra «Se consolidará cuando llegue a JCB».
  - Si la orden viajó sola: muestra «Envío directo», con vía, transportista y fechas.
- Tarjetas que filtran: Por consolidar, En preparación, En tránsito y Entregadas. Filtros por estado y vía, y búsqueda.
- **El comprador nunca ve las órdenes ni los datos de otros compradores del mismo consolidado, ni sus documentos** (P-55).

### Tramos por vía (Configuración)
- Tarjeta nueva «Tramos de exportación por vía», con una pestaña por vía.
- Cada tramo se agrega, se ordena con flechas y se activa o desactiva.
- «Entregado al comprador» es siempre el último y no se puede usar como nombre.
- Cada vía necesita al menos un tramo activo.
- Los consolidados guardan sus tramos al crearse: un cambio vale para los nuevos.
- Vienen cargados:
  - **Aérea:** Preparación en Lima · Salida del aeropuerto de Lima · Tránsito por tercer país (Panamá) · Llegada a Venezuela.
  - **Marítima:** Preparación en Lima · Embarque en el Callao · Tránsito internacional · Arribo a La Guaira.
  - **Terrestre:** Preparación en Lima · Salida de Lima · Paso de frontera (Tumbes, Cúcuta) · Llegada a Venezuela.

### Embalaje y envío
- Las órdenes de un consolidado muestran «Consolidado C-…».
- Sus fechas de salida y entrega quedan bloqueadas, con la explicación en la ayuda. El backend también lo rechaza: «La orden viaja en el consolidado C-0001: su salida y su entrega se registran en «Consolidación y exportación».»
- Su embalaje se sigue registrando aquí.

### Pendientes anteriores resueltos en esta entrega
- **Tipografía embebida en la app (APP-6):** la fuente Archivo va dentro de la app y ya no se descarga de Google.
- **Restaurar cuentas eliminadas (APP-6):** la Papelera tiene «Compradores» y «Fabricantes». La empresa vuelve con sus usuarios y documentos. Un usuario solo no se restaura mientras su empresa esté eliminada.
- **Publicación:** APP-5 a APP-7 y F2-3 se publicaron en el servidor el 11/12/2026 (ver `docs/DESPLIEGUE.md`).

### Backend
| Archivo | Cambio |
|---|---|
| `database/migrations/2026_12_20_100000_crear_exportacion_f2_4.php` | Tablas `tramos_exportacion`, `consolidados`, `consolidado_orden`, `consolidado_tramos` y `documentos_exportacion`. |
| `database/migrations/2026_12_20_100100_datos_iniciales_f2_4.php` | Tramos de las 3 vías, módulos `exportacion` y `seguimiento`, y sus permisos. |
| `app/Services/ExportacionService.php` | Nuevo: crear, actualizar y eliminar el consolidado, avanzar el tracking (salida y entrega), documentos, packing list y seguimiento del comprador. |
| `app/Http/Controllers/API/ExportacionController.php`, `SeguimientoController.php`, `TramoExportacionController.php` | Rutas `exportacion.*`, `seguimiento.index` y `tramos-exportacion.*`. |
| `app/Models` | `Consolidado`, `ConsolidadoTramo`, `DocumentoExportacion` y `TramoExportacion`. En `Orden`: `consolidados()` y `consolidado()`. En `User`: `motivoNoRestaurable()`. |
| `resources/views/pdf/packing_consolidado.blade.php` | PDF del packing list consolidado. |
| `app/Services/EnvioService.php` y `EnvioController.php` | Bloqueo de salida y entrega para órdenes consolidadas, y su código en la lista. |
| `config/papelera.php` | Secciones «Compradores» y «Fabricantes». |

### Base de datos
- `docs/DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql`, sección 23.
- `docs/ACTUALIZACION_BD_WORKBENCH.sql`, cambio 015.
- El script se probó sobre la base de pruebas vacía:
  - deja 77 tablas, 31 migraciones, 50 módulos, 147 permisos y 12 tramos;
  - corrido dos veces seguidas, no da errores;
  - el esquema de las tablas nuevas es igual al de `php artisan migrate`.

## 2. Diferencias con el prototipo y motivo

| Tema | Prototipo | Sistema | Motivo |
|---|---|---|---|
| Pantallas de JCB | «Consolidación y embalaje» y «Expediente de exportación y transporte», por separado | Un solo módulo con el detalle de cada consolidado en pestañas | Los documentos y el tracking son de un consolidado; se trabaja sobre él. |
| Órdenes elegibles | Desde «Control de calidad» | Recibidas en JCB (etapa 5) | Lo que viaja sale del almacén de JCB; la salida despacha el Kardex. |
| Documentos | Casillas «Cargado / Pendiente» | Archivos reales con número y fecha; packing list generado | P-56. |
| Tramos | 5 fijos con escala en Panamá | Configurables por vía | P-56. |
| Tracking | Elegir cualquier tramo | Solo avanza; la salida y la entrega afectan a las órdenes | Coherencia con el almacén, el envío y el hito 6. |
| Seguimiento móvil | Lista con «14 bultos» fijo | Bultos de la ficha de la orden y envío directo si viajó sola | Datos reales. |

## 3. Verificación

**Pruebas automáticas:**
- Backend, `ExportacionTest` (5 nuevas):
  - **Crear:** destino distinto, orden no recibida, orden ya consolidada, quitar órdenes y eliminar en preparación.
  - **Salida y entrega:**
    - la salida exige los datos de carga y no admite fechas futuras;
    - completa la ficha y despacha el saldo, y avisa al comprador;
    - después, el tracking no retrocede y el consolidado no se elimina;
    - la ficha de envío no registra la entrega por su cuenta;
    - el salto a la entrega registra los tramos intermedios y el hito 6.
  - **Seguimiento:** el comprador ve solo sus órdenes, sin el nombre del otro comprador; aparecen la orden sin consolidar y la de envío directo; el comprador no entra a `/exportacion`.
  - **Documentos:** packing list en PDF, subida y lectura del certificado, archivo inválido rechazado; Almacén («Ver») consulta pero no avanza el tracking.
  - **Tramos:** agregar, nombre reservado, duplicado, ordenar, y al menos uno activo por vía.
- Backend: `EliminarCuentaTest::test_la_cuenta_eliminada_se_restaura_desde_la_papelera`.
- Suite completa del backend: 122 de 122.
- App (`flutter test`): 67 de 67, con 1 nueva. Muestra el tramo actual resaltado, la orden sin consolidar y el envío directo, y filtra con las tarjetas.
- `flutter analyze` sin observaciones. Web: `vite build` correcto.

**Con datos reales en local** (capturas en `docs/capturas/f2-4`):

| Captura | Qué muestra |
|---|---|
| `01_crear_consolidado.jpg` | Crear consolidado: vía Aérea, destino Caracas y la orden OC-2612-004 marcada. |
| `02_consolidado_creado.jpg` | C-0001 creado, «En preparación», 1/5 documentos (el packing list). |
| `03_tracking_salida.jpg` | Tracking con el aviso de lo que hace la salida. |
| `04_en_transito.jpg` | C-0001 «En tránsito» en «Salida del aeropuerto de Lima», con la nota. |
| `05_app_seguimiento.png` | App Android del comprador: OC-2612-004 con su línea de tiempo, OC-2612-002 con «Envío directo» y OC-2612-001 entregada. |

En la base, OC-2612-004 quedó con saldo 0 en el almacén, la ficha de envío completa (Aérea, Copa Airlines Cargo, guía 230-55501234) y un aviso para cada usuario del comprador. La consola del navegador quedó sin errores.

**Corregido durante las pruebas:** las órdenes entregadas antes de F2-4 aparecían como «Aún no consolidada… se consolidará». Ahora el seguimiento calcula el estado de cada orden y muestra el envío directo, o solo su etapa.

**Datos de prueba que quedan en la base local:**
- Consolidado C-0001 (Aérea a Caracas) con OC-2612-004, en el tramo «Salida del aeropuerto de Lima».
- La salida de almacén de OC-2612-004 y su ficha de envío.
- Los usuarios temporales se borraron.

**No se pudo comprobar en pantalla:**
- subir documentos;
- el avance hasta «Entregado al comprador»;
- la tarjeta de tramos en Configuración.

Las tres cosas están cubiertas por las pruebas automáticas.
