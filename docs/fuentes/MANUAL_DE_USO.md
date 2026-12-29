# Manual de uso de JCB CONECTA

**JCB CONECTA** · Manual actualizado el 28/12/2026

Este manual explica, paso a paso y con capturas de pantalla, cómo usar la plataforma con cada tipo de usuario: el **personal de JCB** (por área), el **Comprador** (empresas de Venezuela) y el **Fabricante** (talleres de Gamarra, Perú). También explica cómo se registra una empresa nueva.

> Las capturas se tomaron en el servidor de desarrollo con datos de prueba (por ejemplo, el comprador «Comercial Prueba Uno C.A.», el fabricante «Confecciones Prueba SAC» y las órdenes OC-2612-001 a OC-2612-003). Algunas son de versiones anteriores: muestran el diseño previo (texto «JCB CONECTA» en lugar del logo) o la palabra «Incidencias», que hoy se llama **Reclamos y casos**. El botón **Diseño** que aparece en algunas capturas solo lo ven los administradores (ver [5.2.9](#529-diseno-de-la-plataforma)).

> Este manual describe lo que la plataforma hace hoy. Lo que todavía no está disponible se indica en [1.8](#18-lo-que-todavia-no-esta-disponible).

---

## Índice general

1. [Introducción](#1-introduccion)
2. [Acceso a la plataforma e inicio de sesión](#2-acceso-a-la-plataforma-e-inicio-de-sesion)
3. [Contraseña y verificación en dos pasos](#3-contrasena-y-verificacion-en-dos-pasos)
4. [Navegación general](#4-navegacion-general)
5. [Personal de JCB](#5-personal-de-jcb)
6. [Comprador](#6-comprador)
7. [Fabricante](#7-fabricante)
8. [Registro de empresas](#8-registro-de-empresas)
9. [Preguntas frecuentes](#9-preguntas-frecuentes)
10. [Glosario](#10-glosario)
11. [Anexo: pantallas sin captura](#11-anexo-pantallas-sin-captura)

Índice detallado

- 1 Introducción: 1.1 Para qué sirve · 1.2 Tipos de usuario · 1.3 Ciclo de una operación · 1.4 Modalidades A y B · 1.5 Los seis hitos de una orden · 1.6 Estados · 1.7 Reglas generales · 1.8 Lo que todavía no está disponible
- 2 Acceso: 2.1 Requisitos · 2.2 Ingresar · 2.3 Mensajes de error y bloqueos · 2.4 ¿Olvidaste tu contraseña? · 2.5 Crear tu contraseña desde el enlace · 2.6 Cierre de sesión
- 3 Seguridad: 3.1 Reglas de la contraseña · 3.2 Cambiar la contraseña · 3.3 Dos pasos para el personal de JCB · 3.4 Dos pasos para compradores y fabricantes · 3.5 Sesiones activas · 3.6 Privacidad
- 4 Navegación: 4.1 Estructura de la pantalla · 4.2 Menú lateral · 4.3 Búsqueda global · 4.4 Notificaciones · 4.5 Filtros desplegables y tarjetas que filtran · 4.6 Ayuda de cada pantalla · 4.7 Uso en el celular · 4.8 Mensajes, exportaciones y documentos · 4.9 Mi cuenta y seguridad
- 5 Personal de JCB: 5.1 Roles y niveles · 5.2 Dirección y control · 5.3 Comercial · 5.4 Compras · 5.5 Finanzas · 5.6 Almacén y Exportaciones · 5.7 Reclamos y casos
- 6 Comprador: 6.1 Inicio · 6.2 Catálogo y ficha · 6.3 Recomendados, favoritos y fabricantes verificados · 6.4 Mis cotizaciones · 6.5 Muestras · 6.6 Mis órdenes · 6.7 Mis anticipos · 6.8 Reclamos y devoluciones · 6.9 Estado de cuenta · 6.10 Mis proveedores · 6.11 Chat protegido · 6.12 Recomienda y gana · 6.13 Mi membresía · 6.14 Mi cuenta · 6.15 Ayuda y soporte · 6.16 Seguimiento de exportación
- 7 Fabricante: 7.1 Inicio · 7.2 Mis productos · 7.3 Solicitudes de cotización · 7.4 Muestras · 7.5 Mis órdenes · 7.6 Reclamos y devoluciones · 7.7 Mis clientes · 7.8 Mis pagos y saldos · 7.9 Planificación y capacidad · 7.10 Chat protegido · 7.11 Perfil del fabricante y Mi verificación · 7.12 Recomienda y gana, membresía, cuenta y ayuda · 7.13 Mi publicidad
- 8 Registro: 8.1 Crear cuenta · 8.2 Documentos del fabricante · 8.3 Registro por invitación · 8.4 Registro con código de recomendación · 8.5 Qué pasa después

---

## 1. Introducción

### 1.1 Para qué sirve la plataforma

JCB CONECTA une a compradores de Venezuela con fabricantes de confecciones de Gamarra (Lima, Perú). JCB verifica a los fabricantes, resguarda el anticipo del comprador y sigue la producción hasta la entrega. Reúne en un solo lugar:

- El **registro y la verificación** de empresas compradoras y fabricantes, con los documentos del fabricante.
- El **catálogo** de productos de fabricantes aprobados, con fotos, video, variantes y precios por volumen.
- Las **cotizaciones**: solicitud, respuesta con escalas de precio, contraoferta y aceptación.
- Las **órdenes**, con su avance en seis hitos, términos TRADE PROTECT, evidencias de producción y documentos PDF.
- Los **anticipos** del comprador (ADVANCE CONTROL) y los **pagos al fabricante**, con aprobación.
- La **logística**: recepción en JCB, almacén, embalaje, envío y entrega.
- Los **reclamos, devoluciones y cancelaciones**, con plazo en días hábiles.
- Un **chat protegido**, que retiene los mensajes con datos de contacto directo.
- **Membresías**, un programa de **referidos** con premios, **comunicados**, **tickets de soporte** y **reportes**.

### 1.2 Tipos de usuario

| Usuario | Quién es | Qué hace |
|---|---|---|
| **Comprador** | Empresa de Venezuela | Explora el catálogo, pide cotizaciones y muestras, acepta ofertas, paga el anticipo, sigue sus órdenes, abre reclamos y califica al fabricante. |
| **Fabricante** | Taller de Gamarra | Publica productos, responde cotizaciones, envía muestras, acepta los términos, marca los hitos de producción y cobra a JCB. |
| **Personal de JCB** | Equipo interno | Verifica empresas, modera el catálogo, controla anticipos y pagos, recibe y despacha la mercadería, atiende casos y tickets y configura la plataforma. |

El personal de JCB tiene uno de siete roles: **Administrador**, **Gerencia**, **Comercial**, **Finanzas**, **Compras**, **Almacén** y **Exportaciones**. Cada rol ve solo los módulos que le corresponden, con un nivel **Ver**, **Editar** o **Aprobar** (ver [5.1](#51-roles-de-jcb-y-niveles-de-permiso)).

Cada usuario pertenece a un solo tipo y a un solo rol. Las pantallas que comparten compradores, fabricantes y JCB (por ejemplo, Muestras o Mis órdenes) muestran a cada uno solo lo que le toca.

### 1.3 Ciclo de una operación

1. **Registro.** El comprador crea su cuenta con sus datos. El fabricante crea la suya con sus datos y documentos, por su cuenta o con una invitación de JCB.
2. **Verificación.** JCB aprueba al comprador con sus datos. Al fabricante le revisa los documentos y lo evalúa en cuatro criterios antes de aprobarlo.
3. **Catálogo.** El fabricante sube sus productos y JCB los modera antes de publicarlos.
4. **Cotización.** El comprador pide una cotización (con o sin muestra). El fabricante responde con precios por volumen, plazo, validez y condición de pago. El comprador puede enviar una contraoferta.
5. **Aceptación.** El comprador acepta y elige la **modalidad A o B**. Se crea la **orden** con el porcentaje de JCB congelado.
6. **Anticipo.** El comprador registra su transferencia. JCB la verifica, la confirma y la vincula a la orden (hito 1).
7. **Términos.** Comprador y fabricante aceptan los términos TRADE PROTECT de la orden.
8. **Producción.** El fabricante marca «Producción iniciada», «Control de calidad» y «Despachado desde Gamarra», y carga evidencias.
9. **Recepción y almacén.** JCB recibe la mercadería (hito 5), la guarda en el almacén y prepara el embalaje y el envío.
10. **Entrega.** La fecha de entrega del envío marca el hito 6, «Entregado al comprador». El anticipo pasa a «Aplicado».
11. **Pagos al fabricante.** Desde el anticipo confirmado, JCB solicita, aprueba y registra los pagos al taller.
12. **Postventa.** El comprador califica al fabricante y puede abrir reclamos o devoluciones dentro del plazo.

### 1.4 Modalidades comerciales A y B

Al aceptar una cotización, el comprador elige una modalidad, que queda **bloqueada** en la orden:

| Modalidad | Cómo funciona | Qué paga el comprador |
|---|---|---|
| **A · Intermediación** | JCB intermedia y cobra una comisión (por defecto 6 %). | Valor de la mercadería + comisión. |
| **B · Trading** | JCB compra la mercadería al fabricante y la revende (margen por defecto 12 %). | Un solo total, sin ver el margen. |

- El porcentaje se **congela** en la orden al aceptar: si JCB cambia la comisión después, no afecta a las órdenes ya creadas.
- Los montos se muestran **sin impuesto**, en dólares (US$). La tasa de impuesto (por defecto 18 %) la define JCB.
- El fabricante siempre ve el **valor de su mercadería**, nunca la comisión, el margen ni el anticipo del comprador. JCB le paga ese valor completo en ambas modalidades.

### 1.5 Los seis hitos de una orden

| N.° | Hito | Quién lo registra |
|---|---|---|
| 1 | Anticipo confirmado | JCB, al vincular el anticipo a la orden (ADVANCE CONTROL). |
| 2 | Producción iniciada | El fabricante (o JCB). Exige los términos aceptados por ambas partes. |
| 3 | Control de calidad | El fabricante (o JCB). |
| 4 | Despachado desde Gamarra | El fabricante (o JCB). |
| 5 | Recibido en JCB | JCB, al registrar la recepción. |
| 6 | Entregado al comprador | JCB, al registrar la fecha de entrega del envío. |

Cada hito tiene fecha plan y fecha real. Si el siguiente hito pasó su fecha plan, la orden se marca en **Riesgo** y, pasados 3 días (valor configurable), **Atrasada**. Las órdenes pendientes de anticipo o con un reclamo en curso no se marcan como atrasadas.

### 1.6 Estados

| Registro | Estados |
|---|---|
| Comprador | Pendiente → Activo; Suspendido |
| Fabricante | Invitado → En revisión → Aprobado; Rechazado; Suspendido |
| Documento de empresa | Pendiente → Verificado |
| Producto | En revisión → Publicado; Rechazado; Pausado |
| Cotización | Solicitada → Respondida → Aceptada; Rechazada; Vencida |
| Contraoferta | Pendiente → Aceptada o Rechazada |
| Muestra | Solicitada → Enviada → Recibida → Aprobada o Rechazada |
| Anticipo | Pendiente → En verificación → Confirmado → Comprometido → Aplicado; también Observado, Reembolsado y Cerrado |
| Caso (reclamo, devolución o cancelación) | Abierto → En análisis → Resuelto o Rechazado |
| Solicitud de pago al fabricante | Solicitado → Aprobado → Pagado; Rechazado |
| Ajuste al saldo del fabricante | Solicitado → Aprobado; Rechazado |
| Envío | Sin datos → Embalada → En tránsito → Entregada |
| Mensaje del chat | Publicado; Pendiente (retenido) → Aprobado o Bloqueado |
| Referido | Invitado → Registrado → En evaluación → Calificado; Rechazado |
| Ticket de soporte | Abierto → Respondido → Cerrado |
| Solicitud de cambio de plan | Pendiente → Aplicada o Rechazada |

**Códigos** que verás en la plataforma: CT-0001 (cotización), OC-AAMM-NNN (orden, por ejemplo OC-2612-001), MU-0001 (muestra), AN-0001 (anticipo), RC-0001 (caso), SP-0001 (solicitud de pago al fabricante), AJ-0001 (ajuste), ON-0001 (orden de compra nacional), MV-0001 (movimiento de almacén) y TK-0001 (ticket).

### 1.7 Reglas generales que conviene conocer

- **Contacto protegido.** Comprador y fabricante no ven el teléfono, el correo ni la dirección del otro. Se comunican por el **chat protegido**. Los mensajes, indicaciones, especificaciones, guías y motivos con teléfonos, correos, redes o enlaces se rechazan o se retienen para revisión de JCB.
- **Días hábiles.** Los plazos de los casos se cuentan de lunes a viernes, sin los feriados registrados por JCB.
- **Un número de operación, un solo pago.** El mismo número no sirve para dos anticipos, saldos, membresías o contratos de publicidad. Si JCB rechaza o anula el pago, el número queda libre.
- **Sin saldo pagado no sale la mercadería.** La salida del almacén de JCB exige que el comprador haya pagado el saldo y que JCB lo haya confirmado.
- **Nadie aprueba lo que solicitó.** Las cancelaciones, los pagos al fabricante y los ajustes los aprueba una persona distinta de quien los pidió, con nivel **Aprobar**.
- **Archivos.** Documentos en PDF de hasta 10 MB o imágenes JPG, PNG o WEBP de hasta 5 MB. Fotos de producto: hasta 4, de hasta 5 MB. Video de producto: MP4 o WebM de hasta 100 MB, con la duración máxima del plan del fabricante. Todos los archivos se guardan en forma privada y solo los ve quien tiene derecho.
- **Bitácora.** Las acciones importantes quedan registradas con fecha, usuario y módulo. Nadie puede editarlas ni borrarlas.
- **Papelera.** Lo que se borra (usuarios, productos, fotos, variantes, documentos de empresas, feriados) se puede restaurar.
- **Fechas.** La plataforma usa la hora de Lima.

### 1.8 Lo que todavía no está disponible

- **Correo.** Mientras JCB no configure su servidor de correo (SMTP), **no llegan los correos**: ni el enlace para crear o recuperar la contraseña, ni las invitaciones a fabricantes, ni los avisos por correo. Los avisos dentro de la plataforma (campana) sí funcionan. Si esperas un enlace, comunícate con JCB.
- **Pagos en línea.** No hay pasarela de pago con tarjeta. Las membresías y los anticipos se pagan por transferencia y JCB verifica el pago. La membresía también se puede pagar con un enlace, sin ingresar (ver [6.13](#613-mi-membresia)).
- **WhatsApp.** Mientras JCB no tenga su cuenta de Meta Business, los mensajes se registran como «Simulado» y no se envían.
- **Avisos en el celular (push).** La app muestra los avisos en su campana. Para que lleguen con la app cerrada falta el proyecto de Firebase de JCB.
- **App para iPhone y tiendas.** Hoy la app es solo para Android y se instala desde un enlace; todavía no está en Google Play ni en App Store.
- **Impuestos.** El estimado de impuestos de Perú y Venezuela no se muestra hasta que JCB cargue y active las tasas.
- **Facturación electrónica.** La factura de exportación se emite en el facturador de JCB; en la plataforma solo se registran su número y su PDF.

---

## 2. Acceso a la plataforma e inicio de sesión

### 2.1 Requisitos

- Un navegador actualizado (Chrome, Edge, Firefox o Safari) en computadora, tableta o celular.
- La dirección de la plataforma que te entregue JCB.
- Tu **correo** y tu **contraseña**. Si eres nuevo, primero debes crear tu contraseña con el enlace que envía JCB (ver [2.5](#25-crear-tu-contrasena-desde-el-enlace)).
- Si eres personal de JCB, una **app autenticadora** en tu celular (Google Authenticator, Microsoft Authenticator u otra).

### 2.2 Ingresar

**Quién:** todos los usuarios.

1. Abre la dirección de la plataforma. Verás la pantalla **Ingresa a JCB CONECTA**, con las pestañas **Ingresar** y **Crear cuenta**.
2. Escribe tu **Correo** y tu **Contraseña**.
3. Deja marcada **Mantener sesión** solo en un equipo personal: la sesión se conserva aunque cierres el navegador. Si la desmarcas, la sesión se borra al cerrar el navegador.
4. Pulsa **Ingresar**.
5. Si eres personal de JCB, el sistema te pide el código de tu app autenticadora (ver [3.3](#33-verificacion-en-dos-pasos-para-el-personal-de-jcb)).

![Pantalla de ingreso en computadora](../capturas/diseno/04_ingreso_costura.jpg)

En computadora, el panel de la izquierda muestra las seis etapas de una orden. En el celular, el logo y el titular van arriba del formulario:

![Pantalla de ingreso en el celular](../capturas/diseno/05_ingreso_costura_celular.jpg)

Al ingresar llegas a tu primera pantalla: **Centro de control** para el personal de JCB (o el primer módulo de tu menú) e **Inicio** para compradores y fabricantes.

### 2.3 Mensajes de error y bloqueos

| Mensaje | Qué significa | Qué hacer |
|---|---|---|
| «El correo o la contraseña no son correctos.» | Alguno de los dos datos no coincide. | Revisa que Bloq Mayús no esté activo y vuelve a intentar. |
| «Demasiados intentos de ingreso. Vuelve a intentarlo en N segundos.» | Superaste 5 intentos fallidos seguidos desde tu equipo. | Espera el tiempo indicado. |
| (mismo mensaje, con un tiempo mayor) | Hubo 10 intentos fallidos con tu correo desde cualquier lugar. Tu ingreso queda bloqueado 15 minutos y recibes un aviso. | Espera. Si no fuiste tú, cambia tu contraseña al ingresar. |
| «Tu solicitud está en evaluación por JCB...» | Tu empresa aún no fue aprobada. | Espera el aviso de JCB. |
| «Tu cuenta está suspendida. Comunícate con JCB.» | JCB suspendió a tu empresa. | Comunícate con JCB. |
| «Tu solicitud no fue aprobada. Comunícate con JCB.» | JCB rechazó el registro del fabricante. | Comunícate con JCB. |
| «Tu usuario está desactivado. Comunícate con JCB.» | Tu usuario fue desactivado. | Pide a un administrador que lo active. |
| «El código no es correcto o ya venció.» | El código de dos pasos es incorrecto o ya se usó. | Espera el código siguiente de tu app. Tras 5 códigos incorrectos el segundo paso se bloquea 15 minutos. |

### 2.4 ¿Olvidaste tu contraseña?

1. En la pantalla de ingreso pulsa **¿Olvidaste tu contraseña?**.
2. Escribe tu correo y pulsa **Enviar enlace**.
3. Verás el mensaje «Si el correo está registrado, te enviamos un enlace para crear una contraseña nueva.». El mensaje es el mismo exista o no la cuenta, para no revelar qué correos están registrados.
4. Abre el enlace del correo y crea tu contraseña (ver 2.5).

> **Importante:** mientras JCB no configure su servidor de correo, este correo **no llega**. Si olvidaste tu contraseña, comunícate con JCB.

### 2.5 Crear tu contraseña desde el enlace

Se usa la misma pantalla cuando JCB te da de alta (usuario nuevo de JCB o empresa aprobada) y cuando recuperas la contraseña.

1. Abre el enlace del correo. Verás **Crear contraseña** con tu cuenta.
2. Escribe la **Nueva contraseña**. El medidor indica si es débil o fuerte.
3. Repítela en **Repite la contraseña** y pulsa **Guardar contraseña**.
4. Llegas a la pantalla de ingreso con el mensaje «Tu contraseña fue guardada. Ya puedes ingresar.». Si en ese navegador había otra sesión abierta, se cierra.

![Crear contraseña: contraseña corta rechazada](../capturas/e0/05-crear-contrasena-validacion.jpg)

![Contraseña guardada: llegas a Ingresar](../capturas/e1/06-e1-e2-contrasena-guardada.jpg)

Si el enlace no es válido o ya venció, la pantalla lo indica y ofrece **Volver a ingresar**.

### 2.6 Cierre de sesión

- Pulsa **Cerrar sesión**, abajo en el menú lateral.
- La sesión se cierra sola tras **30 minutos sin actividad** («Tu sesión se cerró por inactividad. Ingresa de nuevo.») y dura como máximo **12 horas**.
- Si JCB suspende a tu empresa o desactiva tu usuario, tus sesiones abiertas se cierran.

---

## 3. Contraseña y verificación en dos pasos

Todo esto se hace en **Mi cuenta y seguridad**, pestaña **Seguridad**.

![Mi cuenta y seguridad, pestaña Seguridad](../capturas/e0/07-cuenta-seguridad.jpg)

### 3.1 Reglas de la contraseña

- Usa **10 caracteres o más**, con **números y símbolos**.
- El medidor te ayuda a elegir una contraseña fuerte.
- Al cambiarla se cierran tus **otras sesiones** abiertas.

### 3.2 Cambiar la contraseña

1. Ve a **Mi cuenta y seguridad** y abre la pestaña **Seguridad**.
2. En **Cambiar contraseña**, escribe tu **Contraseña actual**.
3. Escribe la **Nueva contraseña** y repítela en **Repite la nueva contraseña**.
4. Pulsa **Actualizar**. Si la contraseña actual no es correcta, verás «La contraseña es incorrecta.». Tras 5 intentos fallidos hay que esperar 15 minutos.

### 3.3 Verificación en dos pasos para el personal de JCB

Para el personal de JCB la verificación en dos pasos es **obligatoria** y no se puede desactivar.

**Primer ingreso:**

1. Ingresa con tu correo y contraseña.
2. La pantalla **Verificación en dos pasos** muestra una **clave**. Agrégala como cuenta nueva en tu app autenticadora. Si tu app acepta enlaces de configuración, puedes usar el enlace que aparece debajo.
3. Escribe en **Código de la app autenticadora** los 6 dígitos que muestra la app.
4. Pulsa **Verificar e ingresar**.

**Ingresos siguientes:** después del correo y la contraseña, escribe el código de 6 dígitos y pulsa **Verificar e ingresar**. **Volver** regresa a la pantalla de ingreso.

> La clave es personal: no la compartas ni la fotografíes. Por esa razón este manual no incluye una captura de esa pantalla.

**Si perdiste el celular:** en esta versión no hay códigos de recuperación ni un botón para restablecer la verificación desde la plataforma. Comunícate con el administrador de JCB.

### 3.4 Verificación en dos pasos para compradores y fabricantes

Para las empresas es **recomendada**.

1. En **Seguridad**, activa el interruptor **App autenticadora**, confirma con tu contraseña y pulsa **Continuar**.
2. Agrega la clave que aparece en tu app autenticadora.
3. Escribe el **Código de 6 dígitos** y pulsa **Activar**.

Desde ese momento cada ingreso te pedirá el código. Para desactivarla, apaga el interruptor y confirma con tu contraseña.

### 3.5 Sesiones activas

En **Seguridad**, la tarjeta **Sesiones activas** lista los equipos donde tienes la sesión abierta, con navegador, IP y última actividad. La sesión actual se marca como **Esta sesión**. Pulsa **Cerrar** en otra sesión para cerrarla.

### 3.6 Privacidad y tratamiento de datos

Al pie de **Mi cuenta y seguridad** está la tarjeta **Privacidad y tratamiento de datos**, con el resumen de la política de JCB:

- Si está **Pendiente**, pulsa **Aceptar la política**. Una vez aceptada muestra la fecha.
- Compradores y fabricantes pueden pulsar **Solicitar mis datos**: se crea un ticket de soporte para que JCB atienda el pedido.

---

## 4. Navegación general

### 4.1 Estructura de la pantalla

Todas las pantallas internas tienen la misma estructura:

- **Menú lateral** (izquierda): los módulos de tu rol, agrupados. Abajo está **Cerrar sesión**.
- **Barra superior**: la ubicación (grupo / pantalla actual), el botón **Buscar** (Ctrl+K), el botón **Ayuda**, la campana de **Notificaciones** y tu nombre con tu rol e iniciales.
- **Área de trabajo**: título y descripción de la pantalla, botón de actualizar (flechas circulares), tarjetas de indicadores, filtros, tablas y formularios.

![Estructura de la pantalla: Centro de control](../capturas/diseno/06_estructura_centro_control.jpg)

![Estructura de la pantalla: Mis órdenes del comprador](../capturas/diseno/07_estructura_mis_ordenes.jpg)

### 4.2 Menú lateral

- **Grupos plegables.** Los módulos están en grupos (por ejemplo «Operación», «Plataforma» y «Control» para JCB; «Mi cuenta», «Mis compras» y «Cuenta» para el comprador; «Mi taller» y «Cuenta» para el fabricante). Pulsa el título de un grupo para plegarlo o desplegarlo; la flecha indica su estado.
- **Se recuerda.** Los grupos plegados siguen así al volver a entrar desde el mismo navegador. En otro navegador o equipo el menú empieza desplegado.
- **No pierdes tu ubicación.** Un grupo plegado sigue mostrando la pantalla abierta.
- **Pendientes.** Un número rojo junto a un módulo indica cuántos pendientes tiene. Si el grupo está plegado, su título muestra la suma.
- **Menú contraído.** El botón junto al logo reduce el menú a solo iconos; en ese modo no hay títulos de grupo y se ven todos los módulos. Pulsa de nuevo para expandirlo.
- La pantalla activa se marca con una puntada dorada.

![Menú con los grupos «Operación» y «Plataforma» plegados](../capturas/menu/01-grupos-plegados.jpg)

### 4.3 Búsqueda global

1. Pulsa **Buscar** en la barra superior o usa **Ctrl+K**.
2. Escribe al menos 2 letras: un código de orden o cotización, un producto, un fabricante o un comprador.
3. Los resultados se agrupan por tipo y muestran solo lo que tu rol puede ver. Pulsa uno para abrirlo.

![Búsqueda global del comprador](../capturas/e2/08-busqueda-global.jpg)

### 4.4 Notificaciones

- La **campana** muestra cuántas notificaciones tienes sin leer.
- Púlsala para ver la lista. Cada aviso tiene fecha y hora; si lleva a una pantalla, púlsalo para ir.
- **Marcar todas como leídas** quita el contador.
- En **Mi cuenta y seguridad > Notificaciones** eliges, para cada evento, si quieres el aviso **En la app** y por **Correo**. Los eventos son: Cotización respondida, Anticipo confirmado, Avance de la orden, Mensaje nuevo en el chat, Reclamos, devoluciones y cancelaciones, y Novedades de la plataforma. Recuerda que los correos aún no llegan (ver [1.8](#18-lo-que-todavia-no-esta-disponible)).

### 4.5 Filtros desplegables y tarjetas que filtran

Todas las pantallas con listas funcionan igual:

- **Búsqueda.** Escribe en el buscador de la lista; no distingue tildes ni mayúsculas.
- **Filtros desplegables.** Elige un valor en cada desplegable (por ejemplo estado, fabricante, modalidad o etapa). El desplegable con un filtro elegido se resalta.
- **Limpiar filtros.** Aparece cuando hay algún filtro activo y los quita todos.
- **Total.** A la derecha verás «12 en total» o, con filtros, «3 de 12».
- **Tarjetas que filtran.** Las tarjetas de indicadores sobre la lista se pueden pulsar: la lista muestra solo esos registros y la tarjeta activa se marca con borde dorado. Pulsa la tarjeta otra vez para quitar el filtro. Los números de las tarjetas se recalculan con los filtros elegidos.
- **Desde Inicio.** Algunas tarjetas de Inicio abren su pantalla ya filtrada (por ejemplo, «Por aceptar» abre Mis cotizaciones con «Por decidir»).

![Tarjeta activa y lista vacía con «Limpiar filtros»](../capturas/autoayuda/04_cotizaciones_tarjeta_activa.png)

![Filtros desplegables en ADVANCE CONTROL](../capturas/autoayuda/05_advance_control_filtros.jpg)

En los capítulos siguientes no se repite esta explicación: se mencionan solo las tarjetas y los filtros propios de cada pantalla.

**Nombres que abren su detalle.** Los nombres de productos, empresas, cotizaciones y órdenes con subrayado punteado se pueden pulsar: abren su detalle en una ventana, sin salir de la pantalla. **Escape** cierra solo la ventana de encima. Las órdenes y cotizaciones muestran además a quién le toca el siguiente paso.

![Ventana de una empresa](../capturas/pendientes-reunion/14-ventana-empresa.jpg)

### 4.6 Ayuda de cada pantalla

Cada pantalla tiene su propia ayuda.

1. Pulsa **Ayuda** en la barra superior (en el celular, solo el ícono del signo de interrogación).
2. Se abre un panel a la derecha con:
   - **para qué sirve** la pantalla;
   - **Cómo hacerlo:** sus tareas principales, con pasos numerados;
   - **Preguntas frecuentes**;
   - **¿Necesitas más apoyo?**
3. Ciérralo con la **X**, con la tecla Escape o haciendo clic fuera.

En **¿Necesitas más apoyo?**:

- **Compradores y fabricantes:** pulsa **Escribir a soporte**, cuenta qué intentabas hacer y pulsa **Enviar a soporte**. Se crea un ticket con el asunto «Ayuda con «pantalla»», que sigues en **Ayuda y soporte**.
- **Personal de JCB:** se indica consultar al administrador de JCB.

Las pantallas que usan varios tipos de usuario muestran la ayuda de cada uno.

![Ayuda de Mis órdenes (comprador)](../capturas/autoayuda/01_ayuda_mis_ordenes.jpg)

![Ticket creado desde la ayuda](../capturas/autoayuda/02_ticket_desde_ayuda.jpg)

### 4.7 Uso en el celular

- El menú lateral se abre con el botón de tres líneas, arriba a la izquierda.
- Compradores y fabricantes tienen además **pestañas inferiores**: Inicio, Catálogo (o Productos), Pedidos, Chat y Cuenta.
- Las tarjetas de indicadores se ordenan en dos columnas y el panel de ayuda ocupa toda la pantalla.

![Menú abierto en el celular](../capturas/diseno/08_menu_celular.png)

![Inicio del comprador en el celular, con pestañas inferiores](../capturas/e6/17-movil-inicio.jpg)

![Ayuda de ADVANCE CONTROL en el celular](../capturas/autoayuda/03_ayuda_celular_jcb.jpg)

### 4.8 Mensajes, exportaciones y documentos

- **Avisos.** Las acciones correctas muestran un aviso verde arriba a la derecha; los errores, uno rojo con el motivo.
- **Validaciones.** Los campos con error se marcan en rojo con el mensaje debajo.
- **Error al cargar.** Si una pantalla no carga, aparece el mensaje con el botón **Reintentar**.
- **Actualizar.** El botón de flechas circulares, arriba a la derecha de cada pantalla, vuelve a cargar los datos.
- **Confirmaciones.** Las acciones importantes (suspender, reembolsar, aprobar una cancelación, enviar un comunicado) piden confirmación en una ventana.
- **Exportar Excel.** Varias listas (Cotizaciones, Órdenes, Reportes, Estado de cuenta) tienen **Exportar** o **Exportar Excel**.
- **Documentos PDF.** Las órdenes generan proforma, orden de compra, acta de recepción, guía de remisión, packing list, factura comercial informativa y constancia de entrega (ver [6.6](#66-mis-ordenes)).

### 4.9 Mi cuenta y seguridad

Pantalla común a todos. Sus pestañas:

| Pestaña | Contenido | Quién la ve |
|---|---|---|
| **Perfil** | Datos de la empresa (contacto, teléfono, correo, ciudad; el fabricante también el punto de producción y su cuenta bancaria), documentos verificados y tu nombre de usuario. Para cambiar la cuenta bancaria se pide tu contraseña, y la empresa recibe un correo de aviso. | Todos (el personal de JCB solo ve su nombre) |
| **Notificaciones** | Preferencias por evento, en la app, por correo y por WhatsApp. | Todos |
| **Seguridad** | Cambiar contraseña, verificación en dos pasos y sesiones activas. | Todos |
| **Direcciones de entrega** | Direcciones del comprador y la principal. | Comprador |
| **Plan** | Plan actual y botón **Ver y cambiar plan**. | Comprador y fabricante |

**Avisos por WhatsApp (empresas):** en **Notificaciones**, escribe tu número con el código de país, marca que aceptas recibir avisos y pulsa **Guardar**. Después activa los avisos que quieres en la columna **WhatsApp**. **Dejar de recibir** los apaga todos.

![WhatsApp en Mi cuenta](../capturas/f2-6/03-whatsapp-en-mi-cuenta.jpg)

La razón social, el RUC o RIF, el correo de ingreso y el rol no se cambian aquí: pídelo a JCB (las empresas, con un ticket en Ayuda y soporte).

---

## 5. Personal de JCB

### 5.1 Roles de JCB y niveles de permiso

Cada módulo tiene, para cada rol, uno de tres niveles:

- **Ver:** solo consulta. Si intentas una acción, verás «Tu nivel en este módulo es solo de consulta».
- **Editar:** registra y modifica.
- **Aprobar:** además autoriza decisiones de dinero: aprobar o rechazar cancelaciones, confirmar, vincular y reembolsar anticipos, aprobar pagos y ajustes al fabricante.

El Administrador siempre tiene **Aprobar** en todo. Los demás niveles los cambia el administrador en **Equipo y permisos** (ver [5.2.6](#526-equipo-y-permisos)). La tabla muestra la configuración inicial:

| Módulo | Admin. | Gerencia | Comercial | Finanzas | Compras | Almacén | Export. |
|---|---|---|---|---|---|---|---|
| Centro de control | A | A | E | E | E | E | E |
| Cotizaciones | A | A | E | E | E | | E |
| Órdenes | A | A | E | E | E | E | E |
| Reclamos y casos | A | A | E | E | V | V | V |
| Planificación | A | A | | | E | | |
| ADVANCE CONTROL | A | A | | E | V | | |
| Pagos y registro económico | A | A | | A | E | | |
| Compras y trading | A | A | | E | E | V | E |
| Muestras | A | A | E | | | | |
| Recepción e inspección | A | A | | | | E | E |
| Almacén e inventario | A | A | | | | E | E |
| Embalaje y envío | A | A | | | | E | E |
| Consolidación y exportación | A | A | | | | V | E |
| Chat · revisión | A | | E | | | | |
| Fabricantes | A | A | E | | E | | |
| Evaluación de fabricantes | A | A | E | | E | | |
| Compradores | A | A | E | | E | | |
| Membresías | A | A | | A | | | |
| Publicidad | A | A | E | V | | | |
| Catálogo y videos | A | A | E | | | | |
| Recomendaciones | A | A | E | | | | |
| Programa de referidos | A | A | E | | | | |
| Asistente de ayuda | A | A | E | | | | |
| WhatsApp Business | A | A | V | | | | |
| Bitácora de auditoría | A | A | | E | | | E |
| Reportes | A | A | E | E | | | |
| Equipo y permisos | A | | | | | | |
| Configuración | A | | | | | | |
| Papelera | A | | | | | | |
| Comunicados | A | A | E | | | | |
| Soporte (tickets) | A | A | E | | | | |
| Mi cuenta y seguridad | Todos | | | | | | |

A = Aprobar, E = Editar, V = Ver; vacío = sin acceso.

Los módulos están en tres grupos del menú: **Operación** (del Centro de control a Chat · revisión), **Plataforma** (de Fabricantes a WhatsApp Business) y **Control** (Bitácora, Reportes, Equipo y permisos, Configuración, Papelera, Comunicados, Soporte y Mi cuenta).

Este capítulo agrupa las pantallas por el área que las usa principalmente. Si tu rol tiene acceso a una pantalla de otra área, su sección te sirve igual.

| Área | Secciones |
|---|---|
| Administración y Gerencia | 5.2 Dirección y control |
| Comercial | 5.3 (y 5.2.10 y 5.2.11: asistente y WhatsApp) |
| Compras | 5.4 |
| Finanzas | 5.5 |
| Almacén y Exportaciones | 5.6 |
| Todas | 5.7 Reclamos y casos |

### 5.2 Dirección y control (Administración y Gerencia)

#### 5.2.1 Centro de control

**Para qué sirve:** muestra en una sola vista lo que requiere atención hoy, los indicadores del negocio y el rendimiento de la red de fabricantes.

- **Indicadores:** Valor transado, Ingreso JCB (comisión más margen, con su porcentaje del valor), Pipeline de cotizaciones y Alertas críticas. La segunda fila muestra cumplimiento de plazos, reclamos abiertos, consolidados en curso, cobros aprobados, publicidad activa y consultas al asistente. Una tarjeta con flecha abre la pantalla con el detalle.
- **Requiere atención:** anticipos por verificar, cotizaciones sin responder, órdenes en riesgo o atrasadas, reclamos y casos en curso (las cancelaciones y los vencidos como alerta alta), mensajes del chat retenidos, pagos de membresía por verificar, publicidad por aprobar y productos por moderar. Se ordenan por severidad, de a ocho por página, y se filtran por **Severidad** y **Área**. El botón de cada fila (Verificar, Ver, Abrir, Revisar o Moderar) lleva a la pantalla donde se resuelve; solo aparece si tu rol tiene acceso a ella.
- **Embudo comercial:** solicitudes, cotizadas, aceptadas, con anticipo confirmado, en producción o más y entregadas. Cada porcentaje compara una etapa con la anterior.
- **Valor transado por mes.**
- **Red de fabricantes:** carga frente a capacidad mensual, horas promedio de respuesta a cotizaciones («Responde en») y porcentaje de hitos cumplidos a tiempo («A tiempo»). **Ver planificación** abre el cronograma.
- **Actividad reciente**, con **Ver bitácora**.

![Centro de control](../capturas/configuracion-y-diseno/05-centro-de-control.jpg)

#### 5.2.2 Reportes

1. Elige el rango en **Desde** y **Hasta** (usa la fecha de creación de órdenes y cotizaciones). **Quitar filtro** vuelve a ver todo.
2. Revisa volumen operado, ingreso JCB, conversión de cotización a orden, reclamos en curso, órdenes por mes, fabricantes por plan, modalidad A/B y el top de fabricantes por calificación. También verás el cumplimiento de plazos, los consolidados, los cobros, la publicidad y el asistente.
3. Pulsa **Exportar** para descargar un Excel con dos hojas, el detalle de órdenes y los indicadores (desactivado si no hay órdenes en el rango).

Las órdenes canceladas no cuentan en el volumen ni en el ingreso; se muestran aparte. «Fabricantes por plan» y el top de calificaciones muestran la situación actual, sin importar las fechas.

![Reportes](../capturas/f2-6/08-reportes.jpg)

#### 5.2.3 Bitácora de auditoría

Registro de las acciones importantes: quién hizo qué, cuándo y en qué módulo (cambios de estado de empresas, órdenes y productos, planes, permisos, configuración, restauraciones, comunicados, descargas de documentos, lecturas de conversaciones por JCB, ingresos bloqueados, etc.).

1. Escribe en **Filtrar eventos…** un nombre, una acción o un módulo.
2. Los resultados van del más reciente al más antiguo; usa la paginación para ver eventos anteriores.

La bitácora es inmutable: no se puede corregir ni borrar.

![Bitácora de auditoría](../capturas/e0/02-bitacora.jpg)

#### 5.2.4 Comunicados

1. En **Audiencia** elige **Todos**, **Compradores** o **Fabricantes**.
2. Escribe el **título** (hasta 160 caracteres) y el **mensaje** (hasta 2000).
3. Pulsa **Enviar comunicado**, revisa el resumen y pulsa **Enviar**.

Solo lo reciben las cuentas activas (compradores «Activo» y fabricantes «Aprobado»), en la campana y por correo según sus preferencias. Un comunicado enviado no se puede retirar ni editar. La tarjeta **Historial** muestra fecha, audiencia, número de cuentas y quién lo envió.

![Nuevo comunicado](../capturas/e6/12-comunicado-nuevo.jpg)

![Comunicado enviado](../capturas/e6/13-comunicado-enviado.jpg)

#### 5.2.5 Soporte (tickets)

Para el personal de JCB, **Ayuda y soporte** se llama **Soporte (tickets)**. Tiene las pestañas **Preguntas frecuentes**, **Primeros pasos** y **Tickets de soporte**.

1. En **Tickets de soporte**, filtra por estado o empresa, o pulsa las tarjetas **Por responder**, **Respondidos** o **Cerrados**.
2. Abre el ticket, lee los mensajes, escribe tu respuesta y pulsa **Enviar**. El ticket pasa a «Respondido» y se avisa al usuario. Si el usuario contesta, vuelve a «Abierto».
3. Cuando esté resuelto, pulsa **Cerrar ticket**. Un ticket cerrado no admite respuestas.

Los tickets los abren solo las empresas; desde JCB se responden y se cierran.

![Soporte responde un ticket](../capturas/e6/11-ticket-respondido.jpg)

#### 5.2.6 Equipo y permisos

**Solo Administrador.** Administra a los usuarios internos y la matriz de permisos.

**Agregar un usuario:**

1. Pulsa **Agregar usuario**.
2. Escribe el nombre y el correo, y elige el rol.
3. Pulsa **Agregar**. El usuario recibe un correo para crear su contraseña y, al ingresar, configura la verificación en dos pasos. **Reenviar acceso** envía el enlace otra vez.

> Mientras el correo no esté configurado, el enlace no llega. Pide apoyo al equipo técnico de JCB para entregarlo.

![Validación al agregar un usuario sin rol](../capturas/e0/03-equipo-validacion.jpg)

![Usuario agregado y matriz de permisos](../capturas/e0/04-equipo-usuario-agregado.jpg)

**Cambiar el rol o desactivar:** elige el nuevo rol en la columna **Rol**, o pulsa **Desactivar** / **Activar** y confirma. Nadie puede cambiar su propio rol ni desactivarse, y debe quedar al menos un Administrador activo. Al desactivar a un usuario se cierran sus sesiones.

**Cambiar los permisos de un rol:** en **Matriz de permisos**, ubica la fila del módulo y la columna del rol, y elige **Ver**, **Editar**, **Aprobar** o **—** (sin acceso). Al dar acceso a un módulo, aparece en el menú de ese rol en el mismo grupo que tiene en el menú del Administrador. Los cambios se aplican en el siguiente ingreso del usuario o cuando se recarga su menú. La columna del Administrador no se edita.

![Matriz con niveles Ver, Editar y Aprobar](../capturas/f2-1/07_matriz_niveles.jpg)

#### 5.2.7 Configuración

**Solo Administrador.** Cambia el valor de un parámetro y pulsa **Guardar cambios**. Todo cambio queda en la bitácora.

Arriba a la derecha eliges cuánto ver. La plataforma recuerda tu última elección:

- **Simple:** los parámetros de uso frecuente y los feriados.
- **Avanzada:** todos los parámetros, con los valores que admiten y quién los cambió por última vez. Además, los impuestos, los puntos de control de la inspección, los tramos de exportación y los límites de video.

Si buscas en **Simple** algo que está en la avanzada, la pantalla te avisa y **Ver todo** te lleva.

![Configuración en la vista simple](../capturas/configuracion-y-diseno/02-configuracion-simple.jpg)

La tabla muestra todos los grupos:

| Grupo | Parámetros (valor por defecto) |
|---|---|
| Modelo comercial | Comisión A (6 %), margen B (12 %), tasa de impuesto (18 %). Se congelan en cada orden al aceptarse. |
| Chat protegido | Filtrar datos de contacto (activado). |
| Costeo referencial | Peso promedio por prenda, flete por kg, seguro de la carga y unidades por bulto. |
| Precios por volumen | Desde cuántas veces el pedido mínimo empiezan la segunda y la tercera escala y su descuento. |
| Pesos del algoritmo | Los pesos de las recomendaciones (se editan en Recomendaciones). |
| Puntos por referido calificado | Puntos por comprador y por fabricante, y vencimiento en meses. |
| Reglas de operación | Días de atraso (3), plazo para reclamar tras la entrega (72 h), documentos mínimos (4) y puntaje mínimo (3,0) para aprobar un fabricante, validez sugerida de una cotización (15 días), vigencia de la invitación a un fabricante (14 días), umbrales de uso de capacidad (85 % y 60 %) y descuento sugerido en contraofertas (5 %). |
| Plazos de reclamos, devoluciones y cancelaciones | Reclamo (5), devolución (7) y cancelación (3) días hábiles. Un cambio no mueve el plazo de los casos ya abiertos. |

Usa el buscador para encontrar un parámetro. La duración máxima de los videos se cambia en **Membresías**; aquí solo se muestra como referencia.

**Feriados:** en la tarjeta **Feriados**, elige el año con las flechas, la fecha y la descripción, y pulsa **Agregar**. Para quitar uno, pulsa el ícono de la papelera (va a la Papelera). Ya están cargados los feriados nacionales de Perú de 2026 y 2027; revísalos cada año.

**Impuestos de Perú y Venezuela (vista avanzada):** el comprador ve un estimado al aceptar una cotización y en su orden. No cambia lo que paga a JCB. Pulsa el lápiz de cada impuesto, escribe la tasa, elige sobre qué se calcula y márcalo como activo; **Agregar** crea otro. Mientras no haya ninguno activo, el comprador no ve nada. Confirma cada tasa con el contador y el agente de aduana.

![Impuestos en Configuración; el 10 % es solo un ejemplo](../capturas/pendientes-reunion/04-impuestos-configuracion.jpg)

**Puntos de control de la inspección (vista avanzada):** lo que revisa el almacén al recibir mercadería. Agrega puntos, ordénalos con las flechas y actívalos o desactívalos. Debe quedar al menos uno activo.

![Puntos de control](../capturas/f2-3/08_puntos_de_control.jpg)

**Tramos de exportación por vía (vista avanzada):** los pasos que ve el comprador en su seguimiento. Un cambio vale para los consolidados nuevos.

![Reglas de operación](../capturas/revision/01_configuracion_reglas.jpg)

![Feriados del año](../capturas/f2-1/08_feriados.jpg)

![Búsqueda en Configuración](../capturas/autoayuda/07_configuracion_busqueda.jpg)

#### 5.2.8 Papelera

**Solo Administrador.** Registros borrados por tipo, en pestañas (Usuarios, Productos, Fotos de productos, Variantes de productos, Documentos de empresas, Feriados). Cada pestaña aparece solo si tienes acceso a su módulo.

1. Elige la pestaña y busca el registro.
2. Pulsa **Restaurar**.

Para restaurar una foto o variante, restaura primero su producto. No se restaura si ya existe uno vigente igual (el mismo feriado, la misma variante, el mismo tipo de documento o el máximo de fotos). Desde aquí no se borra nada de forma definitiva.

![Papelera vacía](../capturas/e0/09-papelera.jpg)

![Pestañas de la Papelera](../capturas/revision/02_papelera_entidades.jpg)

#### 5.2.9 Diseño de la plataforma

**Solo Administrador.** La opción **Diseño**, en tu menú de arriba a la derecha, cambia el logo y los colores de la web para todos.

1. Abre tu menú, arriba a la derecha, y pulsa **Diseño**. En **Simple** eliges el logo y una combinación de colores. En **Avanzada** cambias además cada color, el menú, los botones, el fondo, las esquinas y el tamaño de letra.
2. Revisa el resultado. Mientras tanto **solo lo ves tú**.
3. Pulsa **Publicar para todos**, o **Descartar** para dejarlo como estaba.

Lo publicado lo ven todos, también en la página de ingreso. Quien ya tenía la web abierta lo recibe en unos minutos. **Volver al diseño JCB** recupera el original; también hay que publicarlo. Si un color no dejaría leer los textos, se ajusta solo.

El logo puede ser PNG, JPG, WEBP o SVG, de hasta 2 MB. La app, los correos y los PDF conservan el diseño de JCB.

![Panel de diseño con la vista previa](../capturas/configuracion-y-diseno/03-panel-diseno.jpg)

#### 5.2.10 Asistente de ayuda

La base de respuestas que usa el asistente de **Ayuda y soporte** y lo que preguntan las empresas. El asistente busca por palabras clave en esta base; no usa inteligencia artificial.

- **Agregar una respuesta:** pulsa **Nueva respuesta**, escribe la pregunta, las palabras clave y la respuesta, elige a quién aplica y pulsa **Guardar**.
- **Probar:** en **Probar el asistente**, escribe una pregunta, elige si preguntas como comprador o fabricante y pulsa **Probar**.
- **Mejorar:** en la pestaña **Consultas**, pulsa **Sin respuesta** o **No sirvieron**, y agrega palabras clave o respuestas para esas preguntas.

![Base de respuestas](../capturas/f2-6/06-asistente-base.jpg)

![Consultas de las empresas](../capturas/f2-6/07-asistente-consultas.jpg)

#### 5.2.11 WhatsApp Business

Una plantilla por evento, un mensaje de prueba y el historial de envíos.

- **Editar una plantilla:** pulsa el lápiz, escribe el nombre de la plantilla aprobada en Meta, el idioma y el texto, revisa la vista previa, actívala y pulsa **Guardar**. `{nombre}` es el nombre del usuario y `{aviso}`, el texto del aviso.
- **Mensaje de prueba:** elige el evento, escribe el número con el código de país y pulsa **Enviar prueba**.

El mensaje llega solo a quien registró su número, aceptó recibirlos y activó ese aviso. Mientras JCB no tenga su cuenta de Meta, los envíos quedan como «Simulado».

![Plantillas de WhatsApp](../capturas/f2-6/04-whatsapp-plantillas.jpg)

![Historial de envíos](../capturas/f2-6/05-whatsapp-historial.jpg)

### 5.3 Comercial

#### 5.3.1 Cotizaciones

Todas las cotizaciones entre compradores y fabricantes. Las partes cotizan, negocian y aceptan; JCB revisa y, con nivel **Aprobar**, puede anular.

- **Tarjetas:** Por responder, Por aceptar, Aceptadas, Rechazadas o vencidas. **Filtros:** estado, comprador, fabricante y búsqueda.
- Pulsa el número de una cotización para ver precio, total, plazo, variantes, escalas, validez y condición de pago. Si fue aceptada, **Ver orden** abre la orden.
- La fila indica «Contraoferta pendiente» cuando el comprador espera respuesta del fabricante.
- **Descargar PDF:** en las cotizaciones que ya tienen precio.
- **Anular:** solo una cotización «Solicitada» o «Respondida» que aún no es orden. Escribe el motivo; las dos partes reciben el aviso. No hay «Editar» ni «Eliminar»: la cotización queda «Anulada» en el historial.
- **Exportar Excel** descarga todo lo que pasa los filtros, no solo la página visible.

![Cotizaciones de JCB](../capturas/e3/10-cotizaciones-jcb.jpg)

#### 5.3.2 Muestras

Supervisión de todas las muestras: estado, guía y cotización relacionada. Es de consulta: el fabricante marca el envío y el comprador la recepción y la aprobación. Revisa las que siguen en «Solicitada» o «Enviada» para detectar demoras.

#### 5.3.3 Chat · revisión

- **Mensajes retenidos:** a un lado ves lo que se escribió, con el dato resaltado; al otro, lo que recibiría la otra parte. **Entregar con el dato oculto** lo publica con los datos de contacto reemplazados por «[dato oculto]»; **No entregar** impide que se publique. **Leer la conversación** abre el hilo completo.
- **Apelaciones de usuarios:** **Aceptar apelación** (se publica con los datos ocultos) o **Rechazar** (queda bloqueado). Cada mensaje se apela una sola vez.
- **Conversaciones activas (supervisión):** ábrelas para leerlas en solo lectura. Cada lectura queda en la bitácora.

![Mensaje retenido para revisar](../capturas/e3/08-chat-revision.jpg)

![Supervisión con el dato oculto](../capturas/e3/09-supervision-dato-oculto.jpg)

![Conversación entre comprador y fabricante](../capturas/revision/03_chat_revision_icono.jpg)

#### 5.3.4 Fabricantes

Lista de la red de fabricantes con estado, plan, productos y calificación.

- **Invitar fabricante:** escribe nombre del taller, rubro principal y correo, y pulsa **Enviar invitación**. Queda «Invitado» y recibe un enlace de registro que vence en 14 días (ver [8.3](#83-registro-por-invitacion)).
- **Cambiar el plan:** en la columna **Plan**, pulsa **Cambiar**. Elige el plan, hasta cuándo rige (12 meses como máximo) y el motivo. No genera un cobro, el fabricante recibe un aviso y al vencer vuelve al plan inicial. Exige nivel Aprobar en Membresías. Si tenía un plan superior ganado como premio, el cambio lo reemplaza.
- **Suspender / Reactivar:** sus usuarios no pueden ingresar y se cierran sus sesiones; al reactivarlo vuelve a «Aprobado».
- **Evaluar:** en los que están «En revisión», abre su expediente en Evaluación de fabricantes.

![Fabricantes: uno en revisión y uno invitado](../capturas/e1/10-fabricantes-invitado.jpg)

#### 5.3.5 Evaluación de fabricantes

1. Pulsa **Revisar** o **Ver documentos** en la tarjeta del fabricante.
2. En **Documentos**, abre cada archivo con el ícono del ojo y activa el interruptor de los que verificaste.
3. En **Evaluación (1 a 5)**, puntúa Capacidad productiva, Calidad de acabados, Cumplimiento legal y laboral, y Referencias del mercado. Revisa el **Puntaje promedio**.
4. Decide con **Aprobar**, **Pedir más información** o **Rechazar**.

Para aprobar se necesitan todos los documentos obligatorios verificados (al menos 4), los cuatro criterios y un promedio de 3,0 o más (valores configurables). Si falta algo, un aviso amarillo lo indica. **Pedir más información** deja al fabricante «En revisión», le avisa y le permite ingresar solo a Mi verificación y Mi cuenta para completar su expediente. Un rechazo se puede revertir con **Pedir más información**. Cada documento que la empresa adjunta o reemplaza vuelve a «Pendiente».

![La regla impide aprobar con 3 documentos](../capturas/e1/12-evaluacion-regla.jpg)

![Fabricante aprobado](../capturas/e1/13-evaluacion-aprobado.jpg)

#### 5.3.6 Compradores

1. Ubica al comprador «Pendiente» y pulsa **Datos**. Revisa los de la empresa y su representante. El comprador no presenta documentos.
2. Pulsa **Aprobar** y confirma. La cuenta queda «Activo» y el comprador recibe el aviso y el correo para crear su contraseña.

También puedes cambiar el plan con **Cambiar**, en la columna **Plan** (igual que en [Fabricantes](#534-fabricantes)), y **Suspender** o **Reactivar** la cuenta. Solo los compradores «Activo» pueden ingresar.

![Comprador aprobado](../capturas/e1/05-compradores-aprobado.jpg)

Si un comprador adjuntó documentos cuando todavía se pedían, los ves en la misma ventana.

#### 5.3.7 Catálogo y videos

- **Pendientes de moderación:** pulsa el nombre para abrir la ficha (fotos, video y datos) y pulsa **Publicar**, o **Rechazar** con un motivo que verá el fabricante.
- **Todos los productos:** estado, precio, pedido mínimo (MOQ) y duración del video.

Llegan a moderación los productos nuevos, los rechazados que el fabricante corrige y los publicados a los que cambia fotos o video. Los cambios de precio o pedido mínimo se aplican de inmediato. Desde aquí no se despublica un producto; el fabricante puede pausarlo.

![Ficha en moderación](../capturas/e2/03-moderacion-ficha.jpg)

![Producto publicado](../capturas/e2/04-catalogo-videos-publicado.jpg)

#### 5.3.8 Recomendaciones

Ajusta cuánto pesa cada factor en el orden de los productos recomendados y del catálogo: afinidad con lo que el comprador ya cotizó, nivel de recomendación del plan del fabricante, calificación del fabricante y novedad del producto.

- **Simple:** elige qué se recomienda primero (Equilibrado, Gustos del comprador, Planes superiores, Mejor calificados o Novedades) y pulsa **Guardar**.
- **Avanzada:** decide el peso de cada factor.

![Recomendaciones en la vista simple](../capturas/configuracion-y-diseno/04-recomendaciones-simple.jpg)

En la vista avanzada:

1. Mueve las barras de **Pesos del algoritmo** y pulsa **Guardar**. Los pesos cuentan en proporción; no tienen que sumar 100.
2. En **Vista previa para**, elige un comprador activo y revisa los productos con su puntaje (la vista previa usa los pesos guardados).

![Pesos y vista previa](../capturas/e2/05-recomendaciones.jpg)

#### 5.3.9 Programa de referidos

- **Referidos:** avanza cada empresa recomendada con **Marcar registrado**, **Evaluar** o **Calificar**, o pulsa **Rechazar**. Al marcarla «Calificado», quien la recomendó gana los puntos. Calificado y Rechazado son estados finales.
- **Premios canjeados:** qué premio tomó cada empresa y hasta cuándo rige.
- **Ranking:** empresas con más puntos y su nivel.
- **Configuración:** en **Simple**, los puntos por comprador y por fabricante (por defecto 100 y 150). En **Avanzada**, además el vencimiento en meses (12) y los puntos de cada premio. Pulsa **Guardar configuración**.

Si una empresa se registra con el código de quien la recomendó, el referido pasa solo a «Registrado».

![Programa de referidos](../capturas/e6/08-programa-referidos.jpg)

![Configuración de puntos y premios](../capturas/e6/09-referidos-configuracion.jpg)

![Referido calificado](../capturas/e6/10-referido-calificado.jpg)

#### 5.3.10 Publicidad

Los fabricantes contratan espacios para destacar su marca. Comercial los administra y Finanzas los consulta.

- **Aprobar una contratación:** pulsa la tarjeta **Por aprobar**, abre el **Voucher**, confirma que el pago llegó y pulsa **Aprobar**. Si la fecha de inicio ya pasó, empieza hoy con los mismos días.
- **Precio y cupos de un espacio:** pulsa el lápiz, cambia el precio por día, los cupos o la descripción y pulsa **Guardar**.
- **Orden de exposición:** pulsa el valor de la columna **Orden** y escribe 1 para mostrarla primero; vacío, rota con las demás.

El comprador ve tres espacios, siempre con la etiqueta «Publicidad»: el banner del catálogo, el destacado de una categoría y los primeros resultados de búsqueda. No cambian **Recomendados para mí**. Cada contratación termina sola.

![Publicidad por aprobar](../capturas/f2-5/04-publicidad-por-aprobar.jpg)

![Catálogo con publicidad](../capturas/f2-5/06-catalogo-con-publicidad.jpg)

### 5.4 Compras

#### 5.4.1 Órdenes

Todas las órdenes con su avance por hitos, entrega prometida y riesgo.

- **Tarjetas:** Valor en curso, Atrasadas, Entregadas y Con reclamo. **Filtros:** comprador, fabricante, modalidad, etapa y riesgo.
- **Tarjetas** o **Por etapa** (una columna por etapa). Pulsa una tarjeta para abrir el expediente.
- **Marcar un hito:** en el expediente, pulsa **Marcar** con el nombre del siguiente hito y confirma con **Marcar hito**. Desde aquí solo se marcan «Producción iniciada», «Control de calidad» y «Despachado desde Gamarra», con nivel Editar. «Producción iniciada» exige que ambas partes hayan aceptado los términos.
- **Exportar** a Excel.

![Órdenes de JCB](../capturas/e4/17-ordenes-jcb.jpg)

![Barra de avance de hitos](../capturas/diseno/09_ordenes_avance_costura.jpg)

**Expediente de la orden.** Pestañas:

| Pestaña | Contenido | Quién la ve |
|---|---|---|
| Resumen | Producto, partes, modalidad, riesgo y plazos, y la tarjeta **Reclamos y casos** con **Abrir caso**. | Todos |
| Costeo | Valor de la mercadería, comisión o margen, flete y seguro estimados. | Solo JCB |
| Producción | Hitos con fecha plan, fecha real y desvío; evidencias. | Todos |
| Documentos | PDF de la orden según la parte. | Todos |
| Pagos | Cronograma de anticipo y saldo; **Registrar pago del saldo** (JCB, desde el despacho, si el anticipo no cubrió el total), con el monto recibido y su número de operación. Queda «Por confirmar» hasta que otra persona lo confirme en ADVANCE CONTROL. La mercadería no sale con saldo pendiente. | Comprador y JCB |
| Términos | Aceptación de cada parte, con fecha (e IP, visible para JCB). | Todos |
| Auditoría | Bitácora de la orden, su anticipo y su cotización. | Solo JCB |

![Costeo de JCB](../capturas/e4/13-costeo-jcb.jpg)

![Saldo registrado como pagado](../capturas/e4/14-pagos-saldo.jpg)

![Documentos de la orden](../capturas/e4/15-documentos.jpg)

![Auditoría de la orden](../capturas/e4/16-auditoria.jpg)

Como JCB puedes abrir **reclamos** desde la orden (nivel Editar en Reclamos y casos u Órdenes). Las devoluciones y cancelaciones las solicita el comprador.

#### 5.4.2 Planificación

Cronograma de las órdenes activas por hito, capacidad mensual de cada fabricante y calendario de entregas.

- Elige el **Fabricante**. En **Cronograma de órdenes activas**, un punto verde es un hito cumplido (en su fecha real) y un punto con borde, uno planificado; la línea roja es hoy. Pulsa el código para abrir la orden.
- **Capacidad mensual:** unidades entre «Anticipo confirmado» y «Despachado desde Gamarra» frente a la capacidad del plan. Rojo desde 85 %, ámbar desde 60 % (configurables). «Sin capacidad definida» si el plan no la tiene.
- **Calendario de entregas:** órdenes agrupadas por fecha prometida, con etapa y riesgo.

No aparecen las órdenes entregadas ni canceladas.

#### 5.4.3 Compras y trading

Órdenes de **modalidad B** con anticipo confirmado: costo (lo que se le debe al fabricante), venta (total del comprador), margen y **dueño de la mercadería**.

1. Pulsa **Ver los pasos** en la orden. El paso que sigue muestra su botón o formulario:
   1. **Orden de compra nacional:** pulsa **Emitir**; se genera ON-0001 por el valor de la mercadería.
   2. **Pago al proveedor:** se cumple solo cuando el saldo del fabricante llega a cero (en Pagos y registro económico).
   3. **Propiedad de JCB:** registra el número y el archivo de la factura del fabricante a JCB. Desde aquí el dueño es JCB.
   4. **Ingreso a inventario:** cuando la orden está «Recibido en JCB».
   5. **Factura de exportación:** número y PDF de la factura emitida en el facturador de JCB.
2. Para ver las órdenes de un paso, usa el filtro **Siguiente paso** o pulsa una tarjeta.

Cada paso guarda quién lo hizo y cuándo; los documentos se descargan desde la ventana de la cadena.

![Cadena de trading con los pasos 1 a 4 cumplidos](../capturas/f2-2/04_cadena_trading.jpg)

### 5.5 Finanzas

#### 5.5.1 ADVANCE CONTROL

Controla los anticipos de los compradores. **Tarjetas:** Por verificar, Disponibles, Comprometidos y Aplicados.

1. **Verificar y habilitar:** elige el pago en la lista. Ves su comprobante y tres revisiones: si cubre el anticipo acordado, que el número de operación no se repite y si el dinero está en la cuenta. Búscalo en el banco y pulsa **El dinero está en la cuenta**. Otra persona, con nivel Aprobar, pulsa **Habilitar la orden**: confirma el pago y lo vincula a la orden que indicó el comprador. Si el pago es menor que el anticipo acordado, el botón queda apagado y dice cuánto falta. Si tiene un error, pulsa **Pedir corrección** y escribe el motivo: queda «Observado» y el comprador lo registra de nuevo.
2. **Pago que llegó sin orden:** pulsa **Confirmar** y después **Vincular a orden**. Para vincular, pulsa **Vincular a orden**, elige la orden (la que indicó el comprador aparece marcada) y pulsa **Vincular**. El anticipo pasa a «Comprometido», la orden registra el hito 1 y se avisa al fabricante. Solo aparecen órdenes del mismo comprador, sin anticipo y sin iniciar; una orden se deshabilita si el anticipo no cubre el porcentaje de su condición de pago.
3. **Reembolsar:** solo anticipos «Confirmado» y con nivel Aprobar. No se puede deshacer. Los reembolsos por cancelación se aprueban en Reclamos y casos.
4. **Cerrar:** en «Aplicado» o «Reembolsado», pulsa **Cerrar** y confirma.

El anticipo pasa a «Aplicado» automáticamente cuando la orden llega a «Entregado al comprador».

5. **Saldos por confirmar:** arriba de los pagos aparecen los pagos del saldo que registró Finanzas. Con nivel Aprobar, y si no los registraste tú, pulsa **Confirmar** cuando el dinero esté en la cuenta, o **Devolver** con un motivo para que se registre de nuevo.

![Confirmar el saldo de una orden](../capturas/pendientes-reunion/13-saldo-por-confirmar.jpg)

![AN-0001 por verificar](../capturas/e4/05-advance-control-pendiente.jpg)

![Vincular el anticipo a la orden](../capturas/e4/06-vincular-anticipo.jpg)

![Anticipo aplicado al entregar](../capturas/e4/18-advance-aplicado.jpg)

#### 5.5.2 Pagos y registro económico

Lo que JCB paga al fabricante por cada orden. **Saldo = valor de la mercadería ± ajustes aprobados − pagos.** JCB paga el valor completo, en uno o varios pagos, desde que la orden llega a «Anticipo confirmado».

- **Tarjetas:** Por aprobar, Aprobado por pagar, Saldo por pagar y Pagado. **Filtros:** fabricante, modalidad, estado del pago y etapa.
- **Barra de cada orden:** lo pagado, lo solicitado, lo que puedes solicitar y lo que aún no está disponible, con lo cobrado del comprador.
- **Pendientes de aprobar o pagar:** bandeja arriba de las órdenes con las solicitudes y ajustes de todas las órdenes y sus botones.

**Solicitar un pago:**

1. Pulsa **Solicitar pago** en la orden. Verás valor, ajustes, total, pagado, saldo y lo que aún se puede solicitar.
2. En **Solicitudes y pagos**, elige el concepto (**Adelanto al taller** o **Saldo**), mueve la regla o escribe el importe y, si quieres, una nota.
3. Pulsa **Enviar a aprobación**. Se crea SP-0001.

**Aprobar o rechazar:** en la bandeja, pulsa **Aprobar**, o **Rechazar** con un motivo. Exige nivel Aprobar y que no seas quien lo solicitó. Una solicitud aprobada todavía se puede rechazar para liberar el monto.

**Registrar el pago:** junto a la solicitud aprobada pulsa **Registrar pago**, completa fecha y número de operación, adjunta el comprobante si lo tienes y confirma. El fabricante recibe el aviso.

**Proponer un ajuste:** pestaña **Ajustes**: elige descuento o suma a favor, importe y motivo (diferencia de cantidad, calidad, devolución, penalidad u otro), el reclamo relacionado si lo hay y el detalle que verá el fabricante. Pulsa **Enviar a aprobación**. Un ajuste de descuento no se aprueba si lo pagado más lo solicitado superaría lo que se debe.

La pestaña **Documentos** muestra los documentos que exige cada modalidad. Si la orden se cancela, las solicitudes y ajustes pendientes se rechazan solos.

![Solicitud de pago](../capturas/f2-2/01_solicitud_de_pago.jpg)

![Bandeja por aprobar](../capturas/f2-2/02_bandeja_por_aprobar.jpg)

![Pago registrado](../capturas/f2-2/03_pago_registrado.jpg)

#### 5.5.3 Membresías

Cuatro pestañas: **Cobros**, **Planes**, **Cupones** y **Tipo de cambio**.

**Aprobar o rechazar un pago:**

1. En **Cobros**, pulsa la tarjeta **Por verificar**.
2. Pulsa **Voucher** y confirma que el dinero llegó a la cuenta de JCB.
3. Pulsa **Aprobar** y luego **Aprobar y aplicar el plan**, o **Rechazar** con el motivo. La empresa recibe el aviso.

Si la empresa renueva el mismo plan, el tiempo se suma desde su vencimiento. Si paga otro, rige desde el día de la aprobación. Recibe avisos 7 días y 1 día antes de vencer; al vencer vuelve al plan gratis sin perder sus datos.

![Cobros por verificar](../capturas/f2-5/01-membresias-cobros.jpg)

![Aprobar un cobro](../capturas/f2-5/02-aprobar-cobro.jpg)

**Enlace de pago:** pulsa **Enlace de pago**, elige la empresa, el plan y los meses, y copia el enlace para enviarlo. Quien lo abre ve el monto y sube el voucher sin ingresar; el cobro llega a esta pantalla. Sirve una sola vez, vence a los 7 días y no se vuelve a mostrar. Si generas otro, el anterior deja de funcionar.

![Enlace de pago listo para copiar](../capturas/pendientes-reunion/08-enlace-listo.jpg)

**Cupones:** pulsa **Nuevo cupón** y escribe código, descuento y descripción. Si quieres, indica vigencia, usos máximos y a quién aplica. Cada empresa lo usa una vez, salvo que marques **Todos los cobros**. Un cupón ya usado no se elimina: se desactiva.

![Cupones](../capturas/f2-5/11-cupones.jpg)

**Tipo de cambio:** escribe cuántos soles vale 1 US$ y pulsa **Registrar**. Sin un tipo de cambio registrado, las empresas solo pueden pagar en dólares.

![Tipo de cambio](../capturas/f2-5/12-tipo-de-cambio.jpg)

**Editar un plan:** en **Planes**, pulsa el lápiz y cambia precio mensual (indica si incluye impuesto), límites (vacío = sin límite) y descripción. Para fabricantes, también la duración máxima del video, el nivel de recomendación (1 a 3) y la capacidad mensual.

Planes iniciales: comprador Starter (5 cotizaciones al mes), Business (20) y Premium (ilimitadas); fabricante Básico (10 productos, video de 1 min), Pro (50 productos, 3 min) y Premium (200 productos, 3 min, máxima recomendación).

### 5.6 Almacén y Exportaciones

#### 5.6.1 Recepción e inspección

1. Pulsa la tarjeta **Por recibir** (órdenes «Despachado desde Gamarra») y luego **Recibir ahora**.
2. **Contar:** ajusta con + y − las unidades de cada talla y color, y escribe los bultos, el peso y la fecha (hoy o pasada). Si faltan unidades, la ventana avisa qué pasará al guardar.
3. **Revisar:** marca **Bien** o **Con falla** en cada punto de control y describe qué falla.
4. **Guardar:** toca en el mapa dónde la dejas, indica quién es el responsable si no eres tú y pulsa **Guardar en…**.

La orden pasa a «Recibido en JCB», se crea su lote (LT-0001), las unidades entran al almacén y se avisa a las partes.

El resultado no se elige a mano: queda **Con observaciones** si faltan unidades o algún punto no es conforme. En ese caso se abre un reclamo de JCB en la orden. Si faltan unidades, además se propone un ajuste al saldo del fabricante, que aprueba Finanzas.

![Resultado de la inspección](../capturas/f2-3/01_inspeccion_resultado.jpg)

![Recepción con observaciones](../capturas/f2-3/02_recepcion_con_observaciones.jpg)

#### 5.6.2 Almacén e inventario

Inventario por pedido, talla, color y lote, en las pestañas **Saldo por orden**, **Kardex**, **Por aprobar** y **Movimientos recientes**.

- **Registrar ingreso:** solo para la mercadería que llega después de la recepción, hasta completar la orden.
- **Registrar salida:** revisa las unidades de cada talla y color (vienen con todo el saldo) y confirma. Exige la ficha de Embalaje y envío, y que el comprador haya pagado el saldo.
- **Ver Kardex:** cada movimiento con su cantidad y el saldo acumulado.
- **Ajustar** (en el Kardex): escribe la cantidad (+ entra, − sale) y el motivo.
- **Revertir** (en un movimiento): escribe el motivo. Ningún movimiento se borra: el reverso crea el movimiento inverso.

Los ajustes y reversos no cambian el saldo hasta que otra persona con nivel **Aprobar** los acepta en **Por aprobar**.

El **Valor JCB** solo cuenta la mercadería que ya es de JCB (modalidad B), a precio de compra.

Deja el saldo en cero: la fecha de entrega solo se acepta sin unidades de la orden en el almacén.

![Kardex por variante](../capturas/f2-3/03_kardex_por_variante.jpg)

![Ajuste de inventario](../capturas/f2-3/04_ajuste_de_inventario.jpg)

![Ajustes y reversos por aprobar](../capturas/f2-3/06_por_aprobar_aprobador.jpg)

#### 5.6.3 Embalaje y envío

1. **Embalaje** (desde «Control de calidad»): pulsa **Preparar envío**, completa bultos, peso total y dimensiones, sube la foto y pulsa **Guardar**. El estado pasa a «Embalada».
2. **Salida** (con la mercadería ya recibida en JCB): pulsa **Editar** y completa consignatario, destino, modalidad de transporte, transportista, número de guía y fecha de salida. Todos son obligatorios para guardar la salida, y el comprador debe haber pagado el saldo. El estado pasa a «En tránsito».
3. **Entrega:** con todas las unidades despachadas del almacén, pulsa **Editar**, indica la fecha de entrega (no anterior a la salida ni futura) y pulsa **Guardar**. La orden pasa a «Entregado al comprador», el anticipo a «Aplicado» y la ficha queda cerrada.

![Ficha de embalaje y envío](../capturas/e5/07-ficha-embalaje.jpg)

![Estado Embalada](../capturas/e5/08-envio-embalada.jpg)

![Fechas de salida y entrega](../capturas/e5/10-envio-fechas.jpg)

![Envío entregado](../capturas/e5/11-envio-entregada.jpg)

Si la orden viaja en un consolidado, su salida y su entrega se registran en **Consolidación y exportación**. Aquí solo registras su embalaje.

#### 5.6.4 Consolidación y exportación

Junta en una expedición la mercadería de varios fabricantes y compradores que va al mismo destino.

**Armar un envío:**

1. Pulsa **Armar un envío** y toca las órdenes que viajan juntas. Las que van a otro destino se apagan y dicen por qué.
2. Elige la vía. Los pedidos, los bultos y los kilos se suman solos; en **Datos de la carga** puedes corregirlos y escribir el transportista y la guía, si ya los tienes.
3. Pulsa **Crear consolidado**. Mientras esté «En preparación» puedes cambiar sus órdenes o eliminarlo.

![Crear un consolidado](../capturas/f2-4/01_crear_consolidado.jpg)

**Documentos:** pulsa **Ver detalle** y abre la pestaña **Documentos**. El packing list se genera solo (**Ver PDF**). La factura, las guías y el certificado de origen se suben con su número y fecha.

**El viaje:** pulsa **Avanzar el viaje**, elige la fecha y, si quieres, una nota, y pulsa **Avanzar**: el botón dice a qué tramo pasa. Los compradores reciben el aviso. El viaje solo avanza.

- **Al salir**, cada orden recibe su ficha de envío y se despacha su saldo del almacén. Exige bultos, peso, transportista y guía. Si una orden tiene saldo por pagar, el consolidado no sale: registra el pago o retira la orden.
- **En «Entregado al comprador»**, todas sus órdenes quedan entregadas y sus anticipos, aplicados.

![Tracking de la salida](../capturas/f2-4/03_tracking_salida.jpg)

![Consolidado en tránsito](../capturas/f2-4/04_en_transito.jpg)

### 5.7 Reclamos y casos

Concentra los reclamos, devoluciones y cancelaciones (código RC-0001). Cada caso tiene un **área responsable** (Comercial por defecto, Almacén en las devoluciones) y un **plazo en días hábiles** (5 para reclamos, 7 para devoluciones y 3 para cancelaciones, configurables).

1. **Tomar un caso:** ábrelo, pulsa **Analizar**, elige o mantén el área y confirma con **Pasar a En análisis**.
2. **Responder:** escribe en **Conversación**, adjunta una evidencia si hace falta y pulsa **Enviar**.
3. **Cerrar un reclamo o devolución:** pulsa **Resolver** o **Rechazar**, escribe la respuesta y confirma.
4. **Decidir una cancelación:** revisa si el fabricante aceptó y el reembolso calculado, y pulsa **Aprobar cancelación** o **Rechazar cancelación**. Exige nivel Aprobar y no haberla solicitado tú. Con la producción iniciada, lo pagado al taller se descuenta del reembolso. Si no se inició, no se descuenta: la tarjeta avisa cuánto asumiría JCB.

Mientras hay una cancelación en curso, el fabricante no puede registrar hitos en esa orden. JCB sí.

Al aprobar una cancelación, la orden queda **Cancelada**, el anticipo pasa a **Reembolsado** y se avisa a las partes y a ADVANCE CONTROL. No se puede deshacer. Con nivel Ver solo se consulta; los casos resueltos o rechazados no aceptan mensajes.

![Lista de casos de JCB](../capturas/f2-1/03_lista_casos_jcb.jpg)

![Aprobar una cancelación](../capturas/f2-1/04_aprobar_cancelacion.jpg)

![Cancelación resuelta](../capturas/f2-1/05_cancelacion_resuelta.jpg)

![Expediente de la orden cancelada](../capturas/f2-1/06_expediente_orden_cancelada.jpg)

---

## 6. Comprador

Menú del comprador: **Mi cuenta** (Inicio, Catálogo, Recomendados para mí, Mis favoritos, Fabricantes verificados), **Mis compras** (Mi carrito, Mis cotizaciones, Mis órdenes, Reclamos y devoluciones, Seguimiento de exportación, Muestras, Mis anticipos, Estado de cuenta, Mis proveedores, Chat protegido) y **Cuenta** (Recomienda y gana, Mi membresía, Mi cuenta y seguridad, Ayuda y soporte).

### 6.1 Inicio

Resume tu actividad: **cotizaciones del mes** frente al límite de tu plan (cuentan todas, también las rechazadas; se reinicia cada mes), **órdenes en curso**, ofertas **por aceptar**, **anticipo activo**, compras por mes, favoritos, recomendados, tus órdenes y las cotizaciones por responder. Los indicadores llevan a su pantalla; algunos la abren ya filtrada.

También muestra tu avance en **Recomienda y gana** y, si canjeaste un plan como premio, hasta qué fecha lo tienes.

![Inicio del comprador](../capturas/e6/01-inicio-comprador.jpg)

![Desde «Por aceptar» a Mis cotizaciones filtrada](../capturas/autoayuda/10_inicio_a_cotizaciones_por_decidir.jpg)

### 6.2 Catálogo y ficha del producto

Productos publicados de fabricantes aprobados por JCB.

- **Filtros:** búsqueda por producto o fabricante, categoría, fabricante, precio máximo y orden (más recomendados, menor o mayor precio).
- **Tarjetas:** Muy afines a ti (70 % o más), Tus favoritos, Con video y Pedido mínimo bajo (hasta 50 unidades).
- El porcentaje con estrella es el puntaje de recomendación del producto para ti.
- El corazón guarda el producto en **Mis favoritos**.

![Catálogo del comprador](../capturas/e2/06-catalogo-comprador.jpg)

![Tarjetas del catálogo](../capturas/autoayuda/09_catalogo_tarjetas.jpg)

**La ficha** muestra galería, video, precio por unidad **sin impuesto**, pedido mínimo, tallas, colores, variantes con disponibilidad, **precios por volumen** (referenciales), especificaciones, el fabricante y productos similares.

![Ficha con variantes y precios por volumen](../capturas/e2/09-ficha-variantes-escalas.jpg)

**Pedir una cotización:**

1. Abre la ficha y escribe la **cantidad** (igual o mayor al pedido mínimo).
2. Si quieres, escribe indicaciones y marca **Quiero una muestra antes de producir**.
3. Pulsa **Solicitar cotización**. Se crea CT-0001 y cuenta en tu límite mensual.

Para cotizar por talla y color, pulsa **Cotización por tallas y colores**, escribe las cantidades por color y talla, elige el Incoterm, la fecha requerida y las especificaciones, y pulsa **Enviar solicitud**.

Las indicaciones no pueden incluir teléfonos, correos ni enlaces.

![Bloque de cotización en la ficha](../capturas/e3/01-ficha-solicitar-cotizacion.jpg)

![Indicaciones con un teléfono: se rechazan](../capturas/e3/02-indicaciones-con-contacto.jpg)

**Consultar por chat** abre una conversación protegida con el fabricante (ver [6.11](#611-chat-protegido)).

#### Mi carrito

Sirve para pedir varias cotizaciones de una vez. No es una compra: cada fabricante responde con su precio y plazo.

1. En la ficha del producto, escribe la cantidad y pulsa **Agregar al carrito**. También puedes hacerlo por tallas y colores.
2. Abre **Mi carrito**, en «Mis compras». Cambia cantidades, indicaciones o la muestra, y desmarca lo que no quieras enviar todavía.
3. Elige la entrega, la fecha y las indicaciones para todos, y pulsa **Pedir cotizaciones**. Se crea una cotización por producto y cada una cuenta en tu límite mensual.

Si un producto ya no está disponible o no llega al pedido mínimo, se indica y no se envía. El carrito es el mismo para todos los usuarios de tu empresa.

![Mi carrito](../capturas/pendientes-reunion/01-carrito.jpg)

### 6.3 Recomendados, favoritos y fabricantes verificados

- **Recomendados para mí:** productos ordenados según lo que ya cotizaste, la calificación del fabricante y el nivel de su plan. Tiene las mismas tarjetas que el catálogo.
- **Mis favoritos:** los productos que guardaste. Tarjetas: Con video, Pedido mínimo bajo y Hasta US$ 5. Toca el corazón relleno para quitarlo. El fabricante no sabe que lo guardaste. Si un producto se pausa o se retira, deja de aparecer.
- **Fabricantes verificados:** fabricantes aprobados por JCB con rubro, plan, productos y calificación. Tarjetas: Bien calificados (4 o más), Con pedidos entregados, Con productos publicados y Sin opiniones aún. **Ver el taller** muestra sus opiniones (con estrellas, comentario, ciudad y fecha, sin la razón social de quien opinó) y sus productos; **Escribirle** abre una conversación.

![Perfil público del fabricante](../capturas/e2/07-perfil-fabricante.jpg)

![Perfil con calificación y opinión](../capturas/e4/21-perfil-opiniones.jpg)

### 6.4 Mis cotizaciones

**Tarjetas:** Por decidir, Esperando al fabricante, Aceptadas y Rechazadas o vencidas. **Filtros:** estado, fabricante y búsqueda.

![Mis cotizaciones](../capturas/e3/03-mis-cotizaciones.jpg)

**Revisar una oferta:** abre una cotización «Respondida». Verás la escala vigente para tu cantidad, el total, el plazo, la validez y la condición de pago.

![Cotización respondida](../capturas/e3/06-cotizacion-respondida.jpg)

![Precio y escalas sin impuesto](../capturas/revision/05_comprador_ve_sin_impuesto.jpg)

**Aceptar:**

1. Pulsa **Aceptar**.
2. Compara el total de la modalidad **A · Intermediación** y de la **B · Trading** (ver [1.4](#14-modalidades-comerciales-a-y-b)) y elige una.
3. Si JCB definió las tasas, abre **Impuestos estimados** para ver los de cada país. Se pagan aparte y el monto final lo determina la aduana.
4. Pulsa **Aceptar y crear orden**. Se crea la orden y la modalidad queda bloqueada.

![Aceptar con modalidad A o B](../capturas/e3/11-aceptar-modalidades.jpg)

![Orden creada](../capturas/e3/12-orden-creada.jpg)

**Contraoferta:** escribe tu precio propuesto y un comentario, y pulsa **Enviar contraoferta**. Solo una por cotización. Mientras está pendiente no puedes aceptar. Si el fabricante la acepta, el precio cambia; si no, se mantiene el suyo.

**Rechazar:** pulsa **Rechazar**. Una oferta vencida ya no se puede aceptar: pide una nueva. **Nueva cotización** te lleva al catálogo.

### 6.5 Muestras

1. Cuando la muestra esté «Enviada», su tarjeta muestra el courier y el número de seguimiento.
2. Al llegar, pulsa **Ya la tengo**.
3. Pulsa **Revisar y decidir** y marca con el pulgar cómo están la tela, las costuras, las medidas y el color.
4. Si todo está bien, pulsa **Aprobar la muestra**. Si algo está por mejorar, escribe qué y pulsa **No aprobar y explicar**: el fabricante lo leerá.

![Revisar una muestra](../capturas/interfaz-viva/13-muestras.jpg)

Aprobar la muestra no acepta la cotización: eso se hace en Mis cotizaciones.

### 6.6 Mis órdenes

**Tarjetas:** Valor en curso, Atrasadas, Entregadas y Con reclamo. Vista **Tarjetas** o **Por etapa**. Pulsa una orden para abrir su expediente (pestañas Resumen, Producción, Documentos, Pagos y Términos; ver [5.4.1](#541-ordenes)).

![Mis órdenes del comprador](../capturas/e4/01-mis-ordenes-comprador.jpg)

![Expediente del comprador](../capturas/e4/02-expediente-comprador.jpg)

**Aceptar los términos:** pulsa **Revisar términos** o la pestaña **Términos**, marca **Leí y acepto los términos de esta orden** y pulsa **Aceptar términos**. La producción empieza cuando JCB confirma tu anticipo y tú y el fabricante aceptan los términos.

![Términos aceptados por el comprador](../capturas/e4/04-terminos-comprador.jpg)

**Registrar el anticipo:** en la pestaña **Pagos**, pulsa **Registrar anticipo**, revisa el **monto sugerido** (el porcentaje de tu condición de pago), escribe el número de operación y la fecha de la transferencia, sube el comprobante (obligatorio; PDF de hasta 10 MB o imagen de hasta 5 MB) y pulsa **Enviar a JCB**.

![Registrar anticipo](../capturas/e4/03-registrar-anticipo.jpg)

**Seguir la producción:** la pestaña **Producción** muestra los hitos con fecha plan y real, y las fotos, videos o informes que carga el fabricante.

**Documentos** (se habilitan a medida que avanza la orden; los que aún no aplican dicen «Pendiente»): proforma, comprobante de anticipo, fotos y video de producción, informe de control de calidad, acta de recepción en JCB, guía de remisión Gamarra, packing list, factura comercial (informativa) y constancia de entrega.

![Proforma (PDF)](../capturas/e4/22-pdf-proforma.png)

![Acta de recepción (PDF)](../capturas/e4/24-pdf-acta-recepcion.png)

![Constancia de entrega (PDF)](../capturas/e4/25-pdf-constancia-entrega.png)

![Packing list (PDF)](../capturas/e5/19-pdf-packing-list.png)

![Factura comercial informativa (PDF)](../capturas/e5/20-pdf-factura-comercial.png)

**Calificar al fabricante:** en una orden entregada, pulsa **Calificar**, elige las estrellas, escribe un comentario si quieres y pulsa **Enviar calificación**. Una calificación por orden.

![Calificar al fabricante](../capturas/e4/19-calificar.jpg)

![Calificación registrada](../capturas/e4/20-calificacion-registrada.jpg)

### 6.7 Mis anticipos

Arriba ves qué te toca pagar ahora: el anticipo de cada orden por iniciar y el saldo de la mercadería que ya salió de Gamarra. **Tarjetas:** Órdenes por pagar, En verificación, Confirmados y Aplicados a tus órdenes.

1. En la orden, pulsa **Ya pagué, registrar**. Para un pago sin orden, usa **Registrar anticipo**: JCB lo vincula después.
2. Revisa el monto: la barra muestra cuánto quedaría por pagar y avisa si es menor que el anticipo acordado.
3. Escribe el número de operación y la fecha, sube el comprobante (obligatorio) y pulsa **Enviar a JCB**. Cada número de operación se usa una sola vez.
4. Sigue sus tres pasos: registrado, dinero verificado y orden habilitada. Si queda «Observado», lee qué debes corregir y pulsa **Registrarlo de nuevo**.

El pago del saldo lo registra JCB cuando recibe tu transferencia.

![Lo que toca pagar y los pasos de cada pago](../capturas/interfaz-viva/09-mis-anticipos.jpg)

Estados: Pendiente (registrado), En verificación (JCB revisa), Confirmado (pago válido), Comprometido (vinculado a una orden), Aplicado (orden entregada). **Ver comprobante** abre el archivo.

### 6.8 Reclamos y devoluciones

| Tipo | Cuándo |
|---|---|
| **Reclamo** | Antes de la entrega y hasta las horas indicadas en la orden después de entregada (por defecto 72 h). |
| **Devolución** | Desde el despacho desde Gamarra; si ya se entregó, dentro del mismo plazo. |
| **Cancelación** | Antes del despacho, y sin otra cancelación en curso. |

**Abrir un caso:**

1. Pulsa **Tengo un problema** (o **Abrir caso** en la orden).
2. Elige la orden, qué necesitas (reclamo, devolución o cancelación) y qué pasó. Lo que no aplica se ve deshabilitado con el motivo. Pulsa **Seguir**.
3. Indica cuántas unidades, describe el problema, agrega una foto si tienes y, si quieres, la solución que prefieres. Pulsa **Enviar a JCB**.

El caso muestra el área responsable de JCB y la fecha **Responder hasta**. Arriba dice a quién le toca y cuántos días hábiles quedan. En **Qué ha pasado** sigues los mensajes y escribes cuando haga falta. La tarjeta **Plazo vencido** muestra los casos en curso fuera de plazo; también hay filtros por estado y tipo.

**Cancelación y reembolso:** si la producción no empezó, se reembolsa el anticipo completo. Si ya empezó, el fabricante debe aceptar y se descuenta lo que JCB ya pagó al taller. JCB aprueba la cancelación.

![Abrir un caso](../capturas/interfaz-viva/16-abrir-reclamo.jpg)

![Caso de cancelación con el reembolso previsto](../capturas/f2-1/02_caso_cancelacion_comprador.jpg)

![Casos en curso del comprador](../capturas/autoayuda/08_casos_comprador_en_curso.jpg)

### 6.9 Estado de cuenta

Cargos de tus órdenes, abonos de anticipos y pagos de saldo, y tu **Saldo por pagar**.

- **Tarjetas:** Órdenes, Abonos y Anticipos por confirmar. **Filtros:** tipo de movimiento, estado, mes y búsqueda.
- Solo suman los anticipos confirmados, comprometidos o aplicados; los demás dicen «No suma al saldo».
- Una orden cancelada aparece sin cargo. Si tus abonos superan tus cargos, verás un **saldo a favor**.
- **Exportar** descarga en Excel lo filtrado; **Imprimir (PDF)** genera el estado completo.

![Estado de cuenta con saldo a favor](../capturas/e5/16-estado-cuenta-saldo-a-favor.jpg)

![Estado de cuenta](../capturas/e5/17-estado-cuenta.jpg)

![Estado de cuenta en PDF](../capturas/e5/22-pdf-estado-cuenta.png)

### 6.10 Mis proveedores

Fabricantes con los que ya compraste, con calificación, órdenes y total. **Tarjetas:** Para recomprar y Bien calificados.

- **Recomprar:** pulsa **Recomprar**, revisa el mensaje y pulsa **Enviar cotización**. Se crea una cotización nueva con la misma cantidad, tallas e Incoterm; cuenta en tu límite mensual. Si el producto ya no está publicado, dice «Ya no se vende».
- **Escribirle** abre el chat con el fabricante.

![Mis proveedores](../capturas/e5/01-mis-proveedores.jpg)

![Confirmar la recompra](../capturas/e5/02-recomprar.jpg)

![Cotización de recompra creada](../capturas/e5/03-cotizacion-recompra.jpg)

### 6.11 Chat protegido

- Inicia una conversación desde la ficha (**Consultar por chat**) o el perfil de un fabricante (**Chat**). También hay conversaciones ligadas a una cotización u orden.
- **Tarjetas:** Activas esta semana, Sobre una orden y Sin mensajes. **Filtros:** tema y empresa.
- Escribe y pulsa **Enviar**.
- Un mensaje con teléfono, correo, red social o enlace **no se envía**: queda retenido para revisión de JCB. Puedes pulsar **Apelar**, explicar el motivo y **Enviar apelación** (una vez por mensaje). Si JCB la acepta, se publica con los datos ocultos.

![Chat: un mensaje publicado y otro retenido](../capturas/e3/04-chat-mensaje-retenido.jpg)

### 6.12 Recomienda y gana

Recomienda empresas y gana puntos canjeables.

1. **Compartir tu código:** pulsa **Copiar enlace** o **Compartir por WhatsApp**.
2. **Recomendar una empresa:** pulsa **Recomendar empresa**, escribe el nombre, el tipo de cuenta y un correo o teléfono de contacto (solo lo ve JCB) y pulsa **Enviar recomendación**.
3. Sigue el avance en **Mis referidos** (tarjetas En proceso, Calificados y Rechazados).
4. **Canjear:** en **Premios**, pulsa **Canjear premio** en uno que alcances y confirma con **Canjear**.

Recibes los puntos cuando JCB califica al referido: un comprador, al pagar su membresía o tener su primer anticipo confirmado; un fabricante, al ser aprobado y publicar un producto. Solo cuentan empresas nuevas con RUC o RIF distinto al tuyo; si ya estaba en la plataforma o alguien la recomendó antes, JCB rechaza la recomendación. Los puntos vencen (el plazo está en **Cómo funciona**). Un premio de plan superior vuelve a tu plan anterior en la fecha indicada.

![Código y enlace de recomendación](../capturas/e6/02-recomienda-y-gana.jpg)

![Recomendar una empresa](../capturas/e6/03-recomendar-empresa.jpg)

![Referido invitado](../capturas/e6/04-referido-invitado.jpg)

![Premios disponibles](../capturas/e6/15-premios.jpg)

![Canje de plan superior](../capturas/e6/16-canje-plan-superior.jpg)

### 6.13 Mi membresía

Muestra tu plan actual, hasta cuándo rige, los demás planes y tus pagos. Todos incluyen chat protegido y TRADE PROTECT.

1. Pulsa **Pagar el plan** en el que quieres, o **Renovar** en el tuyo.
2. Elige los meses y la moneda. Si tienes un cupón, escríbelo y pulsa **Aplicar**.
3. Transfiere el total a la cuenta de JCB.
4. Escribe la referencia y la fecha, sube el voucher y pulsa **Registrar pago**.

JCB verifica el pago y activa el plan; te llega un aviso. Mientras tanto puedes anularlo en **Mis pagos de membresía**. Al renovar, los meses se suman desde tu vencimiento. Te avisamos 7 días y 1 día antes de vencer; si no renuevas, vuelves al plan gratis sin perder tus datos.

![Mi membresía](../capturas/f2-5/07-mi-membresia.jpg)

![Pagar un plan](../capturas/f2-5/08-pagar-plan.jpg)

**Que pague otra persona:** elige el plan y los meses, genera el enlace y envíalo a quien hará la transferencia. Verá el monto y subirá el voucher sin ingresar a tu cuenta. Sirve una sola vez y vence a los 7 días.

![Página de pago, sin ingresar a la plataforma](../capturas/pendientes-reunion/09-pagar-sin-sesion.jpg)

### 6.14 Mi cuenta

Además de lo descrito en [4.9](#49-mi-cuenta-y-seguridad):

- **Perfil:** edita contacto, teléfono, correo o ciudad de la empresa y pulsa **Guardar cambios**.
- **Direcciones de entrega:** pulsa **Agregar**, escribe el nombre y la dirección con ciudad y pulsa **Guardar**. **Hacer principal** define la dirección que se usa por defecto.

![Datos de la empresa y documentos](../capturas/e1/08-cuenta-datos-empresa.jpg)

![Dirección de entrega principal](../capturas/e1/09-direcciones-entrega.jpg)

### 6.15 Ayuda y soporte

Pestañas **Asistente**, **Preguntas frecuentes** (con búsqueda), **Primeros pasos** (marca cada paso al completarlo) y **Mis tickets**.

**Preguntar al asistente:** escribe tu pregunta o elige un tema, e indica si la respuesta te sirvió. Si no, pulsa **Hablar con un asesor**: se abre un ticket con tu pregunta.

![Asistente de ayuda](../capturas/f2-6/01-asistente.jpg)

**Abrir un ticket:**

1. Pulsa **Nuevo ticket**, elige el área y la prioridad y, si aplica, la orden. Escribe asunto y mensaje y pulsa **Crear ticket** (código TK-0001).
2. Cuando JCB responde, el ticket pasa a «Respondido» y recibes un aviso. Si contestas, vuelve a «Abierto».
3. Lo cierra JCB. Todos los usuarios de tu empresa ven los tickets de la empresa.

![Preguntas frecuentes](../capturas/e6/05-ayuda-preguntas.jpg)

![Ticket creado](../capturas/e6/06-ticket-creado.jpg)

### 6.16 Seguimiento de exportación

Dónde está tu mercadería, tramo por tramo, desde el almacén de JCB en Lima hasta la entrega. Está en el menú, en **Mis compras**.

- **Tarjetas:** Por consolidar, En preparación, En tránsito y Entregadas. **Filtros:** estado, vía y búsqueda.
- Cada orden muestra su consolidado, la vía y cada tramo con su fecha. Un **consolidado** es la expedición en la que JCB junta tu mercadería con otra que va al mismo destino; solo ves tus órdenes.
- Cada nuevo tramo te llega como aviso.

![Seguimiento de exportación](../capturas/configuracion-y-diseno/01-seguimiento.jpg)

---

## 7. Fabricante

Menú del fabricante: **Mi taller** (Inicio, Mis productos, Solicitudes de cotización, Muestras, Mis órdenes, Reclamos y devoluciones, Mis clientes, Mis pagos y saldos, Planificación y capacidad, Chat protegido) y **Cuenta** (Recomienda y gana, Mi membresía, Perfil del fabricante, Mi verificación, Mi cuenta y seguridad, Ayuda y soporte).

> Si JCB te pidió más información durante la evaluación, solo verás **Mi verificación** y **Mi cuenta y seguridad** hasta que te aprueben.

### 7.1 Inicio

Resume tu taller: solicitudes por cotizar, órdenes activas, productos frente al límite de tu plan, tu calificación y pedidos entregados, ventas por mes (valor de tu mercadería, sin la comisión de JCB), tus productos más vistos y el **uso de tu plan**. Accesos rápidos: **Cotizar**, **Subir producto** y **Ver planes**.

![Inicio del fabricante](../capturas/e6/18-inicio-fabricante.jpg)

![Inicio del fabricante con el gráfico de ventas](../capturas/diseno/10_inicio_fabricante.jpg)

### 7.2 Mis productos

**Tarjetas:** Publicados, En revisión, Rechazados y Pausados. **Filtros:** estado, categoría y búsqueda. Arriba de la tabla se ve el límite de video de tu plan.

**Subir un producto:**

1. Pulsa **Subir producto**.
2. Completa nombre, categoría, precio (indica si incluye impuesto), pedido mínimo y tallas.
3. Agrega hasta 4 fotos, el video (con la duración máxima de tu plan), las variantes de color y talla con su stock, y las especificaciones (composición, gramaje, tejido, cuidado, capacidad mensual, días de producción).
4. Pulsa **Enviar a revisión**. JCB lo modera antes de publicarlo.

![Subir producto](../capturas/e2/01-subir-producto.jpg)

![Producto en revisión](../capturas/e2/02-mis-productos-en-revision.jpg)

- **Editar:** los cambios de precio, pedido mínimo u otros datos se aplican de inmediato; los de fotos o video vuelven a revisión.
- **Pausar / Reactivar:** pausar lo oculta del catálogo; reactivar lo envía otra vez a revisión.
- **Rechazado:** lee el motivo en la columna Estado, pulsa **Editar**, corrige y guarda para reenviarlo.
- **Eliminar:** un producto con cotizaciones en curso u órdenes no se elimina; puedes pausarlo.

Todos tus productos no eliminados cuentan para el límite del plan, también los pausados. Los textos no pueden incluir datos de contacto.

### 7.3 Solicitudes de cotización

**Tarjetas:** Por responder, Contraofertas por resolver, Esperando al comprador y Aceptadas. **Filtros:** estado, comprador, ciudad y búsqueda.

**Responder:**

1. Abre una solicitud «Solicitada» y pulsa **Cotizar**.
2. Completa los precios por escala de volumen (cada escala empieza en una cantidad mayor que la anterior; la primera cubre la cantidad pedida). El formulario sugiere escalas.
3. Indica si tus precios **incluyen impuesto**: el comprador siempre ve el precio sin impuesto.
4. Indica plazo, validez de la oferta y condición de pago, y pulsa **Enviar cotización**.

Una cotización respondida no se edita.

![Responder con escalas](../capturas/e3/05-responder-con-escalas.jpg)

![Precios que incluyen impuesto](../capturas/revision/04_responder_con_impuesto.jpg)

**Contraoferta:** abre la cotización con «Contraoferta pendiente», revisa el precio propuesto y pulsa **Aceptar** o **Mantener mi precio**.

Si el comprador acepta, se crea una orden y te llega un aviso.

### 7.4 Muestras

1. En una muestra «Solicitada», pulsa **Enviar la muestra**.
2. Escribe el courier y el número de seguimiento (por ejemplo «Olva · 4471288»; no se aceptan correos ni enlaces) y pulsa **Avisar al comprador**.
3. El comprador la marca como recibida y luego la aprueba o no; recibes un aviso en cada cambio. Si no la aprueba, lees qué puntos mejorar.

![Muestra enviada con guía](../capturas/e3/07-muestra-enviada.jpg)

### 7.5 Mis órdenes

Ves las órdenes de tus clientes con el **valor de tu mercadería** (no ves el total del comprador, la comisión ni el anticipo). El expediente tiene las pestañas Resumen, Producción, Documentos y Términos.

1. **Aceptar los términos:** pestaña **Términos**, marca **Leí y acepto los términos de esta orden** y pulsa **Aceptar términos**.
2. **Marcar un hito:** pulsa **Marcar** con el nombre del siguiente hito y confirma con **Marcar hito**. Tú marcas Producción iniciada, Control de calidad y Despachado desde Gamarra, en ese orden. «Producción iniciada» exige el anticipo confirmado y los términos aceptados por ambas partes.
3. **Cargar evidencias:** en **Producción**, pulsa **Cargar evidencia** y elige foto, video o documento (por ejemplo el informe de calidad). Se puede desde «Anticipo confirmado» hasta «Despachado desde Gamarra». El comprador las ve.

**Documentos** del fabricante: orden de compra de JCB, fotos y video de producción, informe de control de calidad, guía de remisión Gamarra y constancia de entrega.

![Expediente del fabricante](../capturas/e4/07-expediente-fabricante.jpg)

![Producción iniciada rechazada sin términos](../capturas/e4/08-hito-sin-terminos.jpg)

![Hitos y evidencia de producción](../capturas/e4/09-produccion-evidencia.jpg)

![Orden de compra (PDF)](../capturas/e4/23-pdf-orden-compra.png)

![Guía de remisión Gamarra (PDF)](../capturas/e5/21-pdf-guia-remision.png)

### 7.6 Reclamos y devoluciones

- Puedes abrir **reclamos** (por ejemplo por un pago): pulsa **Tengo un problema**, elige la orden y qué pasó, describe el problema y pulsa **Enviar a JCB**. Estos reclamos son entre tu taller y JCB; el comprador no los ve.
- **Proponer una solución:** cuando JCB te la pide, el reclamo dice «Te toca». Elige reponer las unidades, descontar su valor, otra fecha de entrega o explicar lo que pasó, y pulsa **Enviar a JCB**. JCB decide.
- Las devoluciones y cancelaciones las pide el comprador.
- **Responder una cancelación:** cuando la producción ya se inició, abre el caso, revisa la tarjeta **Cancelación de la orden** y pulsa **Aceptar la cancelación** o **No aceptar**, con un comentario. Si aceptas, JCB puede aprobarla.

### 7.7 Mis clientes

Compradores con los que tienes órdenes, con ciudad, órdenes, valor de tu mercadería y última orden. **Tarjetas:** Activos (compraron en 90 días), Sin pedidos recientes y Frecuentes (2 órdenes o más). No se muestra el contacto del comprador.

![Mis clientes](../capturas/e5/18-mis-clientes.jpg)

### 7.8 Mis pagos y saldos

Lo que JCB te paga por cada orden: valor de la mercadería, ajustes, lo cobrado, lo que falta y el estado (Por pagar, Solicitado, Aprobado, Pagado o Cancelada).

- **Tarjetas:** Por cobrar, Pago en camino, Cobrado y Ajustes.
- **Detalle** muestra los pagos recibidos (con **Comprobante**) y los ajustes aplicados con su motivo. En modalidad B también ves el número de la orden de compra de JCB.
- «Aprobado» significa que JCB ya aprobó un pago y está por hacerlo.
- Recibes pagos desde que la orden llega a «Anticipo confirmado». Si no estás de acuerdo con un pago o ajuste, abre un reclamo.

![Mis pagos y saldos](../capturas/f2-2/05_mis_pagos_fabricante.jpg)

### 7.9 Planificación y capacidad

El cronograma de tus órdenes activas por hito, el uso de tu capacidad mensual frente a la de tu plan y el calendario de entregas (igual que en [5.4.2](#542-planificacion), solo con tus órdenes).

![Planificación y capacidad del fabricante](../capturas/e4/10-planificacion-fabricante.jpg)

### 7.10 Chat protegido

Funciona como el del comprador (ver [6.11](#611-chat-protegido)). Las consultas generales las inicia el comprador; tú puedes escribir desde una cotización u orden en la que participes (**Chat**). No compartas tu contacto: los términos de cada orden restringen el contacto comercial fuera de la plataforma.

### 7.11 Perfil del fabricante y Mi verificación

- **Perfil del fabricante:** razón social, RUC, rubro, punto de producción, estado y fecha de alta. El punto de producción se edita en **Mi cuenta y seguridad > Perfil**. Los compradores ven tu razón social, rubro, plan, calificación, opiniones y productos; no tu dirección ni tu contacto.
- **Mi verificación:** tus documentos y la evaluación de JCB por criterio (estrellas de 1 a 5). **Tarjetas:** Sin adjuntar, Por verificar y Verificados.
  Cada documento indica **Qué debe tener** y, si lo redactas tú, trae su **formato** para descargar.
  1. Pulsa **Adjuntar** (o **Reemplazar** si venció) en el documento y elige un PDF o imagen.
  2. Queda «Pendiente» hasta que JCB lo verifique.

Mantén tus documentos vigentes para conservar el estado «Aprobado».

![Mi verificación](../capturas/e1/15-mi-verificacion.jpg)

![Tarjeta «Sin adjuntar» en Mi verificación](../capturas/autoayuda/11_verificacion_sin_adjuntar.jpg)

### 7.12 Recomienda y gana, membresía, cuenta y ayuda

- **Recomienda y gana:** igual que para el comprador (ver [6.12](#612-recomienda-y-gana)). Un plan superior te da más productos, videos más largos y más visibilidad mientras dure el premio.
- **Mi membresía:** igual que para el comprador (ver [6.13](#613-mi-membresia)). El plan define tu límite de productos, la duración del video y tu nivel de recomendación. Si bajas de plan y superas el límite, no puedes subir productos nuevos.
- **Mi cuenta y seguridad:** ver [4.9](#49-mi-cuenta-y-seguridad). En **Perfil** también editas el punto de producción.
- **Ayuda y soporte:** igual que para el comprador (ver [6.15](#615-ayuda-y-soporte)). Para cambiar la razón social o el RUC, abre un ticket.

### 7.13 Mi publicidad

Contrata espacios para destacar tu marca: el banner del catálogo, el destacado de una categoría o los primeros resultados de búsqueda.

1. Pulsa **Contratar** en el espacio que quieres.
2. Elige la categoría (si aplica), la fecha de inicio y los días.
3. Transfiere el total a la cuenta de JCB, sube el voucher y pulsa **Enviar solicitud**.

JCB la activa al verificar el pago, y termina sola al cumplir los días. Mientras esté por verificar puedes cancelarla en **Mis contrataciones**. Tu empresa debe estar aprobada y tener al menos un producto publicado.

![Mi publicidad](../capturas/f2-5/09-mi-publicidad.jpg)

![Contratar un espacio](../capturas/f2-5/10-contratar-espacio.jpg)

---

## 8. Registro de empresas

### 8.1 Crear cuenta

**Quién:** compradores y fabricantes nuevos.

1. En la pantalla de ingreso, abre la pestaña **Crear cuenta**.
2. **Tipo de cuenta:** elige **Comprador** o **Fabricante** y pulsa **Continuar**. Al fabricante se le muestra qué documentos debe tener a la mano.
3. **Datos personales:** país, documento, nombres, apellidos, cargo, teléfono y correo de quien representa a la empresa. Con ese correo ingresarás.
4. **Datos de la empresa:** RUC o RIF, razón social, dirección, ciudad y rubro (opcional). El fabricante también indica su cuenta bancaria y su cuenta de detracciones.
5. **Términos y responsabilidades:** el fabricante, además, descarga la carta con sus datos, la firma y la adjunta con los demás documentos (ver 8.2). Abre los términos, marca las tres aceptaciones y pulsa **Enviar solicitud**.
6. Verás **Solicitud enviada**: JCB revisará tu solicitud y te avisará por correo cuando tu cuenta esté activa.

**Atrás** vuelve al paso anterior sin perder lo escrito.

![Datos personales](../capturas/registro-y-pagos/02-datos-personales.jpg)

![Datos de la empresa sin completar](../capturas/registro-y-pagos/03-errores.jpg)

![Documentos y responsabilidades](../capturas/registro-y-pagos/06-documentos.jpg)

### 8.2 Documentos del fabricante

El comprador no presenta documentos: JCB lo aprueba con los datos que registró.

Formatos: PDF (hasta 10 MB) o imagen JPG, PNG o WEBP (hasta 5 MB).

Son obligatorios al registrarse:

- Ficha RUC vigente (SUNAT)
- Documento del representante
- Foto del local o fábrica
- Carta de responsabilidad de servicios

Los demás (constancias, marca, muestras, referencias, declaración y logo) se adjuntan después, en **Mi verificación**. JCB no aprueba a un fabricante hasta verificar los obligatorios.

### 8.3 Registro por invitación

La invitación es opcional: un fabricante también puede registrarse por su cuenta. Cuando JCB lo invita, recibe un enlace (válido 14 días). Al abrirlo, la pantalla **Crear cuenta** indica «Registro por invitación de JCB para …», con el tipo Fabricante fijo y los datos precargados. Sigue los mismos pasos.

![Registro por invitación](../capturas/registro-y-pagos/01-fabricante-invitacion.jpg)

### 8.4 Registro con código de recomendación

Si llegas con el enlace de una empresa que te recomendó, la pantalla indica «Te registras con el código de recomendación …». Al completar el registro, esa empresa ve tu avance en Recomienda y gana.

### 8.5 Qué pasa después

| Tipo | Estado al registrarse | Siguiente paso |
|---|---|---|
| Comprador | Pendiente | JCB revisa sus datos y lo aprueba (Activo). |
| Fabricante | En revisión | JCB verifica los documentos, lo evalúa y lo aprueba, le pide más información o lo rechaza. |

- Mientras tanto, al intentar ingresar verás «Tu solicitud está en evaluación por JCB...».
- Al aprobarte, recibes el aviso y el correo para **crear tu contraseña**; ese enlace vale 72 horas (ver [2.5](#25-crear-tu-contrasena-desde-el-enlace)). Mientras el correo no esté configurado, comunícate con JCB para recibir el enlace.
- El fabricante empieza con el plan Básico y el comprador con el plan Starter, salvo que JCB asigne otro.

---

## 9. Preguntas frecuentes

**No puedo ingresar: «El correo o la contraseña no son correctos».**
Revisa el correo y que Bloq Mayús no esté activo. Tras 5 intentos seguidos debes esperar un momento; tras 10 con tu correo, 15 minutos.

**Pedí recuperar mi contraseña y no me llega el correo.**
El correo de la plataforma todavía no está configurado. Comunícate con JCB.

**Soy de JCB y cambié de celular: no tengo el código de dos pasos.**
No hay códigos de recuperación en esta versión. Comunícate con el administrador de JCB.

**Dice que mi solicitud está en evaluación.**
JCB aún no aprueba a tu empresa. Si eres fabricante y te pidieron más información, completa tus documentos en Mi verificación.

**No veo un módulo o un botón que necesito.**
Tu rol no tiene acceso o tiene nivel Ver. Pide el acceso al administrador (Equipo y permisos). Si un pendiente del Centro de control no tiene botón, es por lo mismo.

**No puedo aprobar una solicitud de pago, un ajuste o una cancelación.**
Necesitas nivel Aprobar y no haberla solicitado tú.

**¿Por qué no puedo aceptar una cotización?**
La oferta venció o hay una contraoferta pendiente. Si venció, pide una nueva.

**¿Por qué no puedo pedir más cotizaciones?**
Alcanzaste el límite mensual de tu plan. Espera al mes siguiente o pide un plan superior en Mi membresía.

**¿Por qué mi orden no empieza la producción?**
Falta que JCB confirme y vincule tu anticipo, o que tú o el fabricante acepten los términos de la orden.

**Mi mensaje del chat no se envió.**
Tenía un teléfono, correo, red social o enlace. Queda en revisión de JCB; puedes apelar una vez.

**¿Cuándo pido devolución y cuándo cancelación?**
Cancelación antes del despacho desde Gamarra; devolución desde el despacho.

**¿Recupero mi anticipo si cancelo?**
Completo si la producción no empezó. Si ya empezó, con la aceptación del fabricante y descontando lo pagado al taller.

**¿Dónde están la proforma y la factura?**
En la pestaña Documentos de la orden. Se habilitan a medida que la orden avanza.

**Soy fabricante y no puedo subir más productos.**
Llegaste al límite de tu plan (cuentan también los pausados). Elimina alguno o pide un plan superior.

**Cambié la foto de un producto publicado y desapareció del catálogo.**
Los cambios de fotos o video vuelven a revisión de JCB. Los de precio se aplican de inmediato.

**¿Cómo cambio la razón social, el RUC o el RIF?**
Con un ticket en Ayuda y soporte. No se cambian desde la plataforma.

**Borré algo por error.**
El administrador puede restaurarlo desde la Papelera.

**¿Por qué una orden está «Atrasada»?**
El siguiente hito pasó su fecha plan hace más de 3 días (valor configurable).

**¿Por qué no sale mi mercadería del almacén de JCB?**
Falta que pagues el saldo o que JCB confirme tu pago. Revísalo en la orden, en la pestaña Pagos.

**Dice que el número de operación ya se usó.**
Cada operación bancaria sirve para un solo pago. Revisa el número; si es correcto, comunícate con JCB.

**¿Quién puede cambiar el logo y los colores?**
Solo un administrador de JCB, con la opción «Diseño» de su menú. El cambio publicado lo ven todos.

**¿Se puede pagar con tarjeta?**
Todavía no. Los pagos se hacen por transferencia y JCB los registra.

---

## 10. Glosario

| Término | Definición |
|---|---|
| **ADVANCE CONTROL** | Módulo de JCB que verifica, confirma, vincula, reembolsa y cierra los anticipos de los compradores. |
| **Ajuste** | Suma o descuento aprobado sobre el valor que JCB debe al fabricante (código AJ-0001). |
| **Anticipo** | Pago por adelantado del comprador, protegido por JCB y aplicado a una sola orden (código AN-0001). |
| **Apelación** | Pedido del autor de un mensaje retenido para que JCB lo publique. Una por mensaje. |
| **Área responsable** | Área de JCB que atiende un caso (Comercial, Almacén, etc.). |
| **Bitácora** | Registro inmutable de las acciones importantes. |
| **Caso** | Reclamo, devolución o cancelación de una orden (código RC-0001). |
| **Chat protegido** | Conversación dentro de la plataforma que retiene los datos de contacto directo. |
| **Condición de pago** | Porcentaje de anticipo y saldo que fija el fabricante en su cotización (por ejemplo 50 % anticipo, 50 % contra despacho). |
| **Contraoferta** | Precio que propone el comprador sobre una cotización respondida. Una por cotización. |
| **Consolidado** | Expedición que junta la mercadería de varias órdenes con el mismo destino (código C-0001). |
| **Cotización** | Solicitud de precio del comprador y respuesta del fabricante (código CT-0001). |
| **Días hábiles** | Lunes a viernes, sin los feriados registrados por JCB. |
| **Escala de precio** | Precio por unidad según la cantidad pedida. |
| **Expediente** | Ficha completa de una orden, con sus pestañas. |
| **Hito** | Cada una de las seis etapas de una orden. |
| **Incoterm** | Término de comercio internacional que indica quién asume costos y riesgos del envío. |
| **Modalidad A · Intermediación** | JCB intermedia y cobra una comisión. |
| **Modalidad B · Trading** | JCB compra al fabricante y revende al comprador con un margen. |
| **Kardex** | Registro de ingresos, salidas y saldo de cada talla y color en el almacén. |
| **Lote** | Mercadería que entró en una misma recepción (código LT-0001). |
| **MOQ / pedido mínimo** | Cantidad mínima que se puede cotizar de un producto. |
| **Nivel (Ver, Editar, Aprobar)** | Lo que un rol de JCB puede hacer en un módulo. |
| **Orden** | Compra creada al aceptar una cotización (código OC-AAMM-NNN). |
| **Orden de compra nacional** | Compra de JCB al fabricante en la modalidad B (código ON-0001). |
| **Packing list** | Documento con los bultos y el contenido del envío. |
| **Plan** | Membresía de la empresa, con sus límites y beneficios. |
| **Referido** | Empresa recomendada por otra en Recomienda y gana. |
| **Saldo del fabricante** | Valor de la mercadería ± ajustes aprobados − pagos. |
| **Solicitud de pago** | Pedido de pago al fabricante que otra persona aprueba (código SP-0001). |
| **Tarjeta que filtra** | Indicador que, al pulsarlo, deja en la lista solo esos registros. |
| **Ticket** | Consulta de soporte de una empresa a JCB (código TK-0001). |
| **TRADE PROTECT** | Términos de cada orden que aceptan comprador y fabricante; protegen anticipo, contacto y plazos. |
| **Valor transado** | Suma del valor de las órdenes vigentes. |

---

## 11. Anexo: pantallas sin captura

Estas pantallas existen y se describen en el manual, pero no tienen captura en esta versión:

- **Acceso:** ventana Recuperar contraseña; segundo paso del ingreso con verificación en dos pasos (omitida a propósito porque muestra la clave secreta); activación de dos pasos de una empresa.
- **Personal de JCB:** Planificación (vista de JCB), Muestras (vista de JCB) y el menú actual de los roles distintos de Administrador.
- **Comprador:** Recomendados para mí, Mis favoritos, lista de Fabricantes verificados, Muestras y Mis anticipos (lista).
- **Fabricante:** Reclamos y devoluciones (incluida la respuesta a una cancelación), Chat protegido, Recomienda y gana, Mi membresía, Perfil del fabricante, Mi cuenta y seguridad, Ayuda y soporte, menú limitado del fabricante al que se pidió más información.
- **Registro:** registro con código de recomendación.
