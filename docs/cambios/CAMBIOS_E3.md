# E3 · Documento de cambios

Fecha: 07/12/2026. Verificado en local (MySQL 8.0.46 en Docker, PHP embebido, `npm run dev`).

## 1. Revisión de pantallas contra el prototipo

| Pantalla | Igual al prototipo | Diferencias y motivo |
|---|---|---|
| Ficha de producto (comprador) | Cantidad (pedido mínimo por defecto), Indicaciones, "Quiero una muestra antes de producir", Consultar por chat, Cotización por tallas y colores, Solicitar cotización. | Muestra el uso del plan (cotizaciones del mes). Los datos de contacto en indicaciones se rechazan (P-36). |
| Cotización por tallas y colores | Matriz color x talla con total por fila y general, Incoterm (3 opciones), fecha requerida, solicitar muestra, especificaciones. | Usa los colores y tallas declarados por el fabricante (si no hay, XS–XXL). La fecha requerida no puede ser pasada. |
| Mis cotizaciones / Solicitudes / Cotizaciones | Columnas N.º (fecha), Comprador o Fabricante, Producto ("Con muestra"), Cant., Precio ofertado (días), Estado; "Nueva cotización"; Aceptar, Rechazar, Cotizar, Ver orden. | Filtro por estado (incluye Vencida, P-27). "Cotizaciones" de JCB es una pantalla aparte de Órdenes (P-31) y exporta a Excel. |
| Detalle de cotización | Estado, precio unitario, total, plazo, indicaciones, variantes solicitadas, escalas con la vigente resaltada, validez y condición de pago, negociación (contraoferta / Aceptar / Mantener mi precio). | Se agrega el botón Chat ligado a la cotización. "Aceptar" se deshabilita con contraoferta pendiente u oferta vencida, y explica el motivo. |
| Responder cotización | Tres escalas (desde moq, 3x y 8x), plazo de entrega (18), validez (15), condición de pago (50/50, 70/30, 100 %). | Precios sugeridos con los parámetros de Configuración; se validan cantidades crecientes y precios mayores a cero. |
| Aceptar cotización | Modalidad A (comisión) o B (margen) con su % y monto, aviso de bloqueo, "Aceptar y crear orden". | Se muestra el **total a pagar** de cada modalidad (P-02). |
| Muestras | KPI Solicitada, Enviada, Recibida, Aprobada; columnas Muestra, Producto, contraparte, Cotización, Guía, Estado; Marcar enviada, Recibí la muestra, Aprobar, Rechazar. | Courier y guía obligatorios (el prototipo guardaba un valor fijo si se cancelaba). "Aprobada/Rechazada" en femenino (P-15). |
| Chat protegido | Lista de conversaciones (contraparte, referencia, último mensaje), cabecera con "Chat protegido", aviso de retención y campo de mensaje. | Botón **Apelar** en mensajes retenidos o bloqueados (P-37). Actualización cada 10 s. |
| Chat · revisión | Mensajes retenidos (Aprobar ocultando / Bloquear), apelaciones (Aceptar / Rechazar), conversaciones en supervisión. | La supervisión abre la conversación en solo lectura, con el texto original y el publicado. |

**Pendiente para E4** (órdenes):
- detalle de la orden ("Ver orden"), términos y anticipos;
- Mis proveedores y recompra.

**Pendiente para E6**:
- contadores en el menú lateral (cotizaciones por cotizar, mensajes retenidos).

## 2. Capturas (datos reales)

