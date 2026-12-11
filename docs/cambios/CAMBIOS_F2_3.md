# F2-3 · Almacén: inspección, Kardex, ajustes y reversos

Fecha: 11/12/2026. Verificado en local (MySQL 8.0 en Docker, PHP embebido, `npm run dev`). **No publicado en el servidor.**

Decisiones aplicadas de `docs/analisis/ANALISIS_FASE2.md`:
- **P-53 Inspección:** puntos de control configurables. Una diferencia o un punto no conforme sugiere un ajuste al fabricante y abre un caso; ADM confirma.
- **P-54 Kardex:** por variante (talla y color), en unidades, con lote = recepción y pedido = orden. Valor en dinero solo para la mercadería de JCB (modalidad B).
- **P-47:** ajustes y reversos con nivel «Aprobar»; nadie aprueba lo que pidió.
- **Flujo 3.4:** recepción e inspección → Kardex → ajustes y reversos sin borrar movimientos.

## 1. Qué se construyó

### Recepción con inspección (P-53)
La pantalla pasa a llamarse **«Recepción e inspección»**, como en el prototipo. La ventana «Registrar recepción e inspección» reúne en una sola acción:
- fecha, **responsable** (yo u otra persona de recepción o almacén), bultos, peso y ubicación;
- **cantidad recibida por talla y color**: cada variante pedida viene con su cantidad y se corrige la que llegó;
- **control de calidad**: cada punto de control activo, marcado como conforme. Si se desmarca, pide describir qué no es conforme;
- un **resultado calculado en la ventana** («Conforme» o «Con observaciones»), con lo que va a pasar al registrar.

El estado ya no se elige a mano. Queda «Con observaciones» si faltan unidades o algún punto no es conforme. Con observaciones:
- se abre un **reclamo de JCB** en la orden (`RC-…`), con el detalle de la inspección. Se avisa a las dos partes y al área de casos;
- si faltan unidades, se **propone un ajuste al saldo del fabricante** (`AJ-…`, origen «Inspección»): unidades faltantes × precio de compra. Lo aprueba Finanzas en «Pagos y registro económico», como cualquier ajuste (F2-2).

La tabla muestra en la columna «Recepción e inspección»: el lote, las unidades recibidas y las que faltan, el responsable, los puntos no conformes, el enlace al reclamo y el ajuste con su estado.

### Puntos de control configurables (P-53)
- Nueva tarjeta en **Configuración**: «Puntos de control de la inspección».
  - Se agregan (nombre y qué se revisa), se ordenan con flechas y se activan o desactivan.
  - No se borran: cada inspección guarda el nombre que tenía el punto. Debe quedar al menos uno activo.
- Vienen cargados los cuatro del prototipo: Costuras, Tallas, Etiquetas y Empaque.

### Kardex por variante y lote (P-54)
La pantalla pasa a llamarse **«Almacén e inventario»** y se organiza en pestañas: «Saldo por orden», «Kardex», «Por aprobar (n)» y «Movimientos recientes».
- **Lote:** cada recepción crea un lote (`LT-0001`). Las recepciones anteriores recibieron el suyo al migrar.
- **Kardex:** una fila por pedido y talla/color, con lote, ingresos, salidas y saldo.
  - Filtros por producto, pedido y saldo, más la búsqueda.
  - «Ver Kardex» muestra cada movimiento con su cantidad (+/−), el saldo acumulado, quién lo pidió y quién lo aprobó.
- **Valor JCB:** solo para la mercadería de JCB (modalidad B desde «Propiedad de JCB»), a precio de compra al fabricante. En la modalidad A no se valoriza.
- **Ingreso adicional y salida a despacho:** por talla y color.
  - El ingreso propone lo que falta por ingresar.
  - La salida propone todo el saldo y no supera el saldo de cada variante.

### Ajustes y reversos con aprobación (P-47)
- **Ajuste de inventario (requiere autorización):** cantidad (+ entrada / − salida) y motivo. Queda «Por aprobar» y no cuenta en el saldo hasta que se aprueba.
- **Revertir:** en cualquier movimiento aplicado. Crea el movimiento inverso, que también espera la aprobación.
  - Al aprobarse, el original queda «Revertido» (atenuado).
  - Un reverso no se revierte, y no puede haber dos reversos del mismo movimiento.
