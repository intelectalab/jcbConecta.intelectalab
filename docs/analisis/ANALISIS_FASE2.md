# JCB CONECTA · Análisis de la Fase 2

Fecha: 08/12/2026. Estado: **aprobado (08/12/2026)**. Las 20 preguntas (P-43 a P-62) están respondidas, todas con la propuesta recomendada. F2-1 construida el 08/12/2026 (`docs/cambios/CAMBIOS_F2_1.md`), F2-2 el 08/12/2026 (`docs/cambios/CAMBIOS_F2_2.md`) F2-3 y F2-4 el 11/12/2026 (`docs/cambios/CAMBIOS_F2_3.md` y `CAMBIOS_F2_4.md`), F2-5 el 11/12/2026 (`docs/cambios/CAMBIOS_F2_5.md`) y F2-6 el 12/12/2026 (`docs/cambios/CAMBIOS_F2_6.md`): la Fase 2 está construida.

## Decisiones aprobadas

### Bloqueantes
| Pregunta | Decisión |
|---|---|
| P-43 Pasarela | Todavía no hay proveedor. F2-5 se construye al final; mientras tanto, el pago es por transferencia con voucher. La pasarela se conecta cuando JCB la contrate. |
| P-50 WhatsApp | Se construyen las plantillas, el opt-in y el registro de envíos en modo de prueba (sin enviar). Se activa cuando JCB tenga la cuenta de Meta y el número. |
| P-51 Saldo del fabricante | Se mantiene P-02: JCB paga el valor completo. Saldo = valor ± ajustes − pagos, con pagos parciales (adelanto al taller y saldo). |
| P-52 Factura de exportación | Sin integración con SUNAT: se registran el número y el PDF que emite el facturador de JCB. |
| P-57 Reclamos e incidencias | Se unifican en casos. La incidencia pasa a ser un caso de tipo Reclamo, con responsable, plazo en días hábiles, mensajes y estado Rechazado. El fabricante puede abrir reclamos, pero no cancelaciones. |
| P-58 Cancelación de órdenes | Según la etapa. Antes de producción: JCB aprueba y se reembolsa todo el anticipo. Con producción iniciada: además acepta el fabricante y se descuenta lo pagado al taller. Despachada o después: no se cancela, se trata como devolución. |

### Resto de las preguntas
| Pregunta | Decisión |
|---|---|
| P-44 Moneda | Precios en US$. Si la empresa paga en soles, se usa el tipo de cambio del día que registra Finanzas, y queda guardado en el cobro. |
| P-45 Renovación automática | Cuando haya pasarela: 3 intentos en 7 días, con avisos. Si fallan, la empresa vuelve al plan inicial sin perder sus datos. |
| P-46 Cupones | Vigencia, usos máximos, a quién aplica (comprador, fabricante o ambos) y una vez por empresa. El descuento es solo para el primer cobro, salvo que el cupón diga "todos los cobros". |
| P-47 Permisos por nivel | Ver, Editar y Aprobar sobre los módulos internos actuales. Aprobar habilita pagos al fabricante, ajustes y reversos de Kardex, reembolsos, cancelaciones y cobros por transferencia. Nadie aprueba lo que solicitó. |
| P-48 Publicidad | Precio por día configurable por espacio. Pago por transferencia (con pasarela cuando exista). ADM aprueba, y el espacio vence solo. ADM fija el orden o los espacios rotan. Siempre con la etiqueta "Publicidad". |
| P-49 Chatbot | Palabras clave sobre una base de conocimiento propia, sin servicios externos. "Hablar con un asesor" crea un ticket de soporte. |
| P-53 Inspección | Puntos de control configurables. Una diferencia o un punto no conforme sugiere un ajuste al saldo del fabricante y abre un caso; ADM confirma. |
| P-54 Kardex | Por variante (talla y color), en unidades, con lote = recepción y pedido = orden. Valor en dinero solo para la mercadería de JCB (modalidad B). |
| P-55 Consolidado | Puede llevar órdenes de distintos compradores con el mismo destino y vía. Cada comprador ve solo sus órdenes. |
| P-56 Documentos y tracking | CONECTA genera el packing list consolidado; la factura, las guías y el certificado de origen se suben. Tramos configurables por vía. |
| P-59 Cumplimiento de plazos | Fecha comprometida = creación de la orden + plazo en días de la cotización. |
| P-60 Días hábiles | Lunes a viernes, sin los feriados de Perú (en Configuración). Los plazos de cada tipo de caso también son configurables. |
| P-61 Celular | Pantallas adaptables de la misma aplicación web, sin app aparte. |
| P-62 Tablero de indicadores | Dentro de Reportes y del Centro de control, sin un módulo nuevo. |

Este documento sigue la estructura de `docs/analisis/ANALISIS_PROTOTIPO.md` (Fase 1). Las preguntas continúan la numeración de la Fase 1, desde la P-43.

Las entregas se llaman **F2-1 a F2-6**. No se usa la letra E porque E7 a E35 ya son códigos de hallazgos de la revisión general.

---

## 0. Fuentes revisadas

| Fuente | Qué aporta |
|---|---|
| `PROTOTIPO/JCB-CONECTA-prototipo (1).zip` → `assets/fase2.js` (escritorio) | 13 módulos "FASE 2 (vista funcional)" con datos ficticios, por rol: ADM ve los 13, el comprador 4 y el fabricante 5. |
| Mismo zip → `assets/fase2m.js` (móvil) | Versión celular de los módulos del comprador y del fabricante: pagar membresía, seguimiento, reclamos, asistente, pagos y publicidad. |
| Mismo zip → `index.html` (`A_.fase2`) | Vista previa anterior con 9 tarjetas y 3 maquetas (Kardex, consolidado y tracking). Coincide con los 13 módulos, con menos detalle. |
| https://gscreativas.com/demo/conecta-peru/ | La versión publicada quita el menú de Fase 2 y no carga `fase2.js`. |
| Código de la Fase 1 (`main`, commit `7cb4649`) | Qué existe y se puede ampliar sin rehacer (sección 1, columna "Base en Fase 1"). |

El prototipo dice que la Fase 2 no tiene "costos ni plazos". Tampoco define proveedores externos (pasarela, WhatsApp) ni reglas finas. Por eso esta fase tiene más preguntas que la Fase 1.

---

## 1. Módulos por rol y qué existe ya

Roles: ADM = interno JCB, COM = comprador, FAB = fabricante.

