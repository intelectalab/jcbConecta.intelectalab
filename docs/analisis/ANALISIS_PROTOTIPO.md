# JCB CONECTA - Análisis del prototipo (paso 1)

Fecha: 06/12/2026. Estado: **aprobado** el 06/12/2026, con todas las propuestas por defecto de la sección 5.

## Decisiones aprobadas (resumen)
- Nombre: **JCB CONECTA** (configurable). Carpetas `jcb-conecta-backend` y `jcb-conecta-frontend`.
- Fase 1 = todo lo de la versión publicada (incluye Planificación, Costeo, escalas, contraoferta y cotizador por tallas). Una sola app adaptable a móvil con las reglas de escritorio.
- Montos (P-02): A = comprador paga valor + comisión; B = precio al comprador = valor x (1 + margen); en ambas JCB paga el valor al fabricante. El % se congela en la orden (P-03).
- Impuestos (P-04): bandera `precio_incluye_impuesto` y tasa configurable; se muestra siempre sin impuesto, con línea de impuesto aparte.
- Anticipo sugerido según la condición de pago (P-06); paso a Aplicado solo automático (P-07); cancelaciones en Fase 2 (P-08).
- Roles (P-05): 7 perfiles internos (Administrador, Gerencia, Comercial, Finanzas, Compras, Almacén, Exportaciones) + Comprador + Fabricante; matriz completa a validar; sin flujo de aprobación interna.
- Estados: se agregan "Rechazado" (fabricante, P-11) y "Vencida" (cotización, P-27); nombres únicos según P-12 a P-16.
- Faltantes aprobados (5.7): ingreso real, dos pasos TOTP para internos (`pragmarx/google2fa`), carga real de archivos con los límites propuestos, PDF con dompdf (factura informativa), Papelera, estados vacíos, tareas programadas, solo US$.
- Base de datos local: MySQL 8.0 en Docker (puerto 3307).
- Pendiente de dato: servidor SMTP. Mientras tanto los correos se escriben en el log (`MAIL_MAILER=log`).

## 0. Fuentes revisadas

| Fuente | Contenido | Observación |
|---|---|---|
| `PROTOTIPO/JCB-CONECTA-prototipo (1).zip` | `index.html` (escritorio), `movil.html`, `assets/*.js` | Marca "JCB CONECTA". Incluye módulos FASE 2 (`fase2.js`, `fase2m.js`). |
| https://gscreativas.com/demo/conecta-peru/ | Mismos archivos, versión más reciente | Marca "CONECTA PERU". Agrega categoría "Accesorios" (4 productos de ejemplo). Quita del menú "Fase 2 (vista previa)" y no carga `fase2.js`/`fase2m.js`. El acceso de administrador entra sin pedir el código de dos pasos. |

Se tomó como base la versión publicada (más reciente). Los módulos FASE 2 solo se inventarían (sección 7) y quedan fuera del alcance.

Archivos funcionales y qué aportan:
- `core.js`: datos de ejemplo y reglas (planes, hitos, comisiones, filtro de chat, recomendaciones, referidos, notificaciones).
- `index.html`: pantallas base de escritorio de los tres roles.
- `pro.js`: Centro de control, Órdenes (tabla y tablero), Expediente 360°, cotizador por tallas y colores, escalas de precio, contraoferta, Planificación, búsqueda global.
- `mas.js`: ingreso, registro, recuperación de contraseña, verificación en dos pasos, evaluación de fabricantes, muestras, estado de cuenta, proveedores, clientes, cuenta y seguridad, ayuda y tickets, comunicados, pestaña Términos.
- `alm.js`: Almacén básico.
- `f1x.js`: Pagos al fabricante y registro económico, Embalaje y envío, apelaciones del chat, tarjeta de privacidad.
- `movil.html`, `prom.js`, `masm.js`: versión móvil de comprador y fabricante.

---

## 1. Pantallas por módulo y rol

Leyenda de roles: **ADM** = personal interno de JCB (con perfil por área), **COM** = comprador, **FAB** = fabricante.

### 1.1 Acceso (público)
| Pantalla | Contenido funcional |
|---|---|
| Ingresar | Correo, contraseña, "Mantener sesión", enlace "¿Olvidaste tu contraseña?". |
| Verificación en dos pasos | Código de 6 dígitos de app autenticadora. Obligatoria para administradores. |
| Recuperar contraseña | Correo y envío de enlace. |
| Crear cuenta (4 pasos) | 0 Tipo de cuenta (Comprador/Fabricante). 1 Datos de la empresa: razón social, RUC (fabricante) o RIF (comprador), país, ciudad, persona de contacto, correo. 2 Documentos (fabricante: Ficha RUC vigente SUNAT, Documento del representante, Fotos del taller; comprador: Registro mercantil/RIF, Cédula del representante, Referencias comerciales opcional). 3 Confirmar y aceptar términos y política de privacidad. 4 "Solicitud enviada". |

### 1.2 Operación (ADM)
| Pantalla | Funciones |
|---|---|
| Centro de control | KPI (Valor transado, Ingreso JCB, Pipeline de cotizaciones, Alertas abiertas), "Requiere atención" (anticipos por verificar, cotizaciones sin responder, órdenes fuera de plan, incidencias abiertas, mensajes retenidos, productos por moderar), Embudo comercial, Valor transado por mes, Red de fabricantes (carga/capacidad, tiempo de respuesta, cumplimiento), Actividad reciente. Botón Buscar (Ctrl+K). |
| Cotizaciones y órdenes | Pestañas Órdenes / Cotizaciones con contador, Exportar CSV. |
| Órdenes | KPI (Valor en curso, Atrasadas, Entregadas, Con incidencia). Vista Tabla (búsqueda, vistas Todas/En producción/En tránsito/Entregadas/Con incidencia/Atrasadas, orden por columna, paginación de 8, exportar) y vista Tablero por hito. |
| Expediente de la orden (360°) | Pestañas Resumen, Costeo, Producción, Documentos, Pagos, Términos, Auditoría. Acciones: Marcar hito, Reportar incidencia, Chat, Registrar pago del saldo, Ver/Imprimir documentos. |
| Planificación | Filtro por fabricante, Cronograma (Gantt) de órdenes activas, Capacidad mensual por fabricante, Calendario de entregas. |
| ADVANCE CONTROL | KPI (Por verificar, Disponibles, Comprometidos, Aplicados), filtro por estado, tabla de anticipos y acciones por estado (Verificar pago, Confirmar, Vincular a orden, Reembolsar, Aplicar, Cerrar). |
| Pagos y registro económico | KPI (Pagado a fabricantes, Órdenes en trading B, Órdenes en intermediación A), tabla por orden (valor, comisión/margen, pagado, saldo), modal de pagos con documentos exigidos por modalidad y registro de pago (importe, comprobante, concepto). |
| Recepción y logística | "Por recibir en JCB" (órdenes despachadas sin recepción) con Registrar recepción (bultos, peso, estado, observaciones); "Estado logístico de las órdenes". |
| Almacén | KPI (Unidades en almacén, Órdenes con mercadería, Movimientos), Saldo por orden, Movimientos recientes, Registrar ingreso (orden, unidades, ubicación, observación), Registrar salida a despacho. |
| Embalaje y envío | Tabla por orden con estado de envío; ficha de embalaje (bultos, peso, dimensiones, observaciones/foto) y de envío (consignatario, destino, ruta, modalidad de transporte, transportista, guía, fecha de salida, fecha de entrega). |
| Chat · revisión | Mensajes retenidos (Aprobar ocultando / Bloquear), Conversaciones activas en supervisión, Apelaciones de usuarios (Aceptar / Rechazar). |

