# APP-5 · Cuenta y red en la app

Fecha: 11/12/2026. Análisis: `docs/analisis/ANALISIS_APP_MOVIL.md` (sección 4). Código: `jcb-conecta-app` y un cambio pequeño en `jcb-conecta-backend`. Entrega anterior: `docs/cambios/CAMBIOS_APP_4.md`.

## 1. Qué se construyó

| Pantalla | Detalle |
|---|---|
| Crear cuenta (desde el ingreso) | Cuatro pasos con barra de avance. **1. Tipo de cuenta:** comprador o fabricante, y código de recomendación opcional; también llega con un enlace `…/registro?ref=CÓDIGO`. **2. Datos de la empresa:** razón social, RIF o RUC, país (fijo según el tipo), ciudad, rubro y punto de producción (solo el fabricante), persona de contacto y correo. **3. Documentos:** los que pide JCB para cada tipo, con los obligatorios marcados, elegidos del teléfono (PDF o imagen). **4. Confirmar:** resumen y aceptación de términos y privacidad. Cada paso se valida en el teléfono; si el servidor rechaza algo, la app vuelve al paso del dato con error. Al terminar: «Solicitud enviada» y «Volver a ingresar». |
| Mi cuenta y seguridad | Pestañas **Perfil, Notificaciones, Seguridad, Direcciones** (comprador) y **Plan**. **Perfil:** datos de contacto de la empresa (razón social e identificador solo lectura), documentos cargados (se abren con el menú del teléfono) y nombre del usuario. **Notificaciones:** cada aviso «En la app» y «Correo»; cada interruptor se guarda al tocarlo y vuelve atrás si falla. **Seguridad:** cambiar contraseña con medidor de fuerza; verificación en dos pasos; sesiones activas con «Cerrar» para las demás. **Direcciones:** direcciones de entrega, agregar y elegir la principal. **Plan:** plan actual y enlace a Mi membresía. En todas las pestañas: la política de privacidad, con «Aceptar la política» y «Solicitar mis datos» (crea un ticket a soporte). |
| Verificación en dos pasos | Al activarla, la app muestra la clave y el botón «Abrir en mi app autenticadora», que pasa la clave a esa app del mismo teléfono (en el celular no se puede escanear un QR de la propia pantalla). También se puede copiar la clave. Se confirma con el código de 6 dígitos. Para desactivarla se pide la contraseña. |
| Mi membresía | Planes del tipo de empresa con precio, beneficios y el plan actual destacado. Avisos de plan por premio y de solicitud pendiente. «Solicitar cambio a {plan}». |
| Recomienda y gana | Código y enlace con «Copiar enlace», «Compartir» y «WhatsApp». Puntos, nivel, referidos calificados y próximo premio con su avance. Pestañas: **Mis referidos** (tarjetas, filtros, búsqueda y avance de cada uno), **Premios** («Canjear premio» con confirmación o «Te faltan N pts») y **Cómo funciona**. «Recomendar empresa» con nombre, tipo y contacto. |
| Mi verificación (fabricante) | Estado del expediente, tarjetas (sin adjuntar, por verificar, verificados), filtro y búsqueda de documentos. Cada documento se ve, se adjunta o se reemplaza desde el teléfono. Evaluación de JCB con estrellas. |
| Ayuda y soporte | Pestañas **Preguntas frecuentes** (con búsqueda sin tildes), **Primeros pasos** (marcar y desmarcar, con avance) y **Mis tickets** (tarjetas, filtro, búsqueda y conversación, con respuesta mientras el ticket no esté cerrado). «Nuevo ticket». Como en la web, las empresas no cierran tickets: los cierra soporte. |

Con APP-5, todos los módulos de compradores y fabricantes tienen su pantalla en la app. La pantalla de «módulo pendiente» queda para módulos nuevos que aún no lleguen.

**Cambio en el backend:**
- La app se identifica con el User-Agent `JCBConectaApp/1.0 (Android)`, o `(iPhone)` en iOS.
- El backend la reconoce (`SesionService::dispositivo`), así que en «Sesiones activas» se ve «App JCB CONECTA · Android» en lugar de «Navegador · otro sistema».
- Se agregó la prueba `AccesoTest::test_la_sesion_de_la_app_movil_se_reconoce_en_sesiones_activas`.
- No hay cambios en la base de datos ni en la web.

## 2. Diferencias con la web y motivo

| Tema | Web | App | Motivo |
|---|---|---|---|
| Dos pasos | Muestra la clave para copiarla | Botón «Abrir en mi app autenticadora», más la clave para copiar | En el teléfono la app autenticadora está en el mismo equipo. |
| Recomienda y gana | «Copiar enlace» y enlace a WhatsApp | Además, «Compartir» con el menú del teléfono | Permite enviar el código por cualquier app. |
| Crear cuenta | Se abre por enlace con invitación de JCB (`?invitacion=`) o con código (`?ref=`) | Se abre desde el ingreso, con el código opcional; la invitación de JCB sigue en la web | Las invitaciones llegan por correo con enlace a la web (P-73). |
| Membresía | Grilla de tres columnas | Una tarjeta por plan | Ancho de la pantalla. |
| Recomienda y gana, tabla de referidos | Tabla | Lista con la barra de avance | Ancho de la pantalla. |

## 3. Verificación