| # | Módulo del prototipo | Roles | Qué muestra el prototipo | Base en Fase 1 |
|---|---|---|---|---|
| 1 | **Pasarela de pagos y membresías avanzadas** | ADM, COM, FAB | Pago del plan en 3 pasos: plan; moneda (soles o dólares) y cupón; pago con tarjeta o con transferencia y voucher. Casilla de renovación automática mensual "con consentimiento expreso". ADM: cobros aprobados, renovaciones activas, cupones activos, moneda predeterminada, historial de cobros. | `planes` y `solicitudes_plan` (P-10: la empresa pide el cambio y ADM lo aplica al registrar el pago), Membresías, Plan actual y `consentimientos`. |
| 2 | **Roles por área y permisos finos** | ADM | Matriz de 6 áreas (Gerencia, Comercial, Finanzas, Compras, Almacén, Exportaciones) por 8 módulos, con 4 niveles: sin acceso, Ver, Editar y Aprobar. "Aprobar puede autorizar pagos, ajustes y reversos". Además, usuarios internos con su área. | Las 6 áreas ya existen como roles internos. Equipo y permisos asigna módulos por rol (`rol_modulo`), pero solo con acceso sí/no. |
| 3 | **Publicidad y posicionamiento interno** | ADM, FAB | 3 espacios: banner del catálogo (rotativo, 3 marcas), destacado por categoría (1 marca) y primeros resultados de búsqueda (hasta 5). El FAB solicita un espacio por 7, 15 o 30 días; ADM lo activa y ordena la exposición. Siempre rotulado "Publicidad", separado de las sugerencias. | Recomendaciones con pesos (E2) y búsqueda global. No hay espacios pagados. |
| 4 | **Chatbot de atención** | ADM, COM, FAB | Asistente que busca por palabras clave en una base de conocimiento. Si no sabe, ofrece "Hablar con un asesor" y registra una derivación. ADM: base de conocimiento editable y lista de derivaciones. | Ayuda y soporte: preguntas frecuentes, primeros pasos y tickets (E6). |
| 5 | **Notificaciones por WhatsApp Business** | ADM | Eventos con plantilla y activación (cotización respondida, anticipo confirmado, hito de producción, mercadería despachada, recordatorio de renovación), vista previa y "enviar mensaje de prueba". | Notificaciones en la aplicación y preferencias por evento con canales App y Correo. |
| 6 | **Pagos al fabricante y saldos** | ADM, FAB | Por orden: valor, ajuste (+/- por diferencias o devoluciones), saldo neto y estado (Por pagar → Solicitado → Aprobado → Pagado). Compras solicita, Finanzas aprueba y luego se registra el pago. El FAB ve "Mis pagos y saldos". | `pagos_fabricante`: el pago se registra directo, con comprobante y documentos por modalidad. Hay saldo por orden e indicadores. |
| 7 | **Compras y trading** (modalidad B) | ADM | Cadena de 5 pasos por orden B: orden de compra nacional, pago al proveedor, propiedad de JCB, ingreso a inventario y factura de exportación. Muestra costo, venta y margen, y quién es dueño de la mercadería. | Modalidad B con margen congelado (P-02, P-03), documentos B exigidos y almacén básico. |
| 8 | **Recepción e inspección completas** | ADM | Inspección por orden: cantidad recibida (calcula la diferencia), control de calidad (costuras, tallas, etiquetas y empaque) y responsable. Queda "Conforme" o "Con observaciones". | Recepción con estado Conforme / Con observaciones, bultos y peso; incidencias del comprador. |
| 9 | **Inventario y Kardex completo** | ADM | Kardex por SKU con saldo acumulado. Ajuste con cantidad (+/-) y motivo, que "requiere autorización". Reverso de un movimiento con motivo: crea el movimiento inverso y marca el original. | Almacén: Ingreso y Salida a despacho por orden, con ubicación (E5). El prototipo aclara que esto ya es la parte básica. |
| 10 | **Consolidación y embalaje** | ADM | Seleccionar órdenes listas (de varios fabricantes) y crear un consolidado con bultos, peso y volumen. Estados: En preparación, En tránsito, Entregado. | Embalaje y envío por orden (`envios`: una orden, un envío). |
| 11 | **Expediente de exportación y transporte** | ADM, COM | ADM: por consolidado, 5 documentos (factura de exportación, packing list, guía nacional, guía aérea o conocimiento de embarque, certificado de origen) y tracking manual por tramos (preparación en Lima, salida de Lima, tránsito por un tercer país, llegada a Venezuela, entregado). COM: "Seguimiento de exportación", tramo por tramo para cada orden. | PDF por orden (packing list, guía, factura comercial informativa) y estado del envío (Embalada, En tránsito, Entregada). |
| 12 | **Reclamos, devoluciones y cancelaciones** | ADM, COM, FAB | Casos con tipo (Reclamo, Devolución o Cancelación), orden, motivo, responsable y plazo. Estados: Abierto → En análisis → Resuelto. Plazos: reclamo 5, devolución 7 y cancelación 3 días hábiles. | Incidencias dentro del plazo de la orden (72 h configurables) y estado del anticipo "Reembolsado". No hay cancelación de órdenes (P-08). |
| 13 | **Tablero de indicadores y reportes** | ADM | Valor transado, cumplimiento de plazos, reclamos abiertos, consolidados, valor por mes, modalidad A frente a B y exportación a Excel. | Centro de control, Reportes con exportación Excel y PDF, e IndicadoresService (E6). |

**Móvil:** el comprador y el fabricante tienen una tarjeta "Fase 2" en Inicio y en Cuenta, que lleva a sus módulos. La versión del celular es la misma funcionalidad adaptada (P-61).

---

## 2. Modelo de datos propuesto

Las tablas existentes se amplían; no se rehacen. Todas llevan borrado lógico y Papelera (regla 3), migración repetible y su sección en `docs/DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql`.

### 2.1 Membresías y pagos en línea
| Tabla | Campos principales | Notas |
|---|---|---|
| `cobros` | empresa (polimórfica), plan, periodo, moneda, monto, tipo de cambio usado, cupón, descuento, medio (tarjeta / transferencia), estado (Pendiente, Aprobado, Rechazado, Anulado), id de la pasarela, voucher | Reemplaza en la práctica a `solicitudes_plan`; las solicitudes existentes se migran. |
| `cupones` | código, descripción, %, vigencia desde/hasta, usos máximos, aplica a (comprador / fabricante / ambos), activo | P-46. |
| `suscripciones` | empresa, plan, renovación automática, token de la tarjeta en la pasarela, próxima fecha de cobro, intentos fallidos | Nunca se guardan los datos de la tarjeta: solo el token que entrega la pasarela (P-45). |
| `tipos_cambio` | fecha, valor US$ → S/, registrado por | Solo si se cobra en soles (P-44). |

### 2.2 Permisos por nivel
| Cambio | Notas |
|---|---|
| `rol_modulo.nivel` (ver / editar / aprobar) | El acceso sí/no actual pasa a ser "Ver" como mínimo. `config/permisos_rutas.php` indica qué nivel exige cada ruta (P-47). |

### 2.3 Publicidad
| Tabla | Campos principales |
|---|---|
| `espacios_publicidad` | nombre, ubicación (banner, categoría, búsqueda), cupos, precio por día, activo |
| `contrataciones_publicidad` | espacio, fabricante, categoría (si aplica), desde, hasta, días, estado (Solicitado, Aprobado, Activo, Vencido, Rechazado), cobro, orden de exposición |

### 2.4 Atención y canales
| Tabla | Campos principales |
|---|---|
| `conocimiento` | palabras clave, respuesta, rol al que aplica, activo (se cargan las preguntas frecuentes actuales) |
| `derivaciones` | usuario, consulta, ticket creado, estado | 
| `plantillas_whatsapp` | evento, texto con variables, nombre aprobado en Meta, activo |
| `envios_whatsapp` | usuario, evento, plantilla, número, estado (Enviado, Entregado, Leído, Fallido), id del proveedor, error |
| `preferencias_notificacion.whatsapp` | Nuevo canal junto a App y Correo, con consentimiento (opt-in) del usuario. |