### 1.3 Plataforma (ADM)
| Pantalla | Funciones |
|---|---|
| Fabricantes | Filtro por estado (Todos, Aprobado, En revisión, Invitado, Suspendido), cambio de plan, Aprobar / Suspender / Reactivar, Invitar fabricante (nombre, rubro, correo). |
| Evaluación de fabricantes | Tabla con expediente (n/6 documentos) y puntaje; detalle con 6 documentos verificables y 4 criterios (1 a 5); Aprobar (mínimo 4 documentos y promedio 3,0), Pedir más información, Rechazar. |
| Compradores | Tabla, cambio de plan, Aprobar / Suspender / Reactivar. |
| Membresías | Planes de comprador y de fabricante con precio y límites. |
| Catálogo y videos | Pendientes de moderación (Publicar / Rechazar) y todos los productos. |
| Recomendaciones | Pesos del algoritmo (4 controles) y vista previa por comprador. |
| Programa de referidos | KPI, pestañas Referidos (avanzar estado), Premios canjeados, Ranking, Configuración (puntos, vencimiento, catálogo de premios). |

### 1.4 Control (ADM)
| Pantalla | Funciones |
|---|---|
| Expediente digital | Lista de órdenes para auditoría (se propone unificar con Órdenes, ver P-31). |
| Bitácora de auditoría | Filtro de texto; fecha, usuario, acción, módulo. |
| Equipo y permisos | Usuarios internos (nombre, correo, rol, activar/desactivar), Agregar usuario, Matriz de permisos. |
| Reportes | KPI (Volumen operado, Ingreso JCB estimado, Conversión cotización a orden, Incidencias abiertas), Órdenes por mes, Fabricantes por plan, Modalidad comercial, Top fabricantes por calificación. |
| Configuración | Comisión A, Margen B, filtro del chat, límites de video por plan, accesos. |
| Comunicados | Nuevo comunicado (audiencia, título, mensaje) e historial. |
| Soporte (tickets) | Atender, responder y cerrar tickets. |
| Mi cuenta y seguridad | Ver 1.7. |

### 1.5 Comprador (COM)
| Pantalla | Funciones |
|---|---|
| Inicio | KPI (Cotizaciones del mes / límite, Órdenes en curso, Por aceptar, Anticipos activos), banner Recomienda y gana, Mis compras por mes, Mis favoritos, Recomendados para ti, Mis órdenes, Cotizaciones por responder. |
| Catálogo | Búsqueda, orden (Más recomendados, Menor precio, Mayor precio), precio máximo, fabricante, solo favoritos, categorías. |
| Ficha de producto | Galería, video, precio, pedido mínimo, tallas, colores, fabricante, variantes y disponibilidad, precios por volumen, especificaciones técnicas, similares; Solicitar cotización (cantidad, indicaciones, muestra), Cotización por tallas y colores, Consultar por chat, Guardar en favoritos. |
| Cotización por tallas y colores | Matriz color x talla, Incoterm/entrega, fecha requerida, muestra previa, especificaciones. |
| Recomendados para mí, Mis favoritos | Tarjetas de producto. |
| Fabricantes verificados / perfil | Rubro, calificación, pedidos, productos publicados, opiniones, chat. |
| Mis cotizaciones | Tabla; Aceptar (elige modalidad A/B, queda bloqueada), Rechazar, Ver orden, detalle con escalas y contraoferta. |
| Mis órdenes y Expediente 360° | Igual que ADM con permisos de comprador: registrar anticipo, reportar incidencia, aceptar términos, calificar al fabricante al entregar. |
| Mis anticipos | Registrar anticipo (monto, referencia). |
| Estado de cuenta | Movimientos, saldo, exportar, imprimir. |
| Muestras | Recibí la muestra, Aprobar, Rechazar. |
| Mis proveedores | Recomprar, Escribir. |
| Chat protegido | Conversaciones con fabricantes. |
| Recomienda y gana | Código, enlace, WhatsApp, KPI, Mis referidos, Premios (canjear), Cómo funciona. |
| Mi membresía | Planes y cambio de plan. |
| Mi cuenta y seguridad, Ayuda y soporte | Ver 1.7. |

### 1.6 Fabricante (FAB)
| Pantalla | Funciones |
|---|---|
| Inicio | KPI (Solicitudes nuevas, Órdenes activas, Productos / límite, Calificación), Ventas por mes, Mis productos más vistos, Solicitudes por cotizar, Uso de tu plan. |
| Mis productos | Subir (nombre, categoría, precio, pedido mínimo, tallas, hasta 4 fotos, video con límite por plan), Editar, Pausar/Reactivar, Eliminar. |
| Solicitudes de cotización | Responder con escalas de volumen, plazo, validez, condición de pago; aceptar o mantener precio ante contraoferta. |
| Muestras | Marcar enviada (courier y guía). |
| Mis clientes | Cliente, ciudad, órdenes, valor, última orden. |
| Mis órdenes y Expediente 360° | Marcar hitos de producción (Producción iniciada, Control de calidad, Despachado desde Gamarra), aceptar términos. |
| Planificación y capacidad | Cronograma, capacidad, entregas. |
| Chat protegido, Recomienda y gana, Mi membresía | Igual que comprador. |
| Perfil del fabricante | Razón social, RUC, rubro, punto de producción, estado, miembro desde. |
| Mi verificación | 6 documentos (adjuntar) y evaluación de JCB. |
| Mi cuenta y seguridad, Ayuda y soporte | Ver 1.7. |

