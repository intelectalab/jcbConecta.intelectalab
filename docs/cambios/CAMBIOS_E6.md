# E6 · Documento de cambios

Fecha: 07/12/2026. Verificado en local (MySQL 8.0 en Docker, PHP embebido, `npm run dev`).

## 1. Corrección aprobada
- **E6 · Anticipo para una orden que no corresponde**: `AnticipoService::registrar` aplica a la orden indicada la misma regla que al vincular. La orden debe ser del comprador, estar sin iniciar y no tener anticipo ni otro anticipo por verificar. Cubierta en `OrdenesTest`.

## 2. Revisión de pantallas contra el prototipo

| Pantalla | Igual al prototipo | Diferencias y motivo |
|---|---|---|
| Centro de control | KPI Valor transado, Ingreso JCB, Pipeline, Alertas abiertas; Requiere atención (con severidad y botón); Embudo comercial con % sobre la etapa anterior; Valor transado por mes; Red de fabricantes (carga / capacidad, Resp. (h), Cumpl.); Actividad reciente. | Todos los valores salen de la base: el prototipo usaba meses fijos y Resp./Cumpl. al azar (P-21). La capacidad sale del plan. "Con anticipo confirmado" cuenta anticipos Comprometido, Aplicado o Cerrado. El botón de cada alerta solo aparece si el rol tiene ese módulo. |
| Reportes | KPI Volumen operado, Ingreso JCB estimado, Conversión, Incidencias abiertas; Órdenes por mes, Fabricantes por plan, Modalidad, Top fabricantes por calificación. | Se agrega el rango de fechas y la exportación a Excel por orden. El top usa calificaciones reales (P-25). |
| Inicio del comprador | KPI Cotizaciones del mes / límite, Órdenes en curso, Por aceptar, Anticipos; banner Recomienda y gana; Mis compras por mes; Mis favoritos; Recomendados para ti; Mis órdenes; Cotizaciones por responder. | En "Cotizaciones por responder" el botón lleva a Mis cotizaciones, donde está la aceptación con modalidad. Se agrega el aviso de premio de plan activo. |
| Inicio del fabricante | KPI Solicitudes nuevas, Órdenes activas, Productos / límite, Calificación; Ventas por mes; Mis productos más vistos; Solicitudes por cotizar; Uso de tu plan. | Las vistas y cotizaciones del mes son reales (`producto_vistas`); el prototipo usaba números fijos. "Subir producto" lleva a Mis productos. |
| Recomienda y gana | Código, enlace, Copiar, WhatsApp; KPI Puntos, Referidos calificados, Nivel, Próximo premio; progreso; pestañas Mis referidos, Premios, Cómo funciona; Recomendar empresa. | El enlace usa el dominio del frontend configurado. Recomendar rechaza duplicados, empresas ya registradas y la propia empresa. Canjear pide confirmación. Con un premio activo, otro upgrade extiende la fecha en lugar de subir dos niveles. |
| Programa de referidos | KPI recomendadas, calificadas (% conversión), por evaluar, puntos entregados; pestañas Referidos (avanzar o rechazar), Premios canjeados, Ranking, Configuración. | Rechazar está disponible en cada paso. La configuración se guarda con un botón y queda en la bitácora. |
| Ayuda y soporte | Preguntas frecuentes, Primeros pasos (5 por rol, con avance), Mis tickets / Tickets de soporte, Nuevo ticket, responder, cerrar. | Los tickets tienen código TK. Solo JCB cierra. Al responder JCB se avisa al usuario. |
| Comunicados | Audiencia, título, mensaje e historial con número de cuentas. | Solo llega a cuentas activas o aprobadas (P-39). Pide confirmación antes de enviar. |
| Menú y celular | — | Contadores de pendientes por módulo. En celular, las pestañas inferiores del prototipo móvil (1.8) con las mismas reglas de escritorio (P-40). |

## 3. Capturas (datos reales)