### 2.5 Pagos al fabricante y trading
| Tabla / cambio | Campos principales |
|---|---|
| `solicitudes_pago_fabricante` | orden, monto, concepto (anticipo al taller / saldo / ajuste), estado (Solicitado, Aprobado, Rechazado, Pagado), solicitado por, aprobado por, pago vinculado |
| `ajustes_fabricante` | orden, monto (+/-), motivo (diferencia, devolución, penalidad), origen (inspección, reclamo, manual), aprobado por |
| `ordenes_compra_nacionales` (solo modalidad B) | orden, número, fecha, monto, estado de la cadena (5 pasos), factura del fabricante, factura de exportación (número y PDF) |

### 2.6 Almacén, inspección y exportación
| Tabla / cambio | Campos principales |
|---|---|
| `inspecciones` | recepción, cantidad recibida, diferencia, resultado por punto de control, responsable, estado |
| `puntos_control` | nombre (costuras, tallas, etiquetas, empaque…), activo, orden (configurable) |
| `almacen_movimientos` (se amplía) | variante (talla/color), lote (= recepción), tipo (Ingreso, Salida, Ajuste, Reverso), motivo, autorizado por, movimiento revertido |
| `consolidados` | código, vía, bultos, peso, volumen, destino, estado, tramo actual |
| `consolidado_orden` | consolidado, orden |
| `documentos_exportacion` | consolidado u orden, tipo (5 del prototipo), archivo privado, número, fecha |
| `tramos` | consolidado, tramo, fecha, nota, registrado por (historial del tracking) |

### 2.7 Postventa
| Tabla | Campos principales |
|---|---|
| `casos` | código RC-0001, tipo (Reclamo, Devolución, Cancelación), orden, abierto por (COM o FAB), motivo, evidencias, área responsable, plazo (días hábiles), estado, resolución, efecto económico |
| `caso_mensajes` | caso, usuario, texto, adjunto |
| `feriados` | fecha, descripción (para contar días hábiles, P-60) |
| `ordenes.cancelada_at`, estado "Cancelada" | Cierra la orden sin borrarla (P-58). |

### 2.8 Estados nuevos (para el catálogo único, regla 5)
| Entidad | Estados |
|---|---|
| Cobro | Pendiente, Aprobado, Rechazado, Anulado |
| Contratación de publicidad | Solicitado, Aprobado, Activo, Vencido, Rechazado |
| Solicitud de pago al fabricante | Solicitado, Aprobado, Rechazado, Pagado |
| Cadena de trading (B) | Orden de compra nacional, Pago al proveedor, Propiedad de JCB, Ingreso a inventario, Factura de exportación |
| Inspección | Conforme, Con observaciones |
| Consolidado | En preparación, En tránsito, Entregado |
| Caso | Abierto, En análisis, Resuelto, Rechazado (el prototipo no tiene Rechazado; P-57) |
| Orden | se agrega Cancelada |

---

## 3. Flujos principales

### 3.1 Membresía pagada en línea
1. La empresa elige el plan, la moneda y el cupón (si tiene).
2. Con **tarjeta**, paga en la ventana de la pasarela y el plan se activa al recibir la confirmación de la pasarela, no la del navegador. Con **transferencia**, sube el voucher; el cobro queda Pendiente y Finanzas lo aprueba o lo rechaza.
3. Si marcó la renovación automática, se registra el consentimiento con la fecha y la IP. Puede cancelarla en cualquier momento.
4. Cada mes se cobra la renovación. Si falla, se aplica la regla de reintentos (P-45).

### 3.2 Pago al fabricante (con aprobaciones)
1. Saldo del fabricante = valor de la mercadería ± ajustes − pagos (P-51 sobre la comisión).
2. Compras crea la solicitud de pago (anticipo al taller o saldo).
3. Un usuario con nivel **Aprobar** en Pagos (Finanzas) la aprueba o la rechaza.
4. Se registra el pago con comprobante (lo que ya existe en Fase 1). El fabricante recibe un aviso y lo ve en "Mis pagos y saldos".

### 3.3 Trading (modalidad B)
Orden de compra nacional al fabricante → pago al proveedor (flujo 3.2) → la mercadería pasa a ser de JCB → ingreso a inventario (Kardex) → factura de exportación de JCB al comprador. Cada paso guarda su documento y quién lo hizo.

### 3.4 Recepción, inspección y Kardex
1. La mercadería llega: recepción (Fase 1) e inspección. La cantidad recibida se compara con la de la orden y se revisa cada punto de control.
2. Con diferencia o un punto no conforme, queda "Con observaciones" y se propone un ajuste en el saldo del fabricante y una incidencia o un caso (P-53).
3. El ingreso entra al Kardex por variante y lote.
4. Los ajustes y reversos piden motivo y nivel Aprobar. Ningún movimiento se borra: el reverso crea uno inverso.

### 3.5 Consolidación y exportación
1. Las órdenes recibidas en JCB se agrupan en un consolidado, con bultos, peso y volumen.
2. Se cargan o se generan los 5 documentos de exportación.
3. ADM actualiza el tramo. Cada cambio avisa al comprador, que lo ve en "Seguimiento de exportación".
4. Con el tramo "Entregado al comprador", cada orden pasa a la etapa 6 (hoy la marca la fecha de entrega del envío, P-20).

### 3.6 Reclamos, devoluciones y cancelaciones
1. El comprador o el fabricante abre un caso sobre una orden, con motivo y evidencias.
2. Se asigna el área responsable y se calcula el plazo en días hábiles.
3. El caso pasa por Abierto, En análisis y Resuelto (o Rechazado), con mensajes entre las partes y JCB.
4. La resolución puede tener un efecto económico: reembolso del anticipo, ajuste al fabricante o cancelación de la orden (P-57, P-58).

---

## 4. Indicadores: regla y fuente

Todos salen de Services, igual que en la Fase 1 (regla 4).

| Indicador | Regla propuesta |
|---|---|
| Cobros aprobados | Cobros Aprobado en el periodo elegido (el prototipo dice "últimos 40 días" fijo). |
| Renovaciones automáticas | Suscripciones con renovación activa y consentimiento vigente. |
| Saldo por pagar al fabricante | Valor + ajustes − pagos, en órdenes no canceladas (P-51). |
| Saldo de Kardex | Suma de movimientos por variante, incluidos los reversos. |
| Valor transado | Suma de `total_comprador` de las órdenes no canceladas, por mes de creación. |
| Cumplimiento de plazos | Órdenes entregadas hasta su fecha comprometida / órdenes entregadas en el periodo. El prototipo muestra un 92 % fijo (P-59). |
| Reclamos abiertos | Casos en Abierto o En análisis; además, vencidos = pasado el plazo. |
| Consolidados en curso | En preparación o En tránsito. |
| Modalidad A frente a B | Cantidad y valor de órdenes por modalidad. |

---

## 5. Contradicciones y preguntas

[Bloquea] = sin respuesta no se puede construir ese módulo. [Respondida] = decidida; ver "Decisiones aprobadas" al inicio.