### 1.7 Comunes (todos los roles)
- Notificaciones (campana con no leídas, marcar todas como leídas).
- Búsqueda global (Ctrl+K): órdenes, cotizaciones, productos, fabricantes, compradores según rol.
- Mi cuenta y seguridad: Perfil (datos de la empresa, documentos verificados), Notificaciones (6 eventos x App / Correo; WhatsApp es FASE 2), Seguridad (cambiar contraseña con medidor, verificación en dos pasos, sesiones activas), Direcciones de entrega (solo comprador), Plan, Privacidad y tratamiento de datos.
- Ayuda y soporte: Preguntas frecuentes, Primeros pasos (5 por rol), Tickets.
- Cerrar sesión.

### 1.8 Móvil
El prototipo móvil cubre COM y FAB con las mismas funciones (pestañas Inicio, Catálogo/Productos, Pedidos, Chat, Cuenta). Propuesta: **no hacer una app aparte**, sino que el mismo frontend React sea adaptable (responsive) y respete esas pestañas inferiores en pantallas pequeñas. Las diferencias de reglas entre móvil y escritorio (ver P-40) se resuelven con una sola regla.

---

## 2. Modelo de datos deducido

Convenciones: todas las tablas con `created_at`, `updated_at`, `deleted_at` (borrado lógico), `created_by`, `updated_by`. Montos en `decimal(12,2)` con moneda y bandera de impuesto. Códigos visibles generados por el servidor (`CT-`, `OC-`, `AN-`, `MU-`, `MV-`, `TK-`), sin huecos.

### 2.1 Seguridad y organización
| Tabla | Campos principales | Relaciones |
|---|---|---|
| `roles` | nombre, tipo (interno/comprador/fabricante), descripción | 1-N users |
| `modulos` | clave, nombre, sección del menú, ícono, ruta, orden, padre_id | N-N roles vía `rol_modulo` |
| `rol_modulo` | rol_id, modulo_id (y nivel si se aprueba P-05) | |
| `users` | nombre, correo, password, rol_id, comprador_id (null), fabricante_id (null), activo, two_factor_secret, two_factor_confirmed_at, ultimo_acceso | `personal_access_tokens` de Sanctum = "Sesiones activas" |
| `preferencias_notificacion` | user_id, evento, app, correo | |
| `notificaciones` | user_id, texto, enlace, leida_at | |
| `bitacora` | fecha, user_id, acción, módulo, entidad_tipo, entidad_id, ip | Solo inserción, sin borrado |
| `consentimientos` | user_id, documento (términos/privacidad), versión, fecha, ip | |
| `configuracion` | clave, valor, tipo | comisión A, margen B, filtro de chat, pesos de recomendación, puntos de referidos, vencimiento, anticipo sugerido, parámetros de costeo |

### 2.2 Empresas y membresías
| Tabla | Campos principales | Relaciones |
|---|---|---|
| `planes` | tipo (comprador/fabricante), nombre, precio_mensual, moneda, precio_incluye_impuesto, límite cotizaciones/mes, límite productos, video máx. (seg), nivel de recomendación (1-3), etiqueta de recomendaciones, capacidad mensual, descripción, orden | |
| `compradores` | razón social, RIF, país, ciudad, contacto, correo, teléfono, plan_id, plan_base_id, premio_hasta, estado, fecha_alta, código de referido usado | 1-N users, direcciones, cotizaciones, órdenes, anticipos |
| `fabricantes` | razón social, RUC, rubro, punto de producción, ciudad, contacto, correo, teléfono, plan_id, plan_base_id, premio_hasta, estado, calificación (calculada), fecha_alta | 1-N users, productos, documentos, evaluaciones |
| `invitaciones` | fabricante_id, correo, token, vence_at, usada_at | |
| `empresa_documentos` | empresa (polimórfica), tipo de documento, archivo, estado (Pendiente/Verificado), verificado_por, fecha | Documentos del registro y de "Mi verificación" |
| `tipos_documento` | aplica_a (comprador/fabricante), nombre, obligatorio, orden | Los 6 del fabricante y 3 del comprador |
| `evaluacion_criterios` / `fabricante_evaluaciones` | criterio, fabricante_id, puntaje 1-5, evaluador | 4 criterios |
| `direcciones_entrega` | comprador_id, nombre, dirección y ciudad, principal | |

### 2.3 Catálogo
| Tabla | Campos principales |
|---|---|
| `categorias` | nombre, activa (Polos, Blusas, Vestidos, Infantil, Sweaters, Jeans, Playa, Uniformes, Accesorios) |
| `tallas`, `colores` | catálogos para la matriz color x talla |
| `productos` | fabricante_id, categoria_id, nombre, precio_unitario, moneda, precio_incluye_impuesto, pedido_minimo, tallas (texto), video (archivo), video_duracion_seg, composición, gramaje, tejido, cuidado, capacidad_mensual, días de producción, estado, motivo de rechazo |
| `producto_imagenes` | producto_id, archivo, orden (máximo 4, la primera es la principal) |
| `producto_variantes` | producto_id, color_id, talla_id, stock declarado |
| `producto_vistas` | producto_id, comprador_id, fecha (para "más vistos") |
| `favoritos` | comprador_id, producto_id |

### 2.4 Motor comercial
| Tabla | Campos principales |
|---|---|
| `cotizaciones` | código CT, comprador_id, fabricante_id, producto_id, cantidad, indicaciones, solicita_muestra, incoterm, fecha_requerida, especificaciones, orden_origen_id (recompra), estado, precio_unitario, precio_incluye_impuesto, plazo_dias, validez_dias, condición de pago, respondida_at |
| `cotizacion_variantes` | cotizacion_id, color, talla, cantidad |
| `cotizacion_escalas` | cotizacion_id, desde_cantidad, precio |
| `contraofertas` | cotizacion_id, precio propuesto, comentario, estado |
| `muestras` | código MU, cotizacion_id, estado, courier y guía, fechas de cada estado |
| `ordenes` | código OC, cotizacion_id, comprador_id, fabricante_id, producto_id, cantidad, precio_unitario, precio_incluye_impuesto, modalidad (A/B), porcentaje JCB congelado, hito_actual (0-6), fecha_entrega_prometida, saldo_pagado_at |
| `orden_hitos` | orden_id, número (1-6), fecha planificada, fecha real, user_id |
| `orden_evidencias` | orden_id, hito, archivo (fotos y video de producción) |
| `orden_terminos` | orden_id, parte (comprador/fabricante), user_id, fecha, ip |
| `incidencias` | orden_id, descripción, reportada_por (Comprador/JCB), user_id, estado, resolución, resuelta_por |
| `calificaciones` | orden_id (única), fabricante_id, estrellas, comentario |
| `chat_hilos` | comprador_id, fabricante_id, referencia (Consulta / CT / OC) |
| `chat_mensajes` | hilo_id, emisor (c/f), user_id, texto original, texto publicado, estado, motivo de retención, revisado_por |
| `chat_apelaciones` | mensaje_id, motivo, estado |

