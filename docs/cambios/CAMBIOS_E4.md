# E4 · Documento de cambios

Fecha: 07/12/2026. Verificado en local (MySQL 8.0 en Docker, PHP embebido, `npm run dev`).

## 1. Revisión de pantallas contra el prototipo

| Pantalla | Igual al prototipo | Diferencias y motivo |
|---|---|---|
| Órdenes / Mis órdenes | KPI Valor en curso, Atrasadas, Entregadas, Con incidencia; Tabla con búsqueda, vistas, orden por columna, paginación de 8 y exportar; Tablero por etapa; columnas Orden, Comprador, Fabricante, Producto, Cant., Total, Mod., Avance, Entrega prom., Riesgo. | "Atrasadas" cuenta más de 3 días de atraso y no incluye las órdenes sin anticipo (P-22). El fabricante ve "Valor" (su mercadería) en lugar del total del comprador (P-34). La etapa 0 se llama "Pendiente de anticipo" (P-12). |
| Expediente 360° | Cabecera con Valor, Modalidad, Etapa, Entrega prometida y Riesgo; botones Órdenes, Chat y Marcar hito; pestañas Resumen, Costeo, Producción, Documentos, Pagos, Términos y Auditoría. | Costeo y Auditoría solo para JCB; Pagos no se muestra al fabricante (P-34). Se recuperan funciones que el prototipo había perdido: resolver incidencia, calificar, registrar anticipo prellenado, datos de recepción y documentos (P-33). Aviso cuando falta la aceptación de términos. |
| Resumen | Producto, Partes (contacto protegido, calificación del fabricante), Modalidad bloqueada, Riesgo y plazos, Incidencias. | Se agregan Recepción en JCB y Calificación del fabricante (P-33). El fabricante puede responder incidencias (P-29). |
| Costeo | Mercadería, comisión o margen JCB, total, flete, seguro, costo puesto en destino, costo unitario, distribución y resultado JCB. | Flete y seguro se suman solo si el Incoterm los incluye (P-23); los parámetros salen de Configuración. |
| Producción | Plan de hitos (responsable, plan, real, desvío, estado) y evidencias. | Las evidencias son archivos reales del fabricante (fotos, video o informe PDF), no imágenes de ejemplo. |
| Documentos | Proforma, Orden de compra, Acta de recepción, con Ver / PDF. | Se agregan Comprobante de anticipo, Fotos y video de producción, Informe de control de calidad y Constancia de entrega (P-33). Packing list, Factura comercial y Guía quedan para E5. |
| Pagos | Cronograma (anticipo, saldo contra despacho), cobertura y "Registrar pago del saldo". | La fila "Logística y seguro (referencial)" no se muestra: sale del costeo, que es solo de JCB (P-34). "Registrar anticipo" desde el expediente con el monto sugerido. |
| Términos | 5 términos y aceptación del comprador y del fabricante. | La producción no inicia sin ambas aceptaciones (P-19). |
| ADVANCE CONTROL | KPI Por verificar, Disponibles, Comprometidos, Aplicados; filtro por estado; acciones por estado. | Sin botón "Aplicar": pasa a Aplicado solo al entregar (P-07). Vincular muestra solo órdenes del mismo comprador sin anticipo, y marca la indicada por el comprador. |
| Mis anticipos | Registrar anticipo (monto, referencia). | Se agregan fecha del pago, orden y comprobante opcional; el monto se sugiere con la condición de pago (P-06). |
| Recepción y logística | "Por recibir en JCB" con Registrar recepción (bultos, peso, estado, observaciones) y "Estado logístico de las órdenes". | La recepción marca el hito 5 (P-18). Con observaciones exige describirlas. |
| Planificación | Filtro por fabricante, cronograma (Gantt), capacidad mensual, calendario de entregas. | Capacidad = unidades en producción frente a la capacidad del plan del fabricante. |

**Pendiente para E5**:
- ingreso al almacén al registrar la recepción (P-18), embalaje y envío;
- pagos al fabricante, estado de cuenta;
- packing list, factura comercial y guía de remisión.

## 2. Capturas (datos reales, orden OC-2612-001)

