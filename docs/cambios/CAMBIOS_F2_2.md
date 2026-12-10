# F2-2 · Pagos al fabricante y trading

Fecha: 08/12/2026. Verificado en local (MySQL 8.0 en Docker, PHP embebido, `npm run dev`). Publicado en el servidor de desarrollo.

Decisiones aplicadas de `docs/analisis/ANALISIS_FASE2.md`:
- **P-51:** saldo del fabricante con ajustes y pagos parciales.
- **P-52:** factura de exportación con número y PDF, sin SUNAT.
- **P-47:** nadie aprueba lo que solicitó.
- **Flujos 3.2 y 3.3:** pago con aprobaciones y cadena de trading.

## 1. Qué se construyó

### Pagos al fabricante con aprobación (flujo 3.2)
- **Saldo del fabricante:** se calcula como valor de la mercadería ± ajustes aprobados − pagos, sin negativos.
  - Una orden cancelada no tiene saldo.
  - JCB paga el valor completo en ambas modalidades (P-02, ratificado en P-51).
- **Cada pago nace como solicitud** (`SP-0001`), con concepto «Adelanto al taller» o «Saldo», importe y una nota opcional.
  - Una solicitud no puede superar lo que aún se puede pedir: el saldo menos lo ya solicitado o aprobado y sin pagar.
  - Así se admiten pagos parciales sin pagar de más.
- **Aprobar o rechazar** exige el nivel «Aprobar» en «Pagos y registro económico».
  - Nadie decide lo que solicitó.
  - El rechazo pide un motivo, que recibe quien la solicitó.
  - Una solicitud aprobada todavía se puede rechazar, para liberar ese monto.
- **Registrar el pago:** solo se paga una solicitud aprobada, por el monto aprobado, con fecha, número de operación y comprobante opcional.
  - El fabricante recibe el aviso.
- **Permisos:** Finanzas recibe «Aprobar» en Pagos, solo al migrar; después se cambia en Equipo y permisos. Compras sigue con «Editar»: solicita, pero no aprueba.
- **Pantalla:**
  - **Tarjetas que filtran:** Por aprobar, Aprobado por pagar, Saldo por pagar y Pagado.
  - **Bandeja «Pendientes de aprobar o pagar»:** reúne las solicitudes y los ajustes de todas las órdenes, con los botones de cada uno.
  - **Ventana de cada orden:**
    - un resumen con valor, ajustes, total, pagado, saldo y lo que aún se puede solicitar;
    - las pestañas «Solicitudes y pagos», «Ajustes» y «Documentos».

### Ajustes al saldo (P-51)
- **Qué es un ajuste** (`AJ-0001`): suma al fabricante (a su favor) o le descuenta.
  - Motivo: diferencia de cantidad, calidad, devolución, penalidad u otro.
  - Lleva un detalle, que el fabricante ve.
  - Puede vincularse a un reclamo de la misma orden (origen «Reclamo»).
- **Aprobación:** el ajuste cuenta solo cuando lo aprueba alguien con «Aprobar» que no lo propuso.
  - No se aprueba si lo pagado más lo ya solicitado superaría lo que se le debe al fabricante. El mensaje pide rechazar antes las solicitudes que sobren.
- **Origen «Inspección»:** queda reservado para F2-3, que sugerirá ajustes desde la inspección.

### Cancelación de órdenes
- Al aprobar la cancelación (P-58), las solicitudes y los ajustes pendientes de esa orden se rechazan solos, con el motivo «La orden se canceló.».

### Compras y trading, modalidad B (flujo 3.3)
- **Módulo nuevo:** «Compras y trading».
  - Lista las órdenes B con anticipo confirmado.
  - Muestra costo (lo que se le debe al fabricante), venta (total del comprador), margen y dueño de la mercadería.
  - Muestra el avance de la cadena.
- **Los 5 pasos de la cadena:**

| Paso | Cómo se cumple |
|---|---|
| 1. Orden de compra nacional | Botón «Emitir»: genera `ON-0001` por el valor de la mercadería. |
| 2. Pago al proveedor | Se cumple solo cuando el saldo del fabricante llega a cero, por el flujo de pagos con aprobación. |
| 3. Propiedad de JCB | Exige el pago completo y la factura del fabricante a JCB (número y archivo). Desde aquí el dueño es JCB. |
| 4. Ingreso a inventario | Exige que la orden esté «Recibido en JCB». El Kardex por variante llega en F2-3. |
| 5. Factura de exportación | Número y PDF de la factura que JCB emite en su facturador (P-52). |

- **Registro de cada paso:** guarda quién lo hizo y la fecha. Los documentos se descargan desde la ventana de la cadena.
- **Permisos:**
  - Administrador y Gerencia: «Aprobar».
  - Compras, Finanzas y Exportaciones: «Editar».
  - Almacén: «Ver».

### Mis pagos y saldos (fabricante)
- **Módulo nuevo:** muestra, por orden, el valor de la mercadería, los ajustes aprobados, lo cobrado, lo que falta cobrar y el estado: Por pagar, Solicitado, Aprobado (pago en camino), Pagado o Cancelada.
- **Tarjetas que filtran:** Por cobrar, Pago en camino, Cobrado y Ajustes.
- **Detalle de cada orden:**
  - los pagos recibidos, con su comprobante;
  - los ajustes aplicados, con su motivo.
- **Modalidad B:** el fabricante ve también el número de la orden de compra de JCB.

### Autoayuda
- **Pagos:** se reescribió su ayuda: solicitar, aprobar, registrar pagos y proponer ajustes.
- **Módulos nuevos:** «Compras y trading» y «Mis pagos y saldos» tienen su propia ayuda.