### 2.5 Finanzas y logística
| Tabla | Campos principales |
|---|---|
| `anticipos` | código AN, comprador_id, orden_id (único, nulo hasta vincular), monto, moneda, referencia, comprobante (archivo), fecha, estado |
| `pagos_fabricante` | orden_id, fecha, importe, comprobante (texto y archivo), concepto, registrado_por |
| `recepciones` | orden_id (única), fecha, bultos, peso_kg, estado, observaciones |
| `ubicaciones` | código (A-01 ... Zona de despacho) |
| `almacen_movimientos` | código MV, orden_id, tipo (Ingreso / Salida a despacho), cantidad, ubicacion_id, detalle, fecha |
| `envios` | orden_id, bultos, peso, dimensiones, observaciones, foto, consignatario, destino, ruta, vía (Aérea/Marítima/Terrestre), transportista, guía, fecha_salida, fecha_entrega |

### 2.6 Programa de referidos, soporte y comunicación
| Tabla | Campos principales |
|---|---|
| `referidos` | empresa que recomienda (polimórfica), nombre de la empresa recomendada, tipo (Comprador/Fabricante), contacto, empresa registrada (cuando existe), estado, puntos, fecha |
| `premios` | nombre, puntos, tipo (upgrade/beneficio), meses, para (C/F/CF) |
| `canjes` | empresa, premio_id, puntos, fecha, estado, vigente_hasta |
| `tickets`, `ticket_mensajes` | código TK, user_id, asunto, estado; mensaje, emisor |
| `comunicados` | audiencia, título, mensaje, cuentas enviadas |
| `primeros_pasos` | user_id, paso, completado |

### 2.7 Catálogos de estados (etiquetas exactas del prototipo)
| Entidad | Estados | Quién cambia |
|---|---|---|
| Fabricante | Invitado, En revisión, Aprobado, Suspendido | ADM; registro crea En revisión |
| Comprador | Pendiente, Activo, Suspendido | ADM |
| Usuario interno | Activo, Suspendido | ADM |
| Producto | En revisión, Publicado, Rechazado, Pausado | FAB sube/pausa; ADM modera |
| Cotización | Solicitada, Respondida, Aceptada, Rechazada | COM solicita/acepta/rechaza; FAB responde |
| Contraoferta | Pendiente, Aceptada, Rechazada | COM propone; FAB decide |
| Muestra | Solicitada, Enviada, Recibida, Aprobada, Rechazada | FAB envía; COM recibe y decide |
| Orden (etapa) | Pendiente de anticipo, Anticipo confirmado, Producción iniciada, Control de calidad, Despachado desde Gamarra, Recibido en JCB, Entregado al comprador | ver flujo 3.4 |
| Anticipo | Pendiente, En verificación, Confirmado, Comprometido, Aplicado, Reembolsado, Cerrado | COM registra; ADM el resto |
| Incidencia | Abierta, Resuelta | COM/ADM abren; ADM resuelve |
| Recepción | Conforme, Con observaciones | ADM |
| Mensaje retenido | Pendiente, Aprobado, Bloqueado | Sistema retiene; ADM revisa |
| Apelación | Pendiente, Aceptada, Rechazada | Usuario apela; ADM decide |
| Referido | Invitado, Registrado, En evaluación, Calificado, Rechazado | ADM |
| Canje | Aplicado | Sistema |
| Ticket | Abierto, Respondido, Cerrado | Usuario/ADM |
| Envío (calculado) | Sin datos, Embalada, En tránsito, Entregada | según ficha de envío |
| Saldo de la orden (calculado) | Programado, Por cobrar, Pagado | según hito y pago |
| Riesgo (calculado) | En plazo, Riesgo N d, Atrasada N d, Incidencia, Entregada | según plan de fechas |

Dependencias que se recalculan en el evento `updated` del modelo: anticipo Comprometido pasa a Aplicado cuando la orden llega a "Entregado al comprador"; la orden pasa a "Anticipo confirmado" cuando se le vincula un anticipo; la calificación del fabricante se recalcula al registrar una calificación; el plan vuelve a `plan_base` cuando vence `premio_hasta`.

---

## 3. Flujos principales

### 3.1 Alta de empresas
1. Fabricante: ADM invita (nombre, rubro, correo) y queda **Invitado**; o el fabricante se registra solo y queda **En revisión**.
2. El fabricante adjunta documentos (registro o "Mi verificación").
3. ADM evalúa: verifica documentos y puntúa 4 criterios. **Aprobar** exige 4 documentos verificados y promedio de 3,0 o más. "Pedir más información" lo deja En revisión; "Rechazar" lo deja Suspendido (ver P-11).
4. Comprador: se registra y queda **Pendiente**; ADM lo aprueba (**Activo**) o lo suspende.
5. Solo fabricantes Aprobados publican y aparecen en el catálogo; solo compradores Activos cotizan.

### 3.2 Catálogo
1. FAB sube producto (límite de productos y de duración de video según plan) y queda **En revisión**.
2. ADM lo **Publica** o lo **Rechaza**.
3. FAB puede **Pausar**; al reactivar vuelve a **En revisión**.

### 3.3 Cotización y orden
1. COM solicita cotización (simple o por tallas y colores) respetando el pedido mínimo y el límite mensual de su plan. Queda **Solicitada**. Si pidió muestra, se crea la muestra **Solicitada**.
2. FAB responde con escalas de precio, plazo, validez y condición de pago. Queda **Respondida**.
3. COM puede enviar una contraoferta; FAB la acepta (cambia el precio) o mantiene su precio.
4. COM **Acepta** eligiendo modalidad **A · Intermediación** (comisión) o **B · Trading** (margen); la modalidad queda bloqueada y se crea la orden (Pendiente de anticipo). O la **Rechaza**.
5. Comprador y fabricante aceptan los términos TRADE PROTECT de la orden.

### 3.4 ADVANCE CONTROL y TRADE PROTECT
1. COM registra el anticipo (monto y referencia): **Pendiente**.
2. ADM: Verificar pago (**En verificación**), Confirmar (**Confirmado**), Vincular a una orden del mismo comprador sin anticipo (**Comprometido**; la orden pasa al hito 1 "Anticipo confirmado"). Un anticipo Confirmado puede **Reembolsarse**.
3. FAB marca hitos 2 a 4: Producción iniciada, Control de calidad, Despachado desde Gamarra.
4. ADM registra la recepción en almacén (hito 5 "Recibido en JCB") y el ingreso al almacén; luego embalaje, envío y salida a despacho.
5. ADM marca "Entregado al comprador" (hito 6); el anticipo pasa a **Aplicado** y luego ADM lo **Cierra**.
6. COM califica al fabricante (una vez por orden).
7. Incidencias: COM o ADM las reportan en cualquier momento; ADM las resuelve.
8. Pagos al fabricante: ADM registra pagos con comprobante hasta cubrir el valor de la orden.