| Captura | Qué muestra |
|---|---|
| ![](../capturas/e6/01-inicio-comprador.jpg) | Inicio del comprador: 2 / 20 cotizaciones, compras de diciembre. |
| ![](../capturas/e6/02-recomienda-y-gana.jpg) | Código y enlace de recomendación. |
| ![](../capturas/e6/03-recomendar-empresa.jpg) | Recomendar una empresa. |
| ![](../capturas/e6/04-referido-invitado.jpg) | Referido en "Invitado". |
| ![](../capturas/e6/05-ayuda-preguntas.jpg) | Preguntas frecuentes. |
| ![](../capturas/e6/06-ticket-creado.jpg) | Ticket TK-0001 abierto por el comprador. |
| ![](../capturas/e6/07-centro-control.jpg) | Centro de control con valor transado US$ 5,526.00 e ingreso JCB US$ 497.52. |
| ![](../capturas/e6/08-programa-referidos.jpg) | Programa de referidos (JCB). |
| ![](../capturas/e6/09-referidos-configuracion.jpg) | Configuración de puntos y premios. |
| ![](../capturas/e6/10-referido-calificado.jpg) | Referido calificado con 300 puntos. |
| ![](../capturas/e6/11-ticket-respondido.jpg) | Soporte responde el ticket. |
| ![](../capturas/e6/12-comunicado-nuevo.jpg) | Nuevo comunicado. |
| ![](../capturas/e6/13-comunicado-enviado.jpg) | Enviado a 2 cuentas activas. |
| ![](../capturas/e6/14-reportes.jpg) | Reportes. |
| ![](../capturas/e6/15-premios.jpg) | Premios disponibles con 300 puntos. |
| ![](../capturas/e6/16-canje-plan-superior.jpg) | Canje: plan Premium hasta el 07/01/2027, luego vuelve a Business. |
| ![](../capturas/e6/17-movil-inicio.jpg) | Celular: indicadores en dos columnas y pestañas inferiores. |
| ![](../capturas/e6/18-inicio-fabricante.jpg) | Inicio del fabricante. |

## 4. Verificación

**Pruebas automáticas**: 77 de 77 correctas. Las 5 nuevas (`PanelesRedTest`) cubren:
- centro de control (indicadores, alertas, embudo, red), reportes con rango y contadores por rol;
- inicio del comprador y del fabricante (y 403 para JCB);
- referidos: duplicados, avance, configuración de puntos, nivel, canje insuficiente, canje de plan superior y vencimiento con `premios:vencer`;
- registro con código;
- tickets: aislamiento entre empresas, respuesta con aviso y cierre solo por JCB; primeros pasos;
- comunicados solo a cuentas activas.

También se amplió `OrdenesTest` con la corrección E6.

**En el navegador**:
- el comprador ve su inicio, recomienda una empresa y abre un ticket;
- JCB revisa el centro de control, configura 300 puntos, lleva el referido a Calificado, responde el ticket, envía un comunicado y revisa los reportes;
- el comprador canjea el premio y sube a Premium;
- vista en celular de Inicio y Mis órdenes, e inicio del fabricante.

**SQL**: secciones 15 y 16 en una base temporal copiada de desarrollo (sin lo de E6), dos veces sin duplicar. Resultado: 44 módulos, 126 permisos, 5 premios y todas las empresas con código.

## 5. Lo que no se pudo comprobar
- Copiar el enlace y compartir por WhatsApp: el panel de pruebas no tiene portapapeles ni abre aplicaciones externas.
- El registro público con `?ref=`: está cubierto por la prueba del servicio, pero no hice el recorrido completo de registro con documentos en el navegador.
- La exportación a Excel de Reportes: el panel no muestra descargas.
- El vencimiento real de puntos y premios: está cubierto por pruebas que adelantan la fecha.
- Correos: siguen en el log por falta de SMTP.

## 6. Hallazgos
**En el entorno de desarrollo, corregido:**
- La primera versión de la migración E6 volvía a agregar `plan_base_id` y `premio_hasta`, que existen desde E1, y falló.
  - Al revertirla también se revirtieron los datos de E5. Su `down` borró los módulos y permisos de E5 y se detuvo al borrar ubicaciones en uso, así que la migración quedó como aplicada.
  - Resultado: durante parte de la verificación de E6 faltaron en el menú Pagos, Almacén, Embalaje, Estado de cuenta, Mis proveedores y Mis clientes. Por eso la captura del Centro de control no los muestra.
  - Se volvió a aplicar la migración de datos de E5 (es repetible).
  - Los `down` de E5 y E6 ya no borran ubicaciones ni premios en uso, y la migración E6 solo agrega `codigo_referido`.
  - No se perdieron datos de operación (movimientos, envíos, pagos). `plan_base_id` y `premio_hasta` estaban vacíos.
- La etiqueta del embudo se cortaba; ahora tiene más ancho.
- En celular, "Chat protegido" ocupaba dos líneas en la barra inferior; ahora dice "Chat".