| Captura | Qué muestra |
|---|---|
| ![](../capturas/e4/01-mis-ordenes-comprador.jpg) | Mis órdenes del comprador: OC-2612-001 pendiente de anticipo. |
| ![](../capturas/e4/02-expediente-comprador.jpg) | Expediente del comprador: total, modalidad B sin margen y aviso de términos. |
| ![](../capturas/e4/03-registrar-anticipo.jpg) | Registro de anticipo con el 50 % sugerido y comprobante PDF. |
| ![](../capturas/e4/04-terminos-comprador.jpg) | Términos aceptados por el comprador; el fabricante, pendiente. |
| ![](../capturas/e4/05-advance-control-pendiente.jpg) | ADVANCE CONTROL: AN-0001 por verificar, con comprobante y orden indicada. |
| ![](../capturas/e4/06-vincular-anticipo.jpg) | Vincular AN-0001 a OC-2612-001 (indicada por el comprador). |
| ![](../capturas/e4/07-expediente-fabricante.jpg) | Expediente del fabricante: ve el valor de su mercadería, sin Pagos. |
| ![](../capturas/e4/08-hito-sin-terminos.jpg) | "Producción iniciada" rechazada mientras falte un término. |
| ![](../capturas/e4/09-produccion-evidencia.jpg) | Hitos 1 a 4 con fecha real y desvío; foto de evidencia cargada. |
| ![](../capturas/e4/10-planificacion-fabricante.jpg) | Planificación y capacidad del fabricante (600 de 1,500 u., 40 %). |
| ![](../capturas/e4/11-recepcion-formulario.jpg) | Registro de la recepción en JCB. |
| ![](../capturas/e4/12-recepcion-registrada.jpg) | Recepción Conforme; la orden pasa a "Recibido en JCB". |
| ![](../capturas/e4/13-costeo-jcb.jpg) | Costeo de JCB con distribución y resultado. |
| ![](../capturas/e4/14-pagos-saldo.jpg) | Saldo registrado como pagado; pendiente US$ 0.00. |
| ![](../capturas/e4/15-documentos.jpg) | Documentos disponibles después de la entrega. |
| ![](../capturas/e4/16-auditoria.jpg) | Bitácora de la orden, su anticipo y su cotización. |
| ![](../capturas/e4/17-ordenes-jcb.jpg) | Órdenes de JCB: entregada, indicadores actualizados. |
| ![](../capturas/e4/18-advance-aplicado.jpg) | AN-0001 pasó solo a Aplicado al entregar. |
| ![](../capturas/e4/19-calificar.jpg) | El comprador califica al fabricante. |
| ![](../capturas/e4/20-calificacion-registrada.jpg) | Calificación registrada; 5.0 en Partes. |
| ![](../capturas/e4/21-perfil-opiniones.jpg) | Perfil público con calificación y opinión (sin la razón social del comprador). |
| ![](../capturas/e4/22-pdf-proforma.png) | Proforma (PDF). |
| ![](../capturas/e4/23-pdf-orden-compra.png) | Orden de compra al fabricante (PDF, sin montos de JCB). |
| ![](../capturas/e4/24-pdf-acta-recepcion.png) | Acta de recepción (PDF). |
| ![](../capturas/e4/25-pdf-constancia-entrega.png) | Constancia de entrega (PDF). |

## 3. Verificación

**Pruebas automáticas**: 66 de 66 correctas. Las 4 nuevas (`OrdenesTest`, 112 comprobaciones) cubren:
- el flujo completo: anticipo con comprobante, verificación, confirmación, vínculo, términos, hitos, evidencia, recepción, saldo, entrega, anticipo Aplicado, calificación, perfil y constancia PDF;
- lo que ve cada parte: órdenes ajenas (404), montos por rol, documentos por rol (403), anticipos del fabricante (403);
- reglas de anticipos (fecha futura, tipo de archivo, orden ajena, orden de los estados, indicadores) e incidencias (contacto, quién reporta, responde y resuelve);
- planificación y capacidad del fabricante.

**En el navegador**, el recorrido completo con OC-2612-001:
- comprador: anticipo AN-0001 con comprobante y aceptación de términos;
- Finanzas: verificar, confirmar y vincular;
- fabricante: términos, hitos 2 a 4 y evidencia;
- JCB: recepción, saldo y entrega;
- comprador: calificación;
- revisión de costeo, documentos, auditoría, tablero, planificación, perfil y "Ver orden".

**En la base**: AN-0001 Aplicado (US$ 1,548.96); OC-2612-001 en el hito 6, con 6 fechas reales, recepción Conforme, saldo pagado y calificación de 5 estrellas.

**PDF**: los 4 documentos se generan (22 a 25 KB) y se revisaron como imagen.

**SQL**: secciones 11 y 12 en una base temporal copiada de desarrollo (sin lo de E4), dos veces sin duplicar. Resultado: 31 módulos, 85 permisos, 3 parámetros de costeo y 6 hitos por orden. Las tablas se tomaron de la base real (`SHOW CREATE TABLE`).

## 4. Lo que no se pudo comprobar
- Abrir los PDF y el comprobante en otra pestaña: el panel del navegador de pruebas no muestra pestañas nuevas ni descargas. Se comprobó que la API los entrega (200, `application/pdf`) y se revisó su contenido.
- La exportación a Excel de Órdenes, por el mismo motivo.
- En el navegador: carga de video e informe PDF como evidencia, incidencias y reembolso. Están cubiertos por pruebas automáticas.
- Los correos de aviso: siguen en el log por falta de SMTP.
- La vista en celular.

## 5. Hallazgos
**Corregido durante la construcción:**
- Al vincular un anticipo, la ventana se cerraba y seguía leyendo el anticipo ya vacío, lo que podía dejar la pantalla en blanco.
- El gráfico de distribución del costeo no se dibujaba con la pestaña en segundo plano; se quitó la animación.
- Los PDF pesaban unos 880 KB por la fuente completa; ahora llevan solo los caracteres usados (unos 25 KB).
- Los PDF mostraban los montos como "3.097,92" y la pantalla como "US$ 3,097.92"; ahora usan el mismo formato (regla 7).
- Códigos, montos, botones y estados ya no se parten en dos líneas.

**Decisiones de esta entrega (dentro de lo aprobado):**
- Recepción y logística entra en E4 porque el hito 5 solo se marca con la recepción (P-18). El ingreso al almacén queda para E5.
- El comprobante del anticipo es opcional: el prototipo solo pide monto y referencia.
- Los anticipos no tienen acción de borrar, por eso no se agregaron a la Papelera.
- No se puede registrar un segundo anticipo para una orden que ya tiene uno por verificar.

## 6. Pregunta pendiente
- **Q3. Datos legales de JCB para los PDF.** Los documentos muestran "JCB CONECTA" y no llevan RUC ni dirección. ¿Cuál es la razón social, el RUC y la dirección que deben aparecer? Se configuran en el `.env` sin tocar código.