### 5.1 Proveedores externos y costos
- **P-43 [Respondida] Pasarela de pagos.** El prototipo muestra tarjeta y transferencia, pero no dice con qué proveedor. Los compradores están en Venezuela, donde las tarjetas internacionales suelen tener restricciones. **Propuesta:** una pasarela peruana que acepte tarjetas internacionales y tenga ventana de pago propia (por ejemplo Izipay, Niubiz o Culqi), para que la tarjeta nunca pase por nuestro servidor. Además, mantener la transferencia con voucher. ¿JCB ya tiene contrato con alguna?
- **P-44 [Respondida] Moneda.** El prototipo cobra en soles con un tipo de cambio fijo de 3.75. Todo lo demás está en US$ (decisión de Fase 1). **Propuesta:** precios en US$. Si la empresa elige soles, se usa el tipo de cambio del día, que registra Finanzas, y queda guardado en el cobro.
- **P-45 [Respondida] Renovación automática.** Necesita que la pasarela guarde la tarjeta (token). ¿Qué pasa si el cobro falla? **Propuesta:** 3 intentos en 7 días, avisos por correo y en la aplicación; si los 3 fallan, la empresa vuelve al plan inicial sin perder sus datos.
- **P-50 [Respondida] WhatsApp Business.** Hace falta una cuenta de Meta Business verificada, un número exclusivo y plantillas aprobadas por Meta. Meta cobra por conversación. El usuario tiene que aceptar recibir mensajes. **Propuesta:** la API oficial de Meta (Cloud API). ADM edita los textos, pero cada plantilla nueva pasa por la aprobación de Meta antes de usarse. ¿JCB tiene o creará la cuenta y el número?
- **P-49 [Respondida] Chatbot.** El prototipo busca palabras clave, sin inteligencia artificial. **Propuesta:** igual que el prototipo, con una base de conocimiento propia (se cargan las preguntas frecuentes actuales), sin servicios externos ni costo por consulta. Una versión con IA sería una ampliación posterior, con su propio costo. Además, la derivación del prototipo dice "un asesor te escribirá por el chat protegido", pero ese chat es entre comprador y fabricante. **Propuesta:** la derivación crea un ticket de soporte, que es el canal entre JCB y la empresa.
- **P-52 [Respondida] Factura de exportación (modalidad B).** En la Fase 1 la factura comercial es informativa. En B, JCB vende al comprador, así que la factura de exportación es un comprobante SUNAT. **Propuesta:** no integrar con SUNAT en esta fase. JCB la emite en su facturador actual y en CONECTA se registra su número y su PDF. ¿Qué facturador usan?

### 5.2 Reglas de negocio
- **P-46 [Respondida] Cupones.** El prototipo solo tiene código, % y activo. **Propuesta:** vigencia, usos máximos, a quién aplica (comprador, fabricante o ambos) y una vez por empresa. El descuento se aplica solo al primer cobro, salvo que el cupón diga "todos los cobros".
- **P-47 [Respondida] Permisos por nivel.** La matriz del prototipo tiene 8 "módulos" que no coinciden con los 26 del menú interno actual. **Propuesta:** niveles Ver, Editar y Aprobar sobre los módulos que ya existen. Aprobar habilita: aprobar pagos al fabricante, ajustes y reversos de Kardex, reembolsos, cancelaciones y cobros por transferencia. Nadie aprueba lo que solicitó.
- **P-48 [Respondida] Publicidad.** ¿Cuánto cuesta cada espacio y cómo se paga? ¿Quién elige el orden? **Propuesta:** precio por día configurable por espacio y pago con la pasarela (o registro manual). ADM aprueba. Vence sola al terminar los días. El orden de exposición lo fija ADM y, si no lo fija, rota. Siempre con la etiqueta "Publicidad" y separada de "Recomendados para mí".
- **P-51 [Respondida] Comisión en el saldo del fabricante.** El prototipo calcula el saldo como valor − comisión en ambas modalidades. Eso contradice P-02 (Fase 1): JCB paga al fabricante el valor completo y cobra la comisión o el margen al comprador. **Propuesta:** mantener P-02. El saldo es el valor ± ajustes − pagos. ¿Se confirma? ¿Se permiten pagos parciales (adelanto al taller para iniciar producción y saldo al final)? Propuesta: sí, con una solicitud por cada pago.
- **P-53 [Respondida] Inspección.** ¿La lista de control es fija (4 puntos) o configurable? ¿Una diferencia genera algo automáticamente? **Propuesta:** lista configurable. Si hay diferencia o un punto no conforme, se sugiere un ajuste al fabricante y se abre una incidencia; ADM confirma.
- **P-54 [Respondida] Kardex.** El prototipo lleva el saldo por "SKU", pero los productos tienen variantes de talla y color. ¿Se valoriza (con costo)? **Propuesta:** Kardex por variante, con lote = recepción y pedido = orden, en unidades. La valorización solo se muestra para la mercadería de JCB (modalidad B, desde el paso "Propiedad de JCB").
- **P-55 [Respondida] Consolidado.** ¿Un consolidado puede llevar órdenes de distintos compradores? **Propuesta:** sí, si comparten destino (ciudad) y vía. Cada comprador ve solo sus órdenes y el tramo; nunca los datos de los otros.
- **P-56 [Respondida] Documentos de exportación.** ¿Se generan o se suben? **Propuesta:** CONECTA genera el packing list consolidado (ya existe uno por orden). La factura (P-52), las guías y el certificado de origen se suben como archivos privados. Los tramos se configuran por vía (aérea, marítima o terrestre), porque los 5 del prototipo solo sirven para un envío con escala en Panamá.
- **P-57 [Respondida] Reclamos frente a incidencias.** La Fase 1 ya tiene incidencias, que el comprador reporta dentro del plazo de la orden. El reclamo del prototipo es casi lo mismo. **Propuesta:** unificar. La incidencia pasa a ser un caso de tipo Reclamo; se conserva el plazo para abrirlo y se suman responsable, plazo de respuesta y mensajes. Se agrega el estado "Rechazado". ¿Quién abre casos? El prototipo deja al fabricante; propuesta: el fabricante solo puede abrir reclamos (por ejemplo, un pago), no cancelaciones.
- **P-58 [Respondida] Cancelación de órdenes (era P-08).** ¿Hasta qué etapa se puede cancelar y qué pasa con el dinero? **Propuesta:**
  - antes de "Producción iniciada": la cancelación pide aprobación de JCB y el anticipo se reembolsa completo;
  - con producción iniciada: además se necesita que el fabricante acepte, y se descuenta lo ya pagado al taller;
  - despachada o después: no se cancela; se trata como devolución.
  - La orden queda "Cancelada" y el anticipo "Reembolsado" (estado que ya existe).
- **P-59 [Respondida] Cumplimiento de plazos.** Se necesita la "fecha comprometida" de cada orden. **Propuesta:** fecha de creación + plazo en días de la cotización, que ya se guarda en la orden.
- **P-60 [Respondida] Días hábiles.** **Propuesta:** de lunes a viernes, sin los feriados de Perú, que se cargan en Configuración.

### 5.3 Contradicciones del prototipo
- El chatbot responde "puedes cambiar de plan… el cambio aplica de inmediato". En la Fase 1 lo aplica ADM (P-10). Con la pasarela será inmediato solo para pagos con tarjeta aprobados.
- La plantilla de WhatsApp dice "anticipo confirmado y aplicado a la orden". En la Fase 1, Confirmado y Aplicado son estados distintos. Propuesta: dos eventos separados.
- La base del chatbot dice "Básico 1 minuto, Pro y Premium 3 minutos". Esos límites ya se configuran por plan, así que la respuesta debe leerlos del plan, no estar escrita a mano.
- En Pagos al fabricante, el prototipo trata igual las modalidades A y B (ver P-51).
- La "Hoja de ruta" pone la recepción dentro de la Fase 2, pero la recepción básica ya se adelantó a la Fase 1 (P-18). La Fase 2 solo agrega la inspección.