### 3.5 Chat protegido
1. COM y FAB conversan (consulta general, cotización u orden).
2. Si un mensaje contiene teléfono, correo, canal externo o enlace, se retiene (**Pendiente**) y no llega.
3. ADM lo **Aprueba ocultando** los datos o lo **Bloquea**. El usuario puede apelar; ADM acepta o rechaza la apelación.

### 3.6 Recomienda y gana
1. COM o FAB recomienda una empresa (o comparte su código): **Invitado**.
2. ADM avanza: Registrado, En evaluación, **Calificado** (suma puntos: 100 por comprador, 150 por fabricante, configurables) o Rechazado.
3. La empresa canjea puntos por premios: subir de plan por 1, 3 o 12 meses (vuelve a su plan al vencer) o beneficios.

---

## 4. Indicadores: regla y consulta

Cada indicador tendrá una regla escrita y un único método en un Service (`IndicadoresService`, `OrdenesService`, `AnticiposService`, etc.) usado por el panel y por el módulo de detalle. Ninguna serie con valores fijos. Las reglas siguientes son las del prototipo; donde el prototipo usa un dato fijo o una regla dudosa se marca la propuesta.

### 4.1 Centro de control / Dashboard (ADM)
| Indicador | Regla del prototipo | Propuesta |
|---|---|---|
| Valor transado | Suma de cantidad x precio de todas las órdenes | Igual, excluyendo órdenes borradas; filtro por rango de fechas (P-20). |
| Ingreso JCB (comisión + margen) | Suma de valor x % (A: comisión, B: margen) | Usar el % congelado en la orden (P-03). |
| Pipeline de cotizaciones | Suma de precio x cantidad de cotizaciones Respondidas | Igual. |
| Alertas abiertas / críticas | Anticipos Pendiente o En verificación + cotizaciones Solicitadas + órdenes con riesgo + incidencias Abiertas + mensajes retenidos Pendientes + productos En revisión | Corregir el filtro de mensajes (usa un campo inexistente y cuenta también los ya revisados). |
| Embudo comercial | Solicitudes, Cotizadas (con precio), Aceptadas, Con anticipo confirmado, En producción o más (hito 1 o más), Entregadas; % sobre etapa anterior | "Con anticipo confirmado" = orden con anticipo vinculado en estado Comprometido o Aplicado. |
| Valor transado por mes | Jun-Oct fijos; noviembre = total histórico | Suma por mes de la fecha de la orden, últimos 6 meses. |
| Red de fabricantes: carga / capacidad | Unidades de órdenes activas / capacidad del plan (1500/5000/12000) | Capacidad en `planes` (configurable). |
| Red de fabricantes: Resp. (h) y Cumpl. | Generados al azar | Resp. = promedio de horas entre solicitud y respuesta de cotización; Cumpl. = % de hitos completados en o antes de su fecha plan. (P-21) |
| Fabricantes activos (dashboard base) | Fabricantes Aprobados; "en proceso de ingreso" = Invitados + En revisión | Igual. |
| Compradores | Activos; pendientes de aprobación | Igual. |
| Órdenes en curso | Órdenes con hito menor a 6 | Igual. |
| Anticipos por gestionar | Pendiente + En verificación | Igual. |
| Mensajes en revisión | Retenidos Pendientes | Igual. |
| Órdenes por etapa (dona) | Pendiente de anticipo (0), En fabricante (1-3), En tránsito / recibida en JCB (4-5), Entregadas (6) | Igual. |

### 4.2 Órdenes y expediente
| Indicador | Regla |
|---|---|
| Valor en curso | Suma de valor de órdenes con hito menor a 6. |
| Atrasadas | Órdenes no entregadas con días de atraso mayor a 0 respecto a la fecha plan del siguiente hito (P-22 sobre el umbral). |
| Entregadas | Hito 6. |
| Con incidencia | Al menos una incidencia Abierta. |
| Plan de fechas | Fecha del hito i = fecha de la orden + desfase[i] x (plazo/24) + 2 días, con desfases 0, 3, 10, 14, 17, 24. Entrega prometida = fecha del hito 6. Se guarda en `orden_hitos.fecha_plan` al crear la orden. |
| Fecha real | Prototipo: inventada. Propuesta: fecha en que se registró el hito. |
| Riesgo | Entregada / Incidencia / Atrasada N d (más de 3) / Riesgo N d (1 a 3) / En plazo. |
| Costeo | kg = cantidad x 0,28; flete = kg x 4,2; seguro = (valor + JCB) x 0,5 %; costo puesto = mercadería + flete + seguro. Parámetros a `configuracion` (P-23). |
| Cobertura de pagos | Anticipo / total; saldo = total - anticipo (P-02 define el total). |
| Avance | Hitos completados / 6. |

### 4.3 ADVANCE CONTROL y finanzas
| Indicador | Regla |
|---|---|
| Por verificar | Suma de montos Pendiente + En verificación. |
| Disponibles | Suma de montos Confirmado (sin orden). |
| Comprometidos | Suma de montos Comprometido. |
| Aplicados | Suma de montos Aplicado. |
| Pagado a fabricantes | Suma de pagos registrados de órdenes con hito 1 o más. |
| Órdenes en trading (B) / intermediación (A) | Conteo por modalidad. |
| Saldo por pagar al fabricante | Valor de la orden - pagado (sin negativos; no se permite pagar de más). |
| Estado de cuenta: Anticipos confirmados | Suma de anticipos Confirmado, Comprometido, Aplicado. |
| Estado de cuenta: Órdenes | Suma de (valor + comisión) por orden (P-02). |
| Estado de cuenta: Saldo por pagar | Cargos - anticipos. Propuesta: restar solo anticipos Confirmado, Comprometido o Aplicado (el prototipo resta todos, incluso Pendientes y Reembolsados). |

### 4.4 Operación y almacén
| Indicador | Regla |
|---|---|
| Por recibir en JCB | Órdenes con hito 4 o más sin recepción. |
| Unidades en almacén | Suma de (ingresos - salidas) por orden. |
| Órdenes con mercadería | Órdenes con saldo mayor a 0. |
| Movimientos | Ingresos + salidas. |
| Capacidad mensual (Planificación) | Carga / capacidad; rojo más de 85 %, ámbar más de 60 %. |