- **Aprobar o rechazar:** exige el nivel «Aprobar» en Almacén (hoy lo tienen Administrador y Gerencia; Almacén tiene «Editar») y nadie decide lo que pidió.
  - El rechazo pide un motivo.
  - Quien lo pidió recibe el aviso.
  - Al aprobar se vuelve a comprobar que el saldo no quede negativo.
- **Ningún movimiento se borra.**

### Menú
«Recepción y logística» pasa a «Recepción e inspección», y «Almacén» a «Almacén e inventario», como en el prototipo.

### Backend
| Archivo | Cambio |
|---|---|
| `database/migrations/2026_12_19_100000_crear_almacen_f2_3.php` | Tablas `puntos_control`, `inspecciones` e `inspeccion_puntos`. `recepciones.lote`. `almacen_movimientos` con variante, lote, signo, estado, motivo, reverso y decisión. |
| `database/migrations/2026_12_19_100100_datos_iniciales_f2_3.php` | Los 4 puntos de control, lotes de las recepciones anteriores y nombres del menú. |
| `app/Services/InspeccionService.php` | Nuevo: recepción + inspección + ingreso + reclamo + ajuste en una transacción. |
| `app/Services/AlmacenService.php` | Kardex por variante, ingresos y salidas por variante, ajustes, reversos, aprobación y rechazo. |
| `app/Services/CasoService.php` | `abrirPorInspeccion`: reclamo que abre JCB desde la inspección. |
| `app/Services/OrdenService.php` | La recepción crea el lote; la inspección se hace dentro de la misma transacción. |
| `app/Http/Controllers/API/RecepcionController.php`, `AlmacenController.php`, `PuntoControlController.php` | Rutas nuevas: `almacen.ajuste`, `almacen.revertir`, `almacen.aprobar`, `almacen.rechazar` y `puntos-control.*`. `almacen.aprobar` y `almacen.rechazar` exigen «Aprobar» (`config/niveles_rutas.php`). |
| `app/Models` | `PuntoControl`, `Inspeccion`, `InspeccionPunto`; `AlmacenMovimiento` y `Recepcion` ampliados. El saldo cuenta solo los movimientos aplicados. |

**Cambio en la API de recepción:** `POST /api/recepcion/{id}` ya no recibe `estado` (se calcula).
- Recibe `variantes` (o `unidades` si la orden no tiene tallas ni colores), `puntos` y `responsable_id`.
- La app móvil no usa esta ruta, así que no le afecta.

### Base de datos
- `docs/DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql`, sección 22.
- `docs/ACTUALIZACION_BD_WORKBENCH.sql`, cambio 014.
- El script repetible se probó sobre la base de pruebas vacía:
  - deja 72 tablas y 29 migraciones;
  - corrido dos veces seguidas, no da errores;
  - su esquema coincide con el de `php artisan migrate` (solo cambia el orden de un índice).

## 2. Diferencias con el prototipo y motivo

| Tema | Prototipo | Sistema | Motivo |
|---|---|---|---|
| Inspección | Pantalla aparte | Dentro de «Registrar recepción» | La recepción y la inspección ocurren juntas y la inspección define el estado. |
| Puntos de control | 4 fijos | Configurables en Configuración | P-53. |
| Responsable | Lista fija de nombres | Personal con acceso a Recepción o Almacén | Usuarios reales. |
| Kardex | Pestañas por SKU, sin lote ni talla | Filas por pedido, talla, color y lote, con filtros | P-54 y regla de filtros de cada pantalla. |
| Ajuste «autorizado» | Se aplica al registrarlo | Queda «Por aprobar» hasta que otra persona lo aprueba | P-47. |
| Reverso | Se aplica al momento | Espera la aprobación | P-47 («ajustes y reversos piden motivo y nivel Aprobar»). |
| Diferencia y no conformes | Solo quedan como observación | Además abren un reclamo y proponen un ajuste al fabricante | P-53. |

## 3. Verificación

