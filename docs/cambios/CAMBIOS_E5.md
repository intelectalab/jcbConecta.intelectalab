# E5 · Documento de cambios

Fecha: 07/12/2026. Verificado en local (MySQL 8.0 en Docker, PHP embebido, `npm run dev`).

## 1. Revisión de pantallas contra el prototipo

| Pantalla | Igual al prototipo | Diferencias y motivo |
|---|---|---|
| Almacén | KPI Unidades en almacén, Órdenes con mercadería, Movimientos (ingresos · salidas); Saldo por orden (Orden, Producto, Ubicación, Ingresado, Despachado, Saldo, Registrar salida / Despachada); Movimientos recientes (N.º, Fecha, Orden, Tipo, Ubicación, Unidades, Detalle); Registrar ingreso (orden, unidades, ubicación, observación); Salida a despacho (unidades, detalle) hacia "Zona de despacho". | El primer ingreso lo crea la recepción (P-18), y "Registrar ingreso" solo acepta órdenes ya recibidas. La salida exige la ficha de envío (P-20). |
| Recepción y logística | Igual a E4. | Se agregan "Unidades recibidas" y "Ubicación en almacén" (P-18). |
| Embalaje y envío | Tabla (Orden, Destino, Vía, Transportista · guía, Bultos / kg, Salida, Estado) y ficha con Embalaje (bultos, peso, dimensiones, observaciones / foto) y Ficha de envío (consignatario, destino, ruta, modalidad, transportista, guía, fechas). | La foto es un archivo real, protegido. La fecha de entrega registra «Entregado al comprador» (P-20), y para salir se exige la ficha completa. Se agrega la columna Etapa. Con la entrega, la ficha queda cerrada. |
| Pagos y registro económico | KPI Pagado a fabricantes, Órdenes en trading (B), Órdenes en intermediación (A); tabla por orden (valor, comisión / margen, pagado, saldo, Ver / pagar); modal con modalidad, saldo, documentos exigidos por modalidad, pagos registrados y Registrar pago (importe, comprobante, concepto). | El valor a pagar es el de la mercadería (P-02); el prototipo usaba el total. Se agregan la fecha del pago y el archivo del comprobante. Se quita la insignia "Aprobado por finanzas": la aprobación de pagos es de la Fase 2. |
| Estado de cuenta | KPI Anticipos confirmados, Órdenes, Saldo por pagar; tabla Fecha, Concepto, Estado, Cargo, Abono, Saldo; Exportar e Imprimir. | Solo suman los anticipos Confirmado, Comprometido o Aplicado; los demás se listan con "No suma al saldo". El estado de cada orden es su etapa, porque "Facturada" no existía (P-16). Se agrega el pago del saldo como abono. Exporta a Excel e imprime en PDF. |
| Mis proveedores | Tarjeta por fabricante (plan, rubro, calificación, órdenes, total), órdenes con Recomprar, Escribir. | Recomprar pide confirmación y copia también las tallas y el Incoterm. Respeta el límite del plan y el pedido mínimo. |
| Mis clientes | Cliente, Ciudad, Órdenes, Valor, Última orden. | El valor es el de la mercadería del fabricante, no el total del comprador (P-34). |
| Documentos | Packing list, Factura comercial y Guía de remisión desde "Despachado desde Gamarra". | Cada parte ve solo los suyos. El fabricante ve la guía; el comprador ve el packing list y la factura. La factura es informativa (5.7). |

## 2. Capturas (datos reales: OC-2612-002, recompra de OC-2612-001)

| Captura | Qué muestra |
|---|---|
| ![](../capturas/e5/01-mis-proveedores.jpg) | Mis proveedores con calificación 5.0 y la orden para recomprar. |
| ![](../capturas/e5/02-recomprar.jpg) | Confirmación de recompra. |
| ![](../capturas/e5/03-cotizacion-recompra.jpg) | CT-0002 creada con la misma cantidad (2 / 20 del plan). |
| ![](../capturas/e5/04-recepcion-con-ingreso.jpg) | Recepción con unidades y ubicación. |
| ![](../capturas/e5/05-almacen-ingreso.jpg) | Almacén: MV-0001 ingreso de 600 u. en A-01. |
| ![](../capturas/e5/06-salida-sin-envio.jpg) | La salida se rechaza sin ficha de envío. |
| ![](../capturas/e5/07-ficha-embalaje.jpg) | Ficha de embalaje y envío con foto. |
| ![](../capturas/e5/08-envio-embalada.jpg) | Estado "Embalada". |
| ![](../capturas/e5/09-almacen-salida.jpg) | MV-0002 salida de 600 u. a la zona de despacho; saldo 0. |
| ![](../capturas/e5/10-envio-fechas.jpg) | Fechas de salida y entrega. |
| ![](../capturas/e5/11-envio-entregada.jpg) | Envío "Entregada"; la orden pasa a "Entregado al comprador". |
| ![](../capturas/e5/12-pagos-lista.jpg) | Pagos y registro económico antes de pagar. |
| ![](../capturas/e5/13-registrar-pago.jpg) | Registro de pago con documentos exigidos (modalidad A). |
| ![](../capturas/e5/14-pagos-completo.jpg) | Dos pagos; valor pagado por completo. |
| ![](../capturas/e5/15-pagos-indicadores.jpg) | Indicadores: pagado US$ 2,760.00, saldo por pagar US$ 2,766.00. |
| ![](../capturas/e5/16-estado-cuenta-saldo-a-favor.jpg) | Estado de cuenta con un anticipo confirmado sin orden (saldo a favor). |
| ![](../capturas/e5/17-estado-cuenta.jpg) | Tras el reembolso: el anticipo no suma y queda el saldo de OC-2612-002 (US$ 877.68). |
| ![](../capturas/e5/18-mis-clientes.jpg) | Mis clientes del fabricante (US$ 5,526.00). |
| ![](../capturas/e5/19-pdf-packing-list.png) | Packing list (10 bultos de la ficha). |
| ![](../capturas/e5/20-pdf-factura-comercial.png) | Factura comercial informativa (modalidad A con comisión). |
| ![](../capturas/e5/21-pdf-guia-remision.png) | Guía de remisión Gamarra. |
| ![](../capturas/e5/22-pdf-estado-cuenta.png) | Estado de cuenta en PDF. |