### 5.4 Otros
- **P-61 [Respondida] Móvil.** **Propuesta:** las pantallas de la Fase 2 del comprador y del fabricante se hacen adaptables, como en la Fase 1, sin una aplicación aparte.
- **P-62 [Respondida] Tablero de indicadores.** **Propuesta:** no crear otro módulo. Se suman sus indicadores a Reportes y al Centro de control, que ya exportan a Excel.

---

## 6. Requisitos externos

| Requisito | Para qué | Quién lo provee |
|---|---|---|
| Cuenta en una pasarela de pagos (llaves de prueba y producción) | Pago con tarjeta y renovación automática | JCB (contrato con el proveedor) |
| Cuenta de Meta Business verificada, número de WhatsApp y plantillas aprobadas | Notificaciones por WhatsApp | JCB |
| Facturador electrónico actual | Número y PDF de la factura de exportación (modalidad B) | JCB (sin integración en esta fase) |
| Servidor de correo (SMTP) | Avisos de cobro, renovación y casos | Ya pendiente desde la Fase 1 |
| Lista de feriados | Días hábiles de los plazos | Configuración |

---

## 7. Orden de construcción propuesto

Cada entrega incluye lo mismo que en la Fase 1: migraciones, SQL documentado, rutas en `config/permisos_rutas.php`, pruebas, notas de versión y documento de cambios con capturas.

| Entrega | Contenido | Depende de |
|---|---|---|
| **F2-1 Control interno y postventa** | Permisos por nivel (Ver / Editar / Aprobar), casos (reclamos, devoluciones y cancelaciones) que unifican las incidencias, cancelación de órdenes con reembolso, días hábiles y feriados | P-47, P-57, P-58, P-60 |
| **F2-2 Pagos al fabricante y trading** | Solicitudes de pago con aprobación, ajustes, saldo del fabricante, pagos parciales, cadena de compras y trading (B) y registro de la factura de exportación | F2-1 (nivel Aprobar), P-51, P-52 |
| **F2-3 Almacén** | Inspección con puntos de control configurables, Kardex por variante y lote, ajustes y reversos autorizados | F2-1, F2-2 (ajustes al fabricante), P-53, P-54 |
| **F2-4 Exportación** | Consolidados, documentos de exportación, tracking por tramos configurables, "Seguimiento de exportación" del comprador | F2-3, P-55, P-56 |
| **F2-5 Membresías y publicidad** | Cobros por transferencia con voucher, cupones y espacios de publicidad pagados. La tarjeta y la renovación automática se agregan cuando JCB contrate la pasarela (P-43) | P-44 a P-46, P-48 |
| **F2-6 Atención y comunicación** | Chatbot con base de conocimiento y derivación a ticket; WhatsApp por evento con opt-in e historial, en modo de prueba hasta tener la cuenta de Meta (P-50); indicadores de Fase 2 en Reportes y Centro de control | P-49, P-59, P-62 |

### Diseño de F2-4 (decidido el 11/12/2026, con autorización del cliente para decidir)
- **D-1 Consolidado:** código C-0001, vía, destino (ciudad), bultos, peso, volumen, transportista y guía. Lleva órdenes **recibidas en JCB** (etapa 5), no canceladas, sin otro consolidado y sin envío propio en tránsito, de compradores con ese mismo destino (P-55). Las órdenes se agregan o quitan solo mientras está «En preparación».
- **D-2 Tramos por vía (P-56):** se configuran en Configuración. Vienen cargados:
  - Aérea: Preparación en Lima · Salida del aeropuerto de Lima · Tránsito por tercer país (Panamá) · Llegada a Venezuela.
  - Marítima: Preparación en Lima · Embarque en el Callao · Tránsito internacional · Arribo a La Guaira.
  - Terrestre: Preparación en Lima · Salida de Lima · Paso de frontera (Tumbes, Cúcuta) · Llegada a Venezuela.
  - El último tramo, «Entregado al comprador», es fijo. Cada consolidado guarda su lista de tramos al crearse, para que un cambio en Configuración no altere los que ya viajan.
- **D-3 Avance:** el tracking solo avanza (uno o más tramos), con fecha y nota, y queda en el historial.
  - **Primer avance (salida):** el consolidado pasa a «En tránsito». Por cada orden, el sistema completa la ficha de envío (consignatario, destino, vía, transportista, guía y fecha de salida) y registra la salida a despacho de todo su saldo en el Kardex. Exige bultos, peso, transportista y guía.
  - **«Entregado al comprador»:** el consolidado pasa a «Entregado» y cada orden pasa al hito 6 con la fecha de entrega (P-20).
  - Cada avance avisa a los compradores de sus órdenes.
- **D-4 Documentos (P-56):** el packing list consolidado lo genera CONECTA en PDF. La factura de exportación, la guía nacional, la guía aérea o el conocimiento de embarque y el certificado de origen se suben como archivos privados, con número y fecha.
  - Los documentos son internos: el consolidado puede mezclar compradores.
  - El comprador ve el tramo de cada una de sus órdenes, nunca las de otros.
- **D-5 Pantallas:**
  - JCB: «Consolidación y exportación» (Administrador y Gerencia con «Aprobar»; Exportaciones con «Editar»; Almacén con «Ver»).
  - Comprador: «Seguimiento de exportación» en la web y en la app (Android).
  - En «Embalaje y envío», las órdenes de un consolidado muestran su código, y la salida y la entrega se registran desde el consolidado.

### Diseño de F2-5 (decidido el 11/12/2026, con autorización del cliente para decidir)
- **D-6 Cobro:** código CB-0001. Sirve para la membresía y para la publicidad.
  - Medio: transferencia, con voucher (imagen o PDF de hasta 5 MB), referencia y fecha de pago. «Tarjeta» queda reservado para cuando exista la pasarela (P-43).
  - Estados: Pendiente, Aprobado, Rechazado y Anulado (la empresa lo anula mientras está Pendiente).
  - El monto es en US$ sin impuesto, igual al precio que muestran los planes y los espacios (regla 7).
  - Las solicitudes de cambio de plan de la Fase 1 se copian a `cobros`. La tabla `solicitudes_plan` queda como respaldo.
- **D-7 Membresía pagada:** la empresa elige un plan con precio y los meses (1, 3, 6 o 12).
  - Si paga el **mismo plan**, es una renovación: se suma desde la fecha en que vence.
  - Si paga **otro plan**, el cambio se hace al aprobar el cobro y rige desde ese día.
  - Nuevo dato `plan_hasta` en compradores y fabricantes. Al vencer, la empresa vuelve al plan inicial sin perder datos (tarea diaria `membresias:vencer`). Avisa 7 días antes y 1 día antes.
  - Un plan asignado por JCB a mano (desde Compradores o Fabricantes, o antes de F2-5) no tiene fecha y no vence.
  - El plan gratis no se paga: es al que se vuelve al vencer.
  - Una empresa tiene como máximo un cobro de membresía Pendiente a la vez.
  - Con un premio de referidos vigente: si paga un plan igual o menor que el del premio, el premio sigue y el plan pagado queda como su plan base (al terminar el premio vuelve a él). Si paga uno mayor, el premio termina y rige el plan pagado.