## 2. Diferencias con el prototipo y motivo
- **Comisión en el saldo:** el prototipo resta la comisión del saldo del fabricante. Aquí no se resta, porque JCB paga el valor completo (P-51).
- **Estados de pago:** el prototipo muestra un único estado por orden (Por pagar → Solicitado → Aprobado → Pagado).
  - Aquí cada solicitud tiene su estado, porque una orden puede tener varios pagos parciales.
  - El fabricante ve un estado resumido por orden.
- **Paso 2 de trading:** en el prototipo se marca a mano. Aquí se cumple solo con los pagos, para que la cadena y el registro económico no se contradigan.

## 3. Verificación
- **Backend:** 100 de 100 pruebas, 1231 comprobaciones.
  - `PagosTradingTest` (nuevo) cubre:
    - nadie aprueba lo que solicitó, y «Editar» no alcanza para aprobar;
    - el rechazo pide motivo y libera el monto;
    - los ajustes cambian el saldo y no se aprueban si dejarían pagado de más;
    - el ajuste vinculado a un reclamo de otra orden se rechaza;
    - la cadena completa de trading, con sus bloqueos y la factura de exportación solo en PDF;
    - los permisos de Almacén y del fabricante.
  - Se adaptaron `LogisticaFinanzasTest` (el pago ahora pasa por la solicitud) y `ControlInternoPostventaTest`, que comprueba que la cancelación rechaza la solicitud pendiente.
- **SQL:** la sección 20 de `docs/DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql` se ejecutó sobre la base local ya migrada, sin errores. Su verificación dio 3 tablas, 2 módulos, 7 permisos y Finanzas con «aprobar».
- **Navegador local**, con usuarios temporales de Compras, Finanzas y fabricante:
  - Compras solicitó un adelanto de US$ 1,000 y propuso un descuento de US$ 66.
  - Finanzas vio ambos en la bandeja (y los avisos en la campana) y los aprobó. Después registró el pago.
  - Finanzas pidió el saldo de US$ 1,700 y no pudo aprobar su propia solicitud. La aprobó el administrador.
  - En «Compras y trading»: se emitió la orden nacional, el paso 2 apareció cumplido y se confirmaron la propiedad y el ingreso a inventario. La factura del fabricante se descargó (respuesta 200).
  - El fabricante vio en «Mis pagos y saldos» lo cobrado, el ajuste y el número de la orden de compra de JCB.
  - Sin errores nuevos en la consola.
- **Frontend:** el build compila. oxlint baja de 14 a 12 avisos (se fueron los de la pantalla anterior de pagos).

**No se pudo comprobar en el navegador:**
- **Subida de archivos:** la herramienta del navegador no adjunta archivos. La factura del fabricante se cargó con un script y la factura de exportación quedó sin registrar en la base local. La subida y sus validaciones están cubiertas por las pruebas del backend.
- **Ventana del documento:** el panel del navegador bloquea las ventanas que abre una herramienta. Por eso solo se comprobó que la descarga responde 200.

## 4. Datos de prueba que quedaron en la base local
- OC-2612-001 (modalidad B) quedó con:
  - las solicitudes SP-0001 y SP-0002, pagadas;
  - el ajuste AJ-0001 (− US$ 66), aprobado;
  - la orden nacional ON-0001, con la factura F001-000123 y los pasos 1 a 4 cumplidos.
- Los usuarios temporales se borraron; sus registros quedan sin autor.

## 5. Base de datos
- **Tablas nuevas:** `solicitudes_pago_fabricante`, `ajustes_fabricante` y `ordenes_compra_nacionales`.
- **Módulos nuevos:** `trading` y `mis_pagos`, con sus permisos.
- **Migraciones:**
  - `2026_12_17_100000_crear_pagos_fabricante_trading`
  - `2026_12_17_100100_datos_iniciales_f2_2`
  - Ambas son repetibles.
- **SQL documentado:** sección 20, con su verificación y su reversión.

## 6. Pendiente de esta entrega
- **Factura de exportación para el comprador:** el comprador todavía no la ve ni la descarga desde su orden. Se puede agregar al expediente de la orden.
- **Valor del inventario:** el ingreso a inventario solo registra el paso. El valor del inventario de JCB llega con el Kardex de F2-3 (P-54).

## 7. Capturas
`docs/capturas/f2-2/`:
- `01_solicitud_de_pago.jpg`: Compras pide un adelanto; el formulario propone el saldo restante.
- `02_bandeja_por_aprobar.jpg`: Finanzas ve la solicitud y el ajuste por aprobar.
- `03_pago_registrado.jpg`: pago registrado; el saldo baja con el ajuste aprobado.
- `04_cadena_trading.jpg`: cadena de OC-2612-001 con los pasos 1 a 4 cumplidos.
- `05_mis_pagos_fabricante.jpg`: vista del fabricante.

## 8. Corrección posterior: acciones simultáneas sobre una solicitud (09/12/2026)

Hallado en la revisión de seguridad de F2-2. Registrar el pago, aprobar y rechazar comprobaban el estado de la solicitud antes de bloquearla. Dos acciones al mismo tiempo podían:
- registrar dos pagos de la misma solicitud;
- dejar «Rechazado» una solicitud ya pagada, con su pago guardado;
- aprobar una solicitud que otra persona acababa de rechazar.

Cambio en `PagoFabricanteService`: las tres acciones bloquean primero la orden y luego la solicitud, y vuelven a comprobar el estado dentro de la transacción. La segunda acción recibe el aviso de siempre («Solo se paga una solicitud aprobada.» o «Ya se decidió: está «…».») y no cambia nada.

Sin cambios en la base de datos ni en el frontend. Pruebas: 100 de 100 (1231 comprobaciones).