## 3. Verificación

**Pruebas automáticas**: 72 de 72 correctas. Las 6 nuevas (`LogisticaFinanzasTest`) cubren:
- almacén: el ingreso exige la recepción; no se reciben más unidades que las pedidas; no se ingresa en la zona de despacho; la salida exige ficha de envío y no supera el saldo; indicadores;
- envío: desde control de calidad; la salida exige la mercadería en JCB y la ficha completa; la entrega exige el saldo despachado, no admite fecha futura, marca el hito 6 y cierra la ficha; foto protegida;
- pagos al fabricante: desde el anticipo confirmado, sin superar el valor; comprobante; aviso al fabricante; el fabricante no accede;
- estado de cuenta: solo suman los anticipos válidos y el pago del saldo; otro comprador no ve nada; PDF;
- recompra (misma cantidad y orden de origen), Mis clientes y orden ajena (404);
- documentos de despacho por parte (403 para lo que no corresponde).

El flujo de E4 se ajustó: la entrega ahora pasa por la ficha de envío.

**En el navegador**:
- el comprador recompra desde Mis proveedores;
- la cotización se respondió y llevó hasta "Despachado desde Gamarra" por la API (pasos ya verificados en E3 y E4);
- JCB registra la recepción con ingreso, intenta la salida sin envío (rechazada), arma la ficha con foto, despacha, registra salida y entrega, y paga al fabricante en dos partes;
- el comprador revisa el estado de cuenta antes y después de un reembolso;
- el fabricante revisa Mis clientes.

**PDF**: Packing list, Factura comercial, Guía de remisión y Estado de cuenta descargados con la sesión de cada parte; el fabricante recibe 403 en la factura y el packing list.

**SQL**: secciones 13 y 14 en una base temporal copiada de desarrollo (sin lo de E5), dos veces sin duplicar. Resultado: 37 módulos, 100 permisos, 6 ubicaciones y la columna de recompra.

## 4. Lo que no se pudo comprobar
- La descarga del Excel del estado de cuenta y la apertura de PDF en otra pestaña: el panel de pruebas no muestra descargas. La API entrega los archivos y se revisó su contenido.
- En el navegador, el pago que supera el saldo: el formulario no deja escribir más que el saldo, y la regla de la API está cubierta por pruebas.
- Los correos de aviso: siguen en el log por falta de SMTP.
- La vista en celular.

## 5. Hallazgos
**Error encontrado (pendiente de tu aprobación para corregirlo):**
- **E6 · Anticipo para una orden que no corresponde.**
  - Dónde: `POST /api/anticipos` (`AnticipoService::registrar`).
  - Qué pasa: la API acepta un anticipo con una orden ya entregada o que ya tiene anticipo. La pantalla no lo permite (solo lista órdenes pendientes), pero una llamada directa sí.
  - Qué se vio: al preparar los datos de prueba se creó AN-0002 apuntando a OC-2612-001, ya entregada. JCB lo confirmó y quedó como saldo a favor, hasta que se reembolsó.
  - Corrección propuesta: aplicar a la orden indicada la misma regla que para vincular (del comprador, sin anticipo, sin iniciar y sin otro anticipo por verificar).

**Corregido durante la construcción:**
- "Saldo a favor" en el estado de cuenta: antes el saldo por pagar mostraba 0 sin explicar el excedente.
- Una orden ya entregada ya no puede abrir una ficha de envío.
- El campo de archivo del pago quedaba con el nombre del archivo anterior después de registrar.
- En Almacén, una orden sin ingresos ya no aparece como "Despachada".

**Datos anteriores a E5:** OC-2612-001 se recibió y entregó con las reglas de E4, sin ingreso al almacén ni ficha de envío. Aparece en Almacén como "Sin ingreso registrado" y en Envíos como "Sin datos". En producción no hay órdenes previas.

**Entorno:** Docker Desktop estaba detenido al retomar (MySQL no respondía); se inició y el contenedor volvió con sus datos.