- **D-8 Moneda (P-44):** la empresa paga en US$ o en soles. En soles se usa el último tipo de cambio que registró Finanzas (en Membresías). Si no hay ninguno, solo se ofrece US$. El cobro guarda el tipo de cambio y el monto en soles.
- **D-9 Cupones (P-46):**
  - Datos: código, descripción, %, vigencia desde y hasta, usos máximos, a quién aplica (comprador, fabricante o ambos), «todos los cobros» y activo.
  - «Usos máximos» cuenta empresas distintas. Cada empresa lo usa una vez, salvo que el cupón diga «todos los cobros»: entonces lo puede usar en cada pago.
  - Un cobro Pendiente o Aprobado cuenta como uso; si se rechaza o se anula, el uso se libera.
  - El descuento se aplica al total del pago (precio × meses). Los cupones son solo para la membresía.
  - Un cupón usado no se borra: se desactiva.
- **D-10 Aprobación (P-47):** aprobar o rechazar un cobro pide el nivel «Aprobar». Al aprobar se aplica el plan o se activa la publicidad.
  - Membresías: Administrador, Gerencia y Finanzas (Finanzas sube de «Editar» a «Aprobar», como dice el flujo 3.1).
  - Publicidad: Administrador y Gerencia. Comercial tiene «Editar» (ordena la exposición) y Finanzas «Ver».
- **D-11 Espacios de publicidad (P-48):** tres, con precio por día y cupos configurables en Publicidad.
  - Banner del catálogo: 3 marcas a la vez.
  - Destacado por categoría: 1 marca por categoría.
  - Primeros resultados de búsqueda: hasta 5 marcas.
  - Duración: 7, 15 o 30 días. Los precios iniciales (US$ 10, 8 y 5 por día) son de referencia: JCB los fija antes de usarlo.
- **D-12 Contratación:** el fabricante aprobado, con al menos un producto publicado (en esa categoría, si el espacio es por categoría), elige el espacio, la categoría, la fecha de inicio (hasta 60 días adelante) y los días. Paga con el mismo cobro.
  - Al pedirlo y al aprobarlo se revisa el cupo: las contrataciones aprobadas que se cruzan en fechas no pueden llenar el espacio.
  - Estados: Solicitado, Aprobado (empieza después), Activo, Vencido, Rechazado y Cancelado (el fabricante lo cancela mientras está Solicitado).
  - El estado vigente se calcula con las fechas. La tarea diaria `publicidad:vencer` lo guarda y avisa al fabricante.
- **D-13 Exposición:** siempre con la etiqueta «Publicidad» y separada de «Recomendados para mí», que no cambia.
  - Banner: hasta 3 marcas arriba del catálogo del comprador (web y app), con foto de un producto y enlace a su perfil.
  - Categoría: al filtrar por una categoría, su marca destacada aparece arriba.
  - Búsqueda: al buscar un texto con el orden «Recomendados», los productos que coinciden de las marcas contratadas van primero.
  - Orden: lo fija JCB. Las que no tienen orden rotan al azar en cada carga.
- **D-14 Pantallas:**
  - JCB: «Membresías» con Cobros, Planes, Cupones y Tipo de cambio. Nuevo módulo «Publicidad» con contrataciones, espacios y orden.
  - Comprador y fabricante: «Mi membresía» con el pago (plan, meses, moneda, cupón y voucher) y el historial de cobros.
  - Fabricante: nuevo módulo «Mi publicidad».
  - App (Android): Mi membresía con pago e historial, Mi publicidad del fabricante y el banner en el catálogo.
- Sin pasarela no se construyen la tarjeta, la renovación automática ni la tabla `suscripciones` (P-43, P-45). Se agregan cuando JCB la contrate.

### Diseño de F2-6 (decidido el 12/12/2026, con autorización del cliente para decidir)
- **D-15 Base de conocimiento (P-49):** cada entrada tiene:
  - pregunta, palabras clave, respuesta y a quién aplica (comprador, fabricante o ambos);
  - activo y orden.
  - Vienen cargadas las preguntas frecuentes de Ayuda y las del prototipo, corregidas:
    - el plan se paga y JCB lo activa al verificar el pago (F2-5);
    - los límites de video se leen de los planes con `{videos}`, no van escritos a mano.
- **D-16 Asistente:**
  - **Búsqueda:** compara las palabras de la pregunta con las palabras clave, sin tildes ni mayúsculas, y responde con la entrada de más coincidencias. Sin servicios externos ni costo por consulta.
  - **Sin respuesta:** si nada coincide, lo dice y ofrece «Hablar con un asesor».
  - **Registro:** cada consulta queda guardada con la pregunta, la respuesta dada y si le sirvió (sí o no).
- **D-17 Derivación (P-49):** «Hablar con un asesor» crea un ticket de soporte con la pregunta. La consulta queda enlazada al ticket, y JCB lo responde en Ayuda y soporte, como cualquier ticket.
- **D-18 Pantallas del asistente:**
  - Comprador y fabricante: el asistente va dentro de «Ayuda y soporte» (web y app), no es un módulo aparte.
  - JCB: nuevo módulo «Asistente de ayuda», con dos pestañas:
    - Base de conocimiento: crear, editar, desactivar y probar.
    - Consultas: sin respuesta, derivadas y no útiles, para mejorar la base.
- **D-19 WhatsApp (P-50):** un mensaje por evento de aviso, los mismos de la campana. Cada evento tiene:
  - **Plantilla:** nombre de la plantilla en Meta, idioma, texto con `{nombre}` y `{aviso}`, y activo.
  - **Eventos activos al inicio:** cotización respondida, anticipo y avance de la orden, como en el prototipo.
  - **Modos:** `prueba` (por defecto: registra el mensaje como «Simulado» y no envía), `meta` (envía por la Cloud API de Meta con la plantilla aprobada) y `apagado`.
  - **Cambios de texto:** un texto nuevo debe aprobarlo Meta antes de usarlo en modo `meta`.
- **D-20 Opt-in:**
  - El usuario registra su número de WhatsApp (formato internacional) en «Mi cuenta» y acepta recibir mensajes. La aceptación se guarda con fecha e IP (consentimientos).
  - Elige qué eventos le llegan por WhatsApp, en la misma tabla de notificaciones (columna nueva). Todos empiezan apagados.
  - Sin número aceptado no se envía nada. Puede retirar la aceptación cuando quiera.
- **D-21 Historial:** cada mensaje queda registrado con usuario, número, evento, texto, estado (Simulado, Enviado o Fallido), error y fecha.
  - JCB ve el historial con filtros y puede «Enviar mensaje de prueba» a un número, que también queda registrado.
  - Nuevo módulo «WhatsApp Business» (JCB): Administración y Gerencia con «Aprobar», Comercial con «Ver».