### 4.5 Reportes
| Indicador | Regla |
|---|---|
| Volumen operado | Igual a Valor transado (misma consulta). |
| Ingreso JCB estimado | Igual a Ingreso JCB (misma consulta). |
| Conversión cotización a orden | Aceptadas / total de cotizaciones. |
| Incidencias abiertas | Conteo Abierta. |
| Órdenes por mes | Prototipo: fijo. Propuesta: conteo por mes de creación. |
| Fabricantes por plan | Aprobados agrupados por plan. |
| Modalidad comercial | Conteo A vs B. |
| Top fabricantes | 5 con mayor calificación. |

### 4.6 Comprador y fabricante
| Indicador | Regla |
|---|---|
| Cotizaciones del mes | Cotizaciones del comprador en el mes calendario actual / límite del plan (Premium sin límite). Prototipo usa el mes fijo "2026-11" y cuenta también las rechazadas (P-24). |
| Órdenes en curso / total | Hito menor a 6 / todas. |
| Por aceptar | Cotizaciones Respondidas. |
| Anticipos activos | Suma de Pendiente, En verificación, Confirmado, Comprometido. |
| Mis compras por mes | Prototipo: fijo. Propuesta: valor de órdenes por mes. |
| Solicitudes nuevas (FAB) | Cotizaciones Solicitadas del fabricante. |
| Productos (FAB) | Productos propios / límite del plan. |
| Calificación (FAB) | Promedio de calificaciones; "N pedidos" = órdenes entregadas (P-25). |
| Ventas por mes (FAB) | Prototipo: fijo. Propuesta: valor de sus órdenes por mes. |
| Mis productos más vistos (FAB) | Prototipo: vistas y cotizaciones fijas. Propuesta: `producto_vistas` del mes y cotizaciones del mes por producto. |
| Puntaje de recomendación (% en tarjetas) | 100 x (40 x afinidad + 30 x plan/3 + 20 x calificación/5 + 10 x novedad) / suma de pesos; afinidad 1 si el comprador ya cotizó esa categoría, si no 0,35; novedad 0,4 si el producto ya fue cotizado por alguien, si no 1. Pesos configurables. |
| Muestras por estado | Conteo por estado. |

### 4.7 Referidos
| Indicador | Regla |
|---|---|
| Puntos disponibles | Puntos de referidos Calificados - puntos canjeados (propuesta: excluir los vencidos según meses de vencimiento; el prototipo no los vence). |
| Nivel | Calificados: 0 Nuevo, 1 Aliado, 3 Impulsor, 6 Embajador, 10 Embajador Oro. |
| Empresas recomendadas / Calificadas / % conversión / Por evaluar / Puntos entregados | Conteos y suma sobre `referidos`. |

---

## 5. Contradicciones y preguntas

Se numeran P-nn. Las marcadas **[Bloquea]** cambian el modelo de datos y necesitan respuesta antes de la entrega correspondiente. Cada una trae una propuesta por defecto.

### 5.1 Alcance y marca
- **P-01 [Bloquea] Nombre del sistema.** El zip y tu mensaje dicen "JCB CONECTA"; la versión publicada dice "CONECTA PERU" en títulos, textos, documentos y la política de privacidad. Propuesta: JCB CONECTA, configurable.
- **P-40 Móvil.** Hay reglas distintas entre móvil y escritorio (el móvil no permite rechazar cotizaciones, tiene un formulario de respuesta simple con plazo 20 y otro con escalas con plazo 18, 3 fotos en lugar de 4, sin campo Tallas al subir producto, textos distintos). Propuesta: una sola regla, la de escritorio, y una sola app adaptable.
- **P-41 Alcance de Fase 1.** Se asume Fase 1 = todo lo de la versión publicada (incluye `pro.js`, `mas.js`, `alm.js`, `f1x.js`). Confirmar si Planificación, Costeo, escalas de precio, contraoferta y cotizador por tallas entran en Fase 1.

### 5.2 Modelo comercial y montos
- **P-02 [Bloquea] Qué paga el comprador.** El "Total" de la orden es cantidad x precio, pero Estado de cuenta, Costeo, Pagos y los documentos suman la comisión JCB al total, también en modalidad A. Además, en Pagos al fabricante JCB paga el 100 % del valor al fabricante en ambas modalidades, y en modalidad A los documentos exigidos hablan de "Factura del fabricante al comprador". ¿En A el comprador paga precio + comisión a JCB y JCB paga al fabricante? ¿En B el precio al comprador ya incluye el margen? Propuesta: A = comprador paga valor + comisión; B = precio de venta al comprador = valor x (1 + margen); en ambas JCB paga el valor al fabricante.
- **P-03 Comisión congelada.** Hoy el % se lee de la configuración actual: si se cambia, cambian órdenes ya "bloqueadas". Propuesta: guardar el % en la orden al aceptar.
- **P-04 [Bloquea] Impuestos (regla 7).** El prototipo no menciona IGV ni otro impuesto; todo está en US$. ¿Los precios del fabricante incluyen IGV? ¿Las membresías? Propuesta: guardar `precio_incluye_impuesto` y una tasa configurable; mostrar siempre "sin impuesto" con una línea aparte de impuesto.
- **P-06 Anticipo.** El formulario sugiere 30 % del total; la respuesta del fabricante ofrece condiciones 50/50, 70/30 o 100 % que no se usan en ningún cálculo; los datos de ejemplo tienen anticipos de 30 %, 40 % y 50 %. Propuesta: el anticipo sugerido sale de la condición de pago aceptada, con mínimo configurable.
- **P-07 Aplicar anticipo.** Un anticipo Comprometido pasa a Aplicado de forma automática al entregar y también con un botón "Aplicar" en cualquier momento. Propuesta: solo automático; el botón se quita.
- **P-08 Cancelación y reembolso.** No hay forma de cancelar una orden; solo se reembolsa un anticipo Confirmado (no Comprometido). ¿Qué pasa si una orden se cae después de vincular el anticipo? Propuesta: dejarlo para Fase 2 (Reclamos, devoluciones y cancelaciones).
- **P-09 Accesorios con precio 0.** La versión publicada tiene 4 accesorios con precio US$ 0,00 y pedido mínimo 1, pero el formulario exige precio mayor a 0. ¿Son productos "a consultar"? Propuesta: precio obligatorio; si se necesita "precio a consultar", agregarlo como opción.
- **P-10 Membresías en Fase 1.** El usuario cambia de plan con un clic ("demo") sin pagar; la pasarela es Fase 2. Propuesta: en Fase 1 el usuario solicita el cambio y ADM lo aplica al registrar el pago; precios y límites editables en `planes`.