**Pruebas automáticas (backend):**
- `AlmacenKardexTest`, 5 nuevas.
  - **Recepción conforme:** crea el lote y el ingreso por variante, sin reclamo. Con varias variantes, el total solo no basta.
  - **Inspección con observaciones:**
    - exige el resultado de cada punto y una nota si no es conforme;
    - no acepta más unidades que las pedidas;
    - propone un ajuste de −US$ 50 (10 u. × US$ 5) y abre el reclamo con el detalle.
  - **Ajustes y reversos:**
    - el ajuste queda por aprobar sin tocar el saldo;
    - Almacén («Editar») no aprueba, y nadie aprueba lo que pidió;
    - no se admite un segundo reverso ni el reverso de un reverso;
    - un reverso rechazado se puede volver a pedir;
    - al aprobar, el saldo y la marca de revertido quedan bien.
  - **Salida y valor:** la salida va por variante y no supera su saldo; el valor JCB solo aparece en la modalidad B con «Propiedad de JCB».
  - **Puntos de control:** se agregan sin duplicar el nombre, se ordenan y queda al menos uno activo. La inspección pide solo los activos, y Almacén no entra a Configuración.
- Se adaptaron las pruebas de recepción existentes (`OrdenesTest`, `LogisticaFinanzasTest`): ahora envían los puntos de control.
- Suite completa (`php artisan test`, con la base de pruebas rehecha por las migraciones): 115 de 116.
  - La que falló es `AccesoTest::test_limite_de_intentos_bloquea_el_ingreso`. Esperaba «60 segundos» y recibió «59», porque entre los intentos pasó un segundo del reloj.
  - Sola pasa (3 de 3). Ya existía antes de esta entrega y no toca almacén.
  - **E36, corregido:** la prueba ahora fija el reloj (`freezeTime`), así el tiempo de espera es siempre 60 s. `AccesoTest`: 11 de 11.

**En la web, contra el backend local, con un usuario de Almacén y un administrador temporales** (capturas en `docs/capturas/f2-3`):

| Captura | Qué muestra |
|---|---|
| `01_inspeccion_resultado.jpg` | Inspección de OC-2612-004 (130 u. en 3 variantes): Blanco · S con 38 de 40 y Etiquetas no conforme. El resultado «Con observaciones» aparece antes de registrar. |
| `02_recepcion_con_observaciones.jpg` | Lote LT-0003, «faltan 2», reclamo RC-0003 y ajuste AJ-0002 de −US$ 10.40 propuesto. |
| `03_kardex_por_variante.jpg` | Kardex con una fila por talla, color y lote. |
| `04_ajuste_de_inventario.jpg` | Ajuste de −1 u. con motivo. |
| `05_por_aprobar_quien_pidio.jpg` | Quien lo pidió ve «(tú: otra persona debe aprobarlo)», sin botones. |
| `06_por_aprobar_aprobador.jpg` | El administrador ve «Aprobar» y «Rechazar». |
| `07_kardex_de_la_variante.jpg` | Después de aprobar: saldo 37, con quién pidió y quién aprobó. |
| `08_puntos_de_control.jpg` | Tarjeta de Configuración con los 4 puntos. |

**Corregido durante las pruebas:**
- La lista de responsables mostraba al propio usuario dos veces («Yo» y su nombre).
- Las filas del Kardex no tenían clave única en la tabla (aviso en la consola).
- Los comentarios de cuatro columnas con llave foránea no llegaban a la base: el comentario debe ir antes de `constrained()`. Se corrigió la migración y se aplicaron en la base local.

**Datos de prueba que quedan en la base local:**
- OC-2612-004 pasó de «Producción iniciada» a «Recibido en JCB»:
  - hitos 3 y 4 por la API con el fabricante de prueba;
  - recepción LT-0003 «Con observaciones»: 128 de 130 u. y Etiquetas no conforme.
- El reclamo RC-0003 y el ajuste AJ-0002 (−US$ 10.40, «Solicitado»).
- El ajuste de inventario MV-0006 (−1 u. en Blanco · S, aprobado).
- Los usuarios temporales se borraron, así que esos registros quedan sin autor.

**No se pudo comprobar:** el reverso desde la pantalla, con un aprobador real (está cubierto por las pruebas automáticas), y el servidor de desarrollo (no se publicó).

## 4. Pendiente
- Publicar backend y web en el servidor, con `php artisan migrate` y `php artisan cache:clear`. Esto incluye APP-5 a APP-7 y F2-3.
- Revisar el aviso «Some chunks are larger than 500 kB» de la compilación web (ya existía antes de esta entrega).