- **D-22 Indicadores de la Fase 2 (P-59, P-62):** se suman a Reportes (con su rango de fechas y su exportación) y al Centro de control.
  - **Cumplimiento de plazos:** órdenes entregadas hasta su fecha comprometida (creación + plazo en días) sobre las entregadas.
  - **Reclamos:** abiertos y vencidos.
  - **Consolidados en curso.**
  - **Modalidad A frente a B:** en cantidad y en valor.
  - **Cobros de membresía y publicidad:** aprobados, con su monto.
  - **Publicidad activa.**
  - **Consultas del asistente:** sin respuesta y derivadas.
  - El Centro de control suma alertas de cobros por verificar y publicidad por aprobar.
- **D-23 Raíz de las palabras en el asistente (E37, 13/12/2026):** además de la coincidencia exacta o por inicio, dos palabras de 5 letras o más coinciden si tienen la misma raíz, quitando terminaciones comunes del español (-ar, -o, -ación, -ando, -s…). Así «cancelo», «cancelar» y «cancelación» van al mismo tema. Sigue sin servicios externos.
- **D-24 Cuentas de prueba sin verificación en dos pasos (15/12/2026):** el personal de JCB sigue obligado a usarla, salvo los correos listados en `DOS_PASOS_EXCEPTUADOS` (configuración del servidor, no de la base). Sirve para una cuenta de prueba compartida por varias personas en el servidor de desarrollo; en producción la lista va vacía. Esa cuenta entra solo con contraseña y puede activar la verificación si quiere.
- **D-25 Anular en lugar de editar o eliminar cotizaciones (E44, 17/12/2026):** el pedido de JCB fue tener «Ver, Editar y Eliminar» en Cotizaciones. El precio y el plazo los pone el fabricante y una cotización aceptada está ligada a su orden, así que JCB no edita ni borra: con nivel «Aprobar» anula las cotizaciones «Solicitada» o «Respondida» sin orden, con un motivo obligatorio. Queda «Anulada» con el motivo y quién la anuló, se avisa a las dos partes, una contraoferta pendiente se cierra y no cuenta en el límite mensual del plan del comprador.

- **D-26 Registro que da confianza (V1, 23/12/2026):** pedido de la reunión del 22/12 y de los documentos de ejemplo del cliente.
  - El teléfono es obligatorio para todos y el RUC del fabricante se valida (11 dígitos). El cargo del contacto es opcional.
  - El fabricante adjunta obligatoriamente la foto de su fábrica, taller o tienda y la carta de responsabilidad firmada, con un modelo para descargar. Son opcionales la constancia de cuenta, la de detracciones, el registro de marca y el logo.
  - La cuenta bancaria es opcional al registrarse, para no frenar el alta, pero si se empieza se completa. Solo la ven el fabricante y JCB. Si cambia, queda en la bitácora y se avisa a quien paga.
  - La aprobación sigue siendo manual: JCB verifica los documentos y puntúa.