### 5.3 Estados con dos nombres o sin destino
- **P-11** "Rechazar" en Evaluación deja al fabricante **Suspendido**. ¿Agregamos estado "Rechazado"? Propuesta: sí.
- **P-12** Etapa 0 de la orden se llama "Pendiente de anticipo", "Esperando anticipo", "Pendiente anticipo" y "Sin anticipo / sin iniciar"; además el expediente muestra "Anticipo confirmado" en órdenes sin anticipo. Propuesta: "Pendiente de anticipo".
- **P-13** "Entregado al comprador" (hito), "Entregado" (etapa y tablero), "Entregada" (riesgo y envío). "Despachado desde Gamarra" frente a "Despachado". Propuesta: usar siempre el nombre del hito.
- **P-14** El hito 1 se llama "Anticipo confirmado" pero se cumple cuando el anticipo está **Comprometido** (vinculado), no "Confirmado". Propuesta: mantener el nombre y documentar la regla.
- **P-15** Muestras guarda "Aprobada/Rechazada" y muestra "Aprobado/Rechazado". Propuesta: "Aprobada/Rechazada".
- **P-16** Estado de cuenta usa el estado "Facturada" para las órdenes, que no existe. Propuesta: mostrar la etapa de la orden.
- **P-17** El dato de ejemplo OC-2611-015 tiene anticipo AN-0104 vinculado, pero AN-0104 está "En verificación" sin orden. Confirma la regla: la orden solo tiene anticipo cuando este está Comprometido.

### 5.4 Reglas que chocan
- **P-18 Hito "Recibido en JCB".** Se puede marcar con el botón de hitos sin registrar la recepción (queda sin acta), y hay dos registros paralelos: Recepción (bultos, peso) y Almacén (unidades, ubicación). Propuesta: el hito 5 solo se marca al registrar la recepción, y esa misma acción crea el ingreso al almacén.
- **P-19 Términos.** El prototipo dice "La producción no se inicia hasta que el fabricante acepte los términos", pero no se aplica. Propuesta: bloquear el hito 2 hasta que ambas partes acepten.
- **P-20 Envío y hitos.** El estado de envío (Embalada, En tránsito, Entregada) no se sincroniza con los hitos ni con el almacén (OC-2610-009 figura Entregada al comprador, En tránsito en envíos y con 240 u. en almacén). Propuesta: la fecha de entrega del envío marca el hito 6; la salida a despacho requiere ficha de envío.
- **P-22 Atrasadas.** El KPI y el filtro cuentan atraso mayor a 0 días, pero la etiqueta "Atrasada" aparece con más de 3 días. Una orden sin anticipo figura atrasada a los 5 días aunque la demora sea del comprador. Propuesta: Atrasada = más de 3 días; no contar como atraso del fabricante el hito 0.
- **P-24 Límite de cotizaciones.** ¿Cuentan las rechazadas? Propuesta: sí, cuenta toda solicitud del mes calendario.
- **P-25 Calificación.** El promedio se calcula con "pedidos" (`ped`) como si fuera número de calificaciones. Propuesta: promedio real de `calificaciones` y "pedidos" = órdenes entregadas.
- **P-26 Contraoferta.** Solo una por cotización; el comprador puede aceptar la cotización mientras la contraoferta está pendiente; aceptarla no ajusta las escalas. Propuesta: bloquear "Aceptar" con contraoferta pendiente; recalcular la escala vigente.
- **P-27 Validez de la oferta.** Se pide "Validez (días)" pero nunca vence. ¿Agregamos el estado "Vencida"? Propuesta: sí, la cotización Respondida vence y no se puede aceptar.
- **P-28 Fabricante no puede rechazar** una solicitud de cotización. ¿Se agrega? Propuesta: no, salvo que lo pidas.
- **P-29 Incidencias.** Los términos dicen "dentro de las 72 horas de la recepción", sin control. El fabricante no puede responder ni reportar. Propuesta: aplicar el plazo de 72 h para el comprador y permitir al fabricante comentar.
- **P-30 Edición de producto publicado.** Cambiar el precio se publica de inmediato, pero reactivar un producto pausado lo manda a revisión. Propuesta: mantener ese comportamiento (precio inmediato, con bitácora).
- **P-31 Pantallas duplicadas.** "Expediente digital" y la pestaña Órdenes de "Cotizaciones y órdenes" repiten la página "Órdenes". Propuesta: dejar "Órdenes" y "Cotizaciones" como pantallas separadas y quitar las duplicadas.
- **P-32 Colisión de menú.** En el fabricante, "Planificación y capacidad" reemplaza a "Mi membresía" (mismo id); el comprador ve "Planificación" en el título de su membresía. Propuesta: dos opciones de menú separadas.
- **P-33 Funciones que el expediente 360° perdió.** Al reemplazar la ventana de orden se pierden: Resolver incidencia (ADM), Calificar fabricante (COM), Registrar anticipo prellenado, datos de recepción y 4 documentos (Comprobante de anticipo, Fotos de producción, Informe de control de calidad, Constancia de entrega). Propuesta: incluirlos en el expediente.
- **P-34 Información sensible.** Costeo, Pagos y Auditoría del expediente muestran a comprador y fabricante la comisión o margen de JCB, el valor del fabricante y eventos internos. Propuesta: Costeo completo y Auditoría solo para ADM; el comprador ve su total y el fabricante su valor.
- **P-35 Búsqueda global** muestra al comprador productos no publicados y fabricantes no aprobados con la marca "Verificado por JCB". Propuesta: mismos filtros que el catálogo.
- **P-36 Filtro del chat.** El patrón de teléfono también retiene fechas como 2026-11-12; la contraoferta, las especificaciones y las notas de la cotización no pasan por el filtro. Propuesta: excluir fechas y aplicar el filtro a todo texto libre que vea la contraparte.
- **P-37 Apelaciones.** ADM puede aceptar apelaciones, pero no hay pantalla para que el usuario apele, y aceptar no publica el mensaje. Propuesta: botón "Apelar" en el aviso de mensaje retenido; aceptar publica con datos ocultos.
- **P-38 Registro de comprador** no crea el comprador (solo notifica). Propuesta: crear en estado Pendiente con su usuario.
- **P-39 Comunicados** llegan a compradores en cualquier estado (incluso Pendiente) pero solo a fabricantes Aprobados. Propuesta: solo cuentas activas/aprobadas.

### 5.5 Roles y permisos
- **P-05 [Bloquea] Roles internos.** Equipo y permisos define 7 perfiles (Administrador, Gerencia, Comercial, Finanzas, Compras, Almacén, Exportaciones); Configuración muestra otros 3 (Administrador JCB, Operaciones, Soporte). La matriz solo cubre 9 módulos y no incluye Almacén, Pagos, Embalaje, Evaluación, Comunicados, Soporte, Membresías, Referidos ni Reportes (el perfil Almacén no tiene acceso a "Almacén"). La descripción "comercial solicita, finanzas verifica, gerencia aprueba excepciones y compras emite la orden" no corresponde a ningún flujo (la orden se crea sola al aceptar). Propuesta: 7 perfiles internos + Comprador + Fabricante; matriz completa que te enviaré para validar; sin flujo de aprobación interna en Fase 1.
- **P-42 Usuarios por empresa.** El prototipo muestra un contacto por empresa. ¿Una empresa puede tener varios usuarios? Propuesta: sí en el modelo (users.comprador_id / fabricante_id), uno en la interfaz de Fase 1.