| Captura | Qué muestra |
|---|---|
| ![](../capturas/e3/01-ficha-solicitar-cotizacion.jpg) | Bloque de cotización en la ficha, con el uso del plan Business. |
| ![](../capturas/e3/02-indicaciones-con-contacto.jpg) | Indicaciones con un teléfono: se rechazan. |
| ![](../capturas/e3/03-mis-cotizaciones.jpg) | CT-0001 solicitada con muestra; contador del plan 1 / 20. |
| ![](../capturas/e3/04-chat-mensaje-retenido.jpg) | Chat: el mensaje con fecha se publica; el que tiene WhatsApp queda retenido con opción de apelar. |
| ![](../capturas/e3/05-responder-con-escalas.jpg) | El fabricante responde con escalas sugeridas, plazo, validez y condición. |
| ![](../capturas/e3/06-cotizacion-respondida.jpg) | Respondida: escala vigente 360 u. a US$ 4.61, total US$ 2,766.00. |
| ![](../capturas/e3/07-muestra-enviada.jpg) | Muestra enviada con guía; indicadores actualizados. |
| ![](../capturas/e3/08-chat-revision.jpg) | JCB ve el mensaje retenido para aprobar o bloquear. |
| ![](../capturas/e3/09-supervision-dato-oculto.jpg) | Supervisión: original y versión publicada con "[dato oculto]". |
| ![](../capturas/e3/10-cotizaciones-jcb.jpg) | Cotizaciones de JCB con filtro por estado y Exportar Excel. |
| ![](../capturas/e3/11-aceptar-modalidades.jpg) | Aceptar: A = US$ 2,931.96 y B = US$ 3,097.92 (sin impuesto). |
| ![](../capturas/e3/12-orden-creada.jpg) | Orden OC-2612-001 creada con modalidad B. |

## 3. Verificación

**Pruebas automáticas**: 62 de 62 correctas. Las 13 nuevas cubren:
- el ciclo completo solicitud → escalas → aceptación con orden, montos y % congelado;
- pedido mínimo, límite del plan y rechazo de datos de contacto;
- cotización por tallas;
- contraoferta (una sola, bloquea aceptar, cambia el precio y la escala);
- vencimiento por comando y rechazo;
- aislamiento entre empresas (404/403);
- flujo de muestra por parte;
- bloqueo del borrado de productos;
- recomendaciones con cotizaciones reales;
- filtro de contacto (fechas, cantidades, teléfonos, correos, canales, enlaces y ocultamiento);
- publicación y aviso de mensajes;
- retención y aprobación con datos ocultos;
- apelación;
- conversaciones ajenas (404) y JCB en solo lectura;
- Q2: la duración del servidor prevalece sobre la del navegador.

**En el navegador**, el recorrido completo:
- el comprador cotiza desde la ficha (con validación de contacto) y conversa (un mensaje retenido);
- el fabricante solo ve el mensaje permitido, responde con escalas y envía la muestra;
- JCB aprueba el mensaje retenido, lo ve en supervisión y revisa Cotizaciones;
- el comprador acepta con modalidad B y se crea la orden.

**En la base**: orden con 12 % congelado, valor US$ 2,766.00, margen US$ 331.92 y total US$ 3,097.92.

**SQL**: secciones 1 a 10 en una base temporal; la 10 dos veces sin duplicar; conteos iguales a desarrollo. Las tablas de la sección 9 se tomaron de la base real (`SHOW CREATE TABLE`).

**Q2**: getID3 leyó 2,89 s del video WebM subido en E2.

**Cierre por inactividad**: al volver después de más de 30 minutos, la sesión del navegador estaba cerrada y pidió ingresar de nuevo.

## 4. Lo que no se pudo comprobar
- La descarga del archivo Excel: el panel del navegador de pruebas no muestra descargas. Se comprobó que la exportación corre sin errores.
- La contraoferta, la cotización por tallas, el rechazo y el vencimiento en el navegador: están cubiertos por pruebas automáticas, pero el recorrido manual fue el flujo principal.
- Los correos de aviso: siguen en el log por falta de SMTP.
- La vista en celular.

## 5. Hallazgos
**Corregido durante la construcción:**
- al aceptar una contraoferta se actualizaba la primera escala en lugar de la vigente (orden de consulta heredado);
- exceljs ahora se carga solo al exportar, para no aumentar la carga inicial.

**Entorno**: en Windows, el vigilante de archivos de Vite no detecta los reemplazos atómicos de archivos. Hubo que reiniciar el servidor de desarrollo para ver los cambios. No afecta a la aplicación ni al servidor.

**Observación menor**: en el aviso de mensaje retenido el motivo aparece en minúsculas ("número de teléfono / whatsapp").