- **D-27 Reclamos y tickets con más datos (V3, 23/12/2026):** los casos llevan sobre qué son, prioridad y unidades afectadas; JCB también los abre desde «Reclamos y casos». Los tickets llevan área, prioridad y orden relacionada. La API los acepta sin esos datos para no romper las apps ya instaladas.
- **D-28 Historial de la orden para las tres partes (V4, 23/12/2026):** sale de los datos de la orden y no de la bitácora, así ninguna parte ve montos ni acciones internas de otra. JCB ve además la bitácora con cada usuario. Una orden no se borra: se cancela.
- **D-29 Ver como otro usuario, solo de consulta (V5, 23/12/2026):** solo el Administrador, nunca hacia otro administrador, 60 minutos como máximo y con registro en la bitácora. No se permite actuar en nombre del usuario: así una cotización, un pago o una aceptación siempre son de quien los hizo. El chat y las sesiones quedan fuera.
- **D-30 Formatos e indicaciones por documento (23/12/2026):** cada documento de verificación dice qué debe tener. Los que redacta la empresa tienen un formato en PDF, no en Word, para que no se cambie el texto que se firma. Los que emite otra entidad solo llevan indicaciones. Se definen en `config/documentos_empresa.php`, no en la base, porque cambian junto con el formato. El sistema no valida el contenido: la verificación sigue siendo manual.
- **D-31 Doble control de los pagos (25/12/2026):** Finanzas verifica un anticipo con nivel «Editar» y otra persona con «Aprobar» lo confirma y lo vincula. El Administrador puede hacer ambos pasos, para no detener a un equipo pequeño, y queda señalado en la bitácora. Un número de operación se usa una sola vez. Al fabricante no se le paga más de lo cobrado por la orden, y la mercadería no sale con saldo pendiente. Un pago con errores queda «Observado», no se borra.
- **D-32 Datos para crear una empresa (25/12/2026):** se sigue la lista de JCB. La cuenta bancaria y la de detracciones se piden solo al fabricante, porque el comprador no recibe pagos. La carta es obligatoria para ambos. El fabricante se registra solo con invitación. Reemplaza en D-26 lo que era opcional: el cargo y la cuenta bancaria.
- **D-33 Enlace del primer acceso (25/12/2026):** vale 72 horas, aparte del de recuperar contraseña, que sigue en 60 minutos: la aprobación puede llegar un fin de semana.
- **D-34 Doble control del saldo (25/12/2026):** mismas reglas que el anticipo. Finanzas registra el pago del saldo y otra persona con «Aprobar» en ADVANCE CONTROL lo confirma o lo devuelve con un motivo. Mientras tanto no cuenta como cobrado: la mercadería no sale y no se paga al fabricante con ese dinero. El Administrador puede hacer ambos pasos y queda señalado en la bitácora.
- **D-35 Carrito que termina en cotización (V7, 25/12/2026):** no es una compra, porque el precio lo confirma cada fabricante. Al enviarlo sale una cotización por producto, con las reglas de siempre (pedido mínimo, límite del plan, filtro de contacto). Salen todas o ninguna. Lo comparten los usuarios de la misma empresa.
- **D-36 Impuestos solo informativos (V9, 25/12/2026):** JCB define cada tasa en Configuración; ninguna viene cargada ni activa, para no mostrar cifras inventadas. No cambian el total ni lo que se paga a JCB. El fabricante no los ve.
- **D-37 Enlace de pago de la membresía (V10, 25/12/2026):** de un solo uso y 7 días de vigencia (configurable). Quien paga sube el voucher sin ingresar y JCB lo verifica como cualquier cobro. Solo se guarda la huella del enlace. Se copia y se envía a mano mientras no haya correo. No reemplaza a una pasarela de tarjeta.
- **D-38 Nombres que abren su detalle (25/12/2026):** productos, empresas, cotizaciones y órdenes se abren desde donde se nombran, en una ventana sobre la pantalla. Cada parte ve solo lo que ya podía ver. Órdenes y cotizaciones muestran a quién le toca el siguiente paso.
- **D-39:** número reservado, sin usar.
- **D-40 Cambio de tecnología por partes (25/12/2026):** PostgreSQL, API en Node con TypeScript y web en Next.js, como pide el paquete de gerencia. La API en Node va delante: atiende lo ya migrado y pasa el resto a Laravel, con las mismas rutas y respuestas. Así el sistema funciona completo en cada paso y se puede volver atrás. Una ruta solo pasa a Node cuando responde igual que Laravel.
- **D-41 La web actual queda congelada (25/12/2026):** hasta publicar la de Next.js, `jcb-conecta-frontend` solo recibe correcciones, y cada una se aplica también en `jcb-conecta-web`. Las funciones nuevas van solo en lo nuevo.
- **D-42 Archivos compartidos durante el cambio (25/12/2026):** Laravel y Node usan la misma carpeta privada y la misma firma de enlaces, para no copiar archivos ni romper enlaces ya entregados.
- **D-43 Qué queda en Laravel de empresas y catálogo (25/12/2026):** los PDF del registro, porque dependen de sus plantillas, y guardar los pesos de Recomendaciones, porque comparten tabla con Configuración y una sola parte debe escribirla. La bitácora, los avisos y el plan de cada empresa los escriben ambos hasta terminar el cambio. Los correos y avisos salen después de guardar: si fallan, no se pierde lo guardado.
- **D-44 Qué queda en Laravel hasta retirarlo (26/12/2026):** siete rutas de PDF, porque dependen de sus plantillas, y las tareas programadas, para que no corran dos veces. Reemplaza lo que D-43 dejaba en Laravel sobre los pesos de Recomendaciones: la configuración ya la escribe solo Node. Al cambiarla o al cambiar un permiso, Node borra la copia que guarda Laravel, para que sus PDF usen el valor nuevo.
- **D-45 Dinero en centavos exactos (26/12/2026):** Node calcula con enteros o decimales de la base, nunca con números flotantes. Si difiere un centavo de Laravel, vale el de Node.
- **D-46 El sistema nuevo no depende de Laravel (26/12/2026):** los PDF y las tareas pasan a Node y se retira el paso de solicitudes a Laravel. Reemplaza D-44. El código de Laravel, MySQL, la web anterior y Flutter se conserva hasta publicar lo nuevo en el servidor.
- **D-47 Tareas dentro de la API (26/12/2026):** cada turno queda anotado en la base, con un bloqueo para que no corra dos veces. No hace falta programar nada en el servidor.
- **D-48 Estructura de la base en archivos SQL numerados (26/12/2026):** `jcb-conecta-api/base`. La API aplica los que falten al arrancar y reconoce una base creada con Laravel.
- **D-49 Un número de operación, un solo pago (26/12/2026, E71 y E72):** los pagos que recibe JCB (anticipos, saldos, membresías y publicidad) comparten el control de repetidos. Los pagos a fabricantes tienen el suyo, porque salen de JCB.
- **D-50 Una transacción, una conexión (26/12/2026, E75):** dentro de `transaccion` todo se lee y se guarda con `tx`; usar `base` ahí hace fallar las pruebas. Las tareas programadas son la excepción (`aparte`), porque corren de a una. Toda relación nueva lleva su índice (E77).
- **D-51 Listas por páginas (26/12/2026, E78):** con `?pagina=N` la API filtra, ordena y cuenta en el servidor (`src/paginas.ts`) y devuelve una página más `lista` con totales, tarjetas y opciones de los filtros. Sin `pagina` responde la lista completa, porque la app 1.0.4 la usa así. Una lista nueva de JCB se hace con `paginaPedida` y `paginaDe` en la API y `useListaPaginada` en la web.
- **D-52 Diseño general (26/12/2026):** el logo y los colores se guardan en la tabla `diseno` (una sola fila) y se leen sin ingresar en `GET /api/publico/diseno`. Solo publica el rol administrador, aunque otro rol tenga permiso de editar la configuración. El logo se guarda siempre como PNG, para no servir SVG subidos. `utils/marca.js` corrige los colores que no dejarían leer un texto.
- **D-53 Configuración simple y avanzada (26/12/2026):** `configuracion.basico` marca los parámetros de la vista simple. Una pantalla de configuración nueva usa `useModo` y `SelectorModo`. En la simple siguen a la vista los parámetros avanzados con un cambio sin guardar o un error.
- **D-54 El comprador no presenta documentos (28/12/2026):** lo pidió el usuario. Solo el fabricante adjunta documentos y usa formatos al registrarse. JCB aprueba al comprador con sus datos. Los que ya se adjuntaron se conservan. Reemplaza en D-26, D-30 y D-32 lo referido al comprador. Los documentos de las órdenes no cambian.
- **D-55 El fabricante se registra sin invitación (28/12/2026):** lo pidió el usuario. Crea su cuenta, en la web o en la app, con sus datos, su cuenta bancaria y los documentos obligatorios, y queda «En revisión» hasta que JCB lo evalúa. La invitación sigue disponible, pero es opcional. Reemplaza en D-32 «el fabricante se registra solo con invitación».
- **D-56 La cotización no suma visitas (29/12/2026):** al abrir una cotización, la web consulta la ficha con `origen=cotizacion` y no se registra una visita. Así «más vistos» y las recomendaciones cuentan solo el interés real.
- **D-57 Nota de la muestra (29/12/2026):** el comprador revisa tela, costuras, medidas y color. Lo que falla va en una nota que lee el fabricante, con el filtro de contacto. Es opcional en la API, porque la app instalada no la envía.
- **D-58 Turno y solución de un reclamo (29/12/2026):** JCB pide una solución, el fabricante propone y JCB decide. «Descontar su valor» crea el ajuste al fabricante a su precio, que aprueba otra persona (P-47). No repite el de la inspección ni pasa de lo que falta pagarle. No mueve dinero del comprador. Devoluciones y cancelaciones siguen igual.
- **D-59 Habilitar en un paso (29/12/2026):** confirmar y vincular un anticipo se hacen juntos si el comprador indicó la orden. Se mantienen la separación de personas (D-31), el monto mínimo (E12) y los dos registros en la bitácora.
- **D-60 Tarjetas para todos (29/12/2026):** lo pidió el usuario, porque se entienden mejor a simple vista. Toda lista va en tarjetas, para los tres roles y sin opción de tabla. Excepciones: el estado de cuenta, el detalle del Kardex y la matriz de permisos.
- **D-61 Tarjetas grandes con imagen (29/12/2026):** lo pidió el usuario, con la pantalla «Mis productos» de la demostración como modelo, para que las entienda quien no conoce el sistema. Orden fijo: foto o dibujo de la prenda (o un icono grande si es una empresa o un pago) con el estado encima, nombre, el dato principal en grande, una frase simple, los códigos en letra chica y botones con texto. Una lista nueva usa `components/vida/TarjetaVisual.jsx`, o `Tabla` con `portada`. Siguen en tarjetas compactas los registros internos: bitácora, papelera, movimientos del almacén, tipo de cambio, asistente y WhatsApp.

**Por qué este orden:**
- F2-1 a F2-4 no dependen de proveedores externos: se pueden empezar apenas se respondan las preguntas.
- F2-5 y F2-6 quedan al final para dar tiempo a los contratos de la pasarela y de Meta. Se construyen sin ellos (transferencia y WhatsApp en modo de prueba) y se conectan cuando lleguen.
- El nivel "Aprobar" (F2-1) lo usan los pagos, los ajustes de Kardex y las cancelaciones; por eso va primero.
- La cancelación de órdenes (P-08), que quedó abierta desde la Fase 1, es lo que más afecta la operación diaria.

---

## 8. Fuera de alcance de la Fase 2 (salvo que se pida)
- Integración con SUNAT (facturación electrónica).
- Integración con transportistas para el tracking automático.
- Chatbot con inteligencia artificial.
- Una aplicación móvil nativa.
- Contabilidad (asientos, plan de cuentas).