### 5.6 Datos fijos o inventados en la interfaz (no se copiarán)
- **P-21** Series mensuales fijas (Volumen operado, Órdenes por mes, Mis compras, Ventas por mes), vistas y cotizaciones de "más vistos", tiempo de respuesta y cumplimiento, fechas "reales" de hitos, stock por variante, capacidad y días de producción por producto, especificaciones por categoría (dice "acrílico" para un sweater de alpaca), reseñas fijas de 5 estrellas, fechas fijas (12 y 13 nov), teléfono +58 y RIF por defecto, sesiones e IP fijas. Propuesta: todo sale de la base; stock, especificaciones, capacidad y días de producción los declara el fabricante en la ficha del producto (**campos que no tienen pantalla de captura en el prototipo: necesitan tu aprobación**).
- **P-23** Parámetros de costeo fijos (0,28 kg por prenda, 4,2 US$/kg, 0,5 % de seguro, 60 unidades por bulto) e Incoterm ignorado en el costeo. Propuesta: parámetros en Configuración y el costeo según Incoterm.

### 5.7 Lo que falta y propongo agregar (requiere aprobación)
| Elemento | Motivo |
|---|---|
| Ingreso real con correo y contraseña, límite de intentos, vencimiento de token, cierre por inactividad | Regla 9; el prototipo entra sin validar. |
| Verificación en dos pasos real (TOTP) para ADM | El prototipo la muestra obligatoria. Requiere un paquete adicional (p. ej. `pragmarx/google2fa`). |
| Envío de correos (invitación, recuperación, avisos por correo) | Las preferencias tienen canal "Correo" y la invitación "envía un enlace". Requiere configurar un servidor SMTP. ¿Hay uno? |
| Carga real de archivos | Comprobante de anticipo, documentos de registro y verificación, fotos y video de productos, evidencias de producción, comprobante de pago al fabricante, foto de embalaje. Tipos y tamaños a validar (propuesta: imágenes JPG/PNG/WebP hasta 5 MB, PDF hasta 10 MB, video MP4 hasta 100 MB). |
| Documentos PDF generados (proforma, orden de compra, packing list, factura comercial, guía, acta de recepción, estado de cuenta) | Hoy se imprimen desde el navegador. Propuesta: dompdf. ¿La "Factura comercial" es un documento informativo o debe ser comprobante electrónico SUNAT? Propuesta: informativo. |
| Papelera | Regla 3; no está en el prototipo. Una pantalla por ADM con filtro por entidad y Restaurar. |
| Estados vacíos y mensajes de error | Algunos listados no tienen estado vacío (Pagos, Envíos, Mis productos en móvil). |
| Vencimiento automático de premios y de puntos | Tarea programada diaria. |
| Moneda | Todo en US$. ¿Se necesita mostrar soles? Propuesta: no en Fase 1. |

---

## 6. Orden de construcción propuesto

Cada entrega incluye migraciones, documentación SQL en `docs/DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql`, rutas declaradas en `config/permisos_rutas.php`, pruebas, notas de versión y documento de cambios con capturas.

| Entrega | Contenido | Depende de preguntas |
|---|---|---|
| **E0 Base** | Repositorio `jcb-conecta-backend` / `jcb-conecta-frontend`, idioma español, autenticación (ingreso, límite de intentos, vencimiento, inactividad, recuperación, dos pasos para ADM), roles, módulos, `GET /api/menu`, middleware de permisos y test de rutas, bitácora, configuración, Papelera base, Equipo y permisos, Mi cuenta y seguridad, notificaciones, componentes comunes (tarjeta de indicador, tabla, modal, botón actualizar, estado vacío) | P-01, P-05, P-42 |
| **E1 Empresas** | Planes y Membresías, Crear cuenta (4 pasos con documentos), Invitar fabricante, Evaluación de fabricantes, Mi verificación, Fabricantes, Compradores, Direcciones de entrega, Perfil del fabricante | P-10, P-11, P-38 |
| **E2 Catálogo** | Categorías, Mis productos (fotos, video con límite de plan, variantes, especificaciones), Catálogo y videos (moderación), Catálogo del comprador con filtros, Ficha de producto, Favoritos, Fabricantes verificados, Recomendaciones (pesos), Búsqueda global | P-09, P-21, P-30, P-35 |
| **E3 Motor comercial** | Cotizaciones (simple y por tallas y colores), Responder con escalas, Contraoferta, Rechazar, Muestras, Aceptar con modalidad y crear orden, Términos, Chat protegido, Chat · revisión y apelaciones | P-02, P-03, P-04, P-24, P-26, P-27, P-36, P-37 |
| **E4 Operación** | ADVANCE CONTROL, Órdenes (tabla y tablero), Expediente 360° (resumen, producción con evidencias, documentos PDF, pagos, términos, auditoría), hitos TRADE PROTECT, incidencias, calificación, Planificación | P-06, P-07, P-12 a P-19, P-22, P-29, P-33, P-34 |
| **E5 Logística y finanzas** | Recepción, Almacén, Embalaje y envío, Pagos y registro económico, Costeo, Estado de cuenta, Mis proveedores y recompra, Mis clientes | P-02, P-18, P-20, P-23 |
| **E6 Paneles y red** | Centro de control, Reportes, Inicio de comprador y fabricante, Recomienda y gana y Programa de referidos, Comunicados, Ayuda y soporte (FAQ, primeros pasos, tickets), exportación Excel/PDF, revisión de la versión móvil | P-21, P-25, P-39 |

Los indicadores de E6 se construyen sobre los Services de E3 a E5, para que panel y detalle den el mismo número.

---

## 7. Inventario FASE 2 (fuera de alcance)

Pasarela de pagos y membresías avanzadas, Roles por área y permisos finos (Ver/Editar/Aprobar), Publicidad y posicionamiento, Chatbot, Notificaciones por WhatsApp, Pagos al fabricante con flujo de aprobación, Compras y trading (cadena de la modalidad B), Recepción e inspección completa, Inventario y Kardex, Consolidación y embalaje, Expediente de exportación y tracking, Reclamos/devoluciones/cancelaciones, Tablero de indicadores. Se considerarán en el modelo para no cerrar caminos (por ejemplo, `almacen_movimientos` puede crecer a Kardex), pero no se construyen.