**Pruebas automáticas:**
- App (`flutter test`): 58 de 58, con 10 nuevas:
  - Mi cuenta: guarda los datos de la empresa; el nombre solo se guarda si cambió.
  - Notificaciones: cada interruptor envía la lista completa.
  - Seguridad: contraseña con su medidor de fuerza, activar los dos pasos (exige 6 dígitos) y cerrar otra sesión.
  - Direcciones de entrega y aceptar la política de privacidad.
  - Membresía: solicitar el cambio de plan.
  - Recomienda y gana: recomendar una empresa y canjear un premio con confirmación.
  - Mi verificación: tarjetas, evaluación y documento por adjuntar.
  - Ayuda y soporte: búsqueda en las preguntas, primeros pasos y respuesta a un ticket.
  - Crear cuenta de comprador: los cuatro pasos con validación (datos vacíos, correo inválido, términos) y el envío.
  - Crear cuenta de fabricante: pide rubro, punto de producción y el documento obligatorio.
  - Además, la prueba de «módulo pendiente» ahora usa un módulo inexistente, porque ya no queda ninguno por llegar.
- Backend (`php artisan test --filter=AccesoTest`): 11 de 11, con la prueba nueva.

`flutter analyze`: sin observaciones.

**En el emulador de Android**, contra el backend local, con un comprador y un fabricante temporales que se borraron al terminar:
- **Crear cuenta** completa con dos documentos en PDF del selector de archivos. Se creó la solicitud «Prueba App Registro C.A.».
- **Mi cuenta:**
  - Datos de la empresa guardados.
  - Un aviso cambiado y la política aceptada.
  - Dos pasos activado (con el código generado en el servidor local) y luego desactivado con la contraseña.
  - Una dirección agregada.
  - «App JCB CONECTA · Android» en sesiones, y cierre de la otra sesión.
- **Mi membresía** con el plan por premio. No se solicitó un cambio, para no dejar una solicitud pendiente.
- **Recomienda y gana** con una recomendación enviada.
- **Ayuda:** preguntas, primeros pasos, ticket nuevo y respuesta.
- **Mi verificación del fabricante:** los seis documentos, la evaluación y un documento abierto con el menú del teléfono.

**Corregido durante la prueba:**
- la sesión de la app aparecía como «Navegador · otro sistema» (ver el cambio en el backend);
- «Activo», «Verificado» y «Calificado» salían en gris;
- los botones del recuadro de Recomienda se veían como texto suelto sobre el fondo oscuro;
- los campos del diálogo de nueva dirección y de nuevo ticket estaban pegados.

**Datos de prueba en la base local:**
- La solicitud de cuenta «Prueba App Registro C.A.» (comprador, Pendiente), con su usuario inactivo `registro.app@prueba.local` y dos documentos. JCB la ve para aprobar o rechazar.
- En la empresa compradora de prueba quedaron la dirección de entrega «Tienda Valencia prueba app» y la recomendación «Empresa Recomendada Prueba App» (Invitado).
- El ticket de prueba TK-0003 se borró, porque impedía borrar al usuario temporal. Sus acciones en la bitácora quedaron sin usuario.

**Lo que no se pudo comprobar:**
- un teléfono físico ni iPhone;
- «Abrir en mi app autenticadora» con una app instalada: el emulador no tiene ninguna;
- en el emulador:
  - cambiar la contraseña;
  - solicitar un cambio de plan;
  - canjear un premio, porque no había puntos;
  - adjuntar un documento en Mi verificación, para no alterar el expediente real del fabricante.
  
  Todo eso está en las pruebas automáticas. La subida de documentos sí se probó en el emulador al crear la cuenta.

## 4. Pendiente

- APP-6: requisitos de las tiendas (eliminar cuenta en app, web y backend; política de privacidad pública; formularios de datos y textos de permisos) y tipografía dentro de la app.
- Lo de APP-1 sigue igual: licencias de Android (P-78), versiones de librerías y firma.
- El emulador de este equipo tiene poco espacio: para reinstalar hay que desinstalar antes o limpiar cachés (`adb shell pm trim-caches 999G`).

## 5. Capturas

| Captura | Qué muestra |
|---|---|
| ![](../capturas/app-5/01-crear-cuenta-tipo.jpg) | Crear cuenta: tipo de cuenta. |
| ![](../capturas/app-5/02-crear-cuenta-empresa.jpg) | Datos de la empresa. |
| ![](../capturas/app-5/03-crear-cuenta-documentos.jpg) | Documentos adjuntos. |
| ![](../capturas/app-5/04-crear-cuenta-confirmar.jpg) | Confirmación. |
| ![](../capturas/app-5/05-solicitud-enviada.jpg) | Solicitud enviada. |
| ![](../capturas/app-5/06-mi-cuenta-perfil.jpg) | Mi cuenta: datos de la empresa. |
| ![](../capturas/app-5/07-notificaciones-y-privacidad.jpg) | Preferencias de notificación y privacidad aceptada. |
| ![](../capturas/app-5/08-dos-pasos-activada.jpg) | Verificación en dos pasos activada. |
| ![](../capturas/app-5/09-sesiones-activas.jpg) | Sesiones activas con la app reconocida. |
| ![](../capturas/app-5/10-direcciones.jpg) | Direcciones de entrega. |
| ![](../capturas/app-5/11-mi-membresia.jpg) | Mi membresía con el plan por premio. |
| ![](../capturas/app-5/12-recomienda-y-gana.jpg) | Recomienda y gana. |
| ![](../capturas/app-5/13-mis-referidos.jpg) | Mis referidos con su avance. |
| ![](../capturas/app-5/14-primeros-pasos.jpg) | Primeros pasos. |
| ![](../capturas/app-5/15-mis-tickets.jpg) | Mis tickets con la conversación. |
| ![](../capturas/app-5/16-mi-verificacion.jpg) | Mi verificación del fabricante. |
