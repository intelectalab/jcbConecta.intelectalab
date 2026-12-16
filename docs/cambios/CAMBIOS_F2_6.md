# F2-6 · Atención y comunicación

Fecha: 12/12/2026. Verificado en local (MySQL 8.0 en Docker, PHP embebido, `npm run dev` y la app Android en el emulador).

Decisiones aplicadas de `docs/analisis/ANALISIS_FASE2.md`:
- **P-49 Chatbot:** palabras clave sobre una base de conocimiento propia, sin servicios externos. «Hablar con un asesor» crea un ticket de soporte.
- **P-50 WhatsApp:** plantillas, opt-in y registro de envíos, en modo de prueba hasta que JCB tenga la cuenta de Meta y el número.
- **P-59 Cumplimiento de plazos:** fecha comprometida = creación de la orden + plazo en días de la cotización.
- **P-62 Tablero de indicadores:** dentro de Reportes y del Centro de control, sin un módulo nuevo.
- El cliente autorizó decidir los detalles. Quedaron como **D-15 a D-22** en el análisis («Diseño de F2-6»).

Con esta entrega, **la Fase 2 está construida** (F2-1 a F2-6).

## 1. Qué se construyó

### Asistente de ayuda (comprador y fabricante, web y app Android)
Nueva pestaña **«Asistente»**, la primera de «Ayuda y soporte».
- **Pregunta:** el usuario escribe su pregunta o toca un tema sugerido.
- **Respuesta:** el asistente compara las palabras con las palabras clave de la base, sin tildes ni mayúsculas («anticipos» encuentra «anticipo»), y responde con la entrada más cercana.
  - Las palabras propias de un tema pesan más. Por ejemplo, «quiero cancelar mi pedido» lleva a «¿Puedo cancelar una orden?» y no a «¿Cómo sé qué pasa con mi pedido?».
- **Temas por tipo de usuario:** el comprador no ve los temas del fabricante (video, publicidad, pagos de JCB) y al revés.
- **Datos vigentes:** las respuestas leen los datos actuales. `{videos}` muestra los límites de video de cada plan y `{horas_reclamo}`, el plazo para reclamar de Configuración.
- **Valoración:** cada respuesta pregunta «¿Te sirvió?».
- **Hablar con un asesor:** aparece si no hay respuesta o si no sirvió.
  - Abre un ticket «Consulta del asistente: …» con la pregunta, lo que respondió el asistente y un detalle opcional.
  - JCB lo atiende en Ayuda y soporte, como cualquier ticket.
- En la app, el botón «Nuevo ticket» se oculta en esta pestaña para no tapar el campo de la pregunta.

### Asistente de ayuda (JCB)
Módulo nuevo en Plataforma: Administración y Gerencia con «Aprobar», Comercial con «Editar».
- **Base de conocimiento:**
  - Crear, editar, desactivar y eliminar respuestas. Lo eliminado vuelve desde la Papelera.
  - Cada respuesta tiene pregunta, palabras clave, texto, a quién aplica y orden.
  - Tarjetas que filtran: Activas, Con valoraciones negativas e Inactivas. Cada respuesta muestra cuántas veces se usó y cuántas sirvieron.
  - **Probar el asistente:** muestra qué respondería a una pregunta, como comprador o como fabricante, sin registrarla.
  - Viene con **14 respuestas**: las preguntas frecuentes de Ayuda y las del prototipo, corregidas. La membresía se paga y JCB la activa, y los límites de video se leen del plan.
- **Consultas:**
  - Todo lo que preguntan las empresas, con la respuesta dada, si sirvió y el ticket.
  - Tarjetas: Sin respuesta, No sirvieron y Derivadas a un asesor. Sirven para saber qué agregar a la base.
- El contador del menú muestra las consultas de la última semana sin respuesta o no útiles y sin ticket.

### WhatsApp Business
- **El usuario (web y app):** en «Mi cuenta y seguridad», pestaña Notificaciones:
  - registra su número con código de país y marca «Acepto recibir avisos de JCB CONECTA por WhatsApp»;
  - la aceptación queda guardada con fecha e IP;
  - aparece una columna **WhatsApp** junto a «En la app» y «Correo», con todos los avisos apagados hasta que el usuario los active;
  - puede dejar de recibir cuando quiera.
- **Cuándo se envía:** el aviso sale por WhatsApp solo si el usuario aceptó, eligió ese aviso y la plantilla del evento está activa.
- **Mensaje:** usa la plantilla del evento, con `{nombre}` (el nombre del usuario) y `{aviso}` (el mismo texto de la campana).
- **JCB, módulo «WhatsApp Business»** (Administración y Gerencia con «Aprobar», Comercial con «Ver»):
  - **Estado del canal:** modo prueba, conectado a Meta o apagado.
  - **Eventos y plantillas:** una por evento de aviso, con nombre en Meta, idioma, texto, vista previa y activa. Vienen activas cotización respondida, anticipo y avance de la orden, como en el prototipo.
  - **Enviar mensaje de prueba** a un número.
  - **Historial:** tarjetas Enviados, Simulados, Fallidos y Mensajes de prueba, con filtros por estado y evento.
- **Modos (`WHATSAPP_MODO`):**
  - `prueba`, el de ahora: registra los mensajes como «Simulado» y no los envía.
  - `meta`: envía por la Cloud API de Meta con la plantilla aprobada y sus dos parámetros. El envío se hace después de responder, como el push, y si Meta lo rechaza queda «Fallido» con el motivo.
  - `apagado`.

### Indicadores de la Fase 2 (Reportes y Centro de control)
Seis tarjetas nuevas en las dos pantallas:
- **Cumplimiento de plazos:** entregadas hasta su fecha comprometida (creación + plazo en días) sobre las entregadas.
- **Reclamos abiertos**, con los vencidos.
- **Consolidados en curso.**
- **Cobros aprobados** (membresía y publicidad).
- **Publicidad activa.**
- **Consultas al asistente**, con las que no tuvieron respuesta y las derivadas.

En Reportes, además:
- **Modalidad comercial:** ahora muestra también el valor de A y de B.
- **Excel:** suma una hoja **«Indicadores»** con todos los indicadores del periodo.
- **Rango de fechas:** se aplica a las órdenes y, en los cobros y las consultas, a su propia fecha.

El Centro de control suma **alertas** de pagos de membresía por verificar y de publicidad por aprobar.

## 2. Archivos

### Backend
| Archivo | Cambio |
|---|---|
| `database/migrations/2026_12_22_100000_crear_atencion_whatsapp_f2_6.php` | Tablas `conocimiento`, `consultas_asistente`, `plantillas_whatsapp` y `mensajes_whatsapp`. Columnas `users.whatsapp`, `users.whatsapp_aceptado_at` y `preferencias_notificacion.whatsapp`. `consentimientos.documento` admite «whatsapp». |
| `database/migrations/2026_12_22_100100_datos_iniciales_f2_6.php` | 14 respuestas, 7 plantillas, módulos «Asistente de ayuda» y «WhatsApp Business» y sus permisos. |
| `app/Models/Conocimiento.php`, `ConsultaAsistente.php`, `PlantillaWhatsapp.php`, `MensajeWhatsapp.php` | Modelos nuevos. |
| `app/Services/AsistenteService.php` | Palabras sin tildes ni palabras vacías, búsqueda con peso por rareza, datos vigentes en la respuesta, registro, valoración y derivación a ticket. |
| `app/Services/WhatsAppService.php` | Opt-in con consentimiento, aviso por evento, modo prueba, envío por la Cloud API de Meta e historial. |
| `app/Services/NotificacionService.php` | Canal WhatsApp en las preferencias y en cada aviso. |
| `app/Services/PanelService.php` | `fase2()`: indicadores para Reportes y el Centro de control. Alertas de cobros y publicidad. |
| `AsistenteController`, `WhatsappController`, `CuentaController` | Rutas nuevas (ver `routes/api.php`), declaradas en `config/permisos_rutas.php`. |
| `config/services.php`, `.env.example` | `WHATSAPP_MODO`, `WHATSAPP_TOKEN`, `WHATSAPP_NUMERO_ID` y `WHATSAPP_VERSION`. |
| `config/papelera.php`, `ContadoresService.php` | Respuestas del asistente en la Papelera. Contadores del menú. |
| `tests/Feature/AtencionTest.php` | 6 pruebas nuevas. |

### Web
| Archivo | Cambio |
|---|---|
| `components/soporte/Asistente.jsx`, `views/soporte/Ayuda.jsx` | Pestaña «Asistente» en Ayuda y soporte. |
| `views/asistente/AsistenteAdmin.jsx`, `views/whatsapp/WhatsappAdmin.jsx` | Módulos nuevos de JCB. |
| `components/cuenta/PreferenciasNotificacion.jsx` | Número, aceptación y columna WhatsApp. |
| `components/panel/IndicadoresFase2.jsx`, `utils/indicadoresFase2.js`, `views/panel/Reportes.jsx`, `views/panel/CentroControl.jsx`, `utils/exportarExcel.js` | Indicadores de la Fase 2 y hoja «Indicadores» del Excel. |
| `services/asistente.js`, `services/whatsapp.js`, `services/cuenta.js`, `hooks/useCuenta.js`, `utils/iconos.js`, `views/registro.js` | Llamadas, íconos y pantallas. |
| `ayuda/contenido/*.js` | Ayuda de Asistente de ayuda, WhatsApp Business, Ayuda y soporte, Mi cuenta, Reportes y Centro de control. |

### App Android
| Archivo | Cambio |
|---|---|
| `lib/pantallas/cuenta/red.dart` | Pestaña «Asistente» en Ayuda y soporte (conversación, temas, valoración y asesor). |
| `lib/pantallas/cuenta/mi_cuenta.dart` | Número de WhatsApp, aceptación y columna WhatsApp. |
| `lib/datos/cuenta.dart`, `lib/estado/cuenta.dart` | Datos y llamadas de WhatsApp y del asistente. |
| `test/app_test.dart`, `test/api_simulada.dart` | 2 pruebas nuevas; las de Ayuda y notificaciones se ajustaron a la pestaña y la columna nuevas. |

### Base de datos
4 tablas, 3 columnas, 14 respuestas, 7 plantillas, 2 módulos y 6 permisos. Están en:
- `docs/DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql`, sección 25;
- `docs/ACTUALIZACION_BD_WORKBENCH.sql`, cambio 017.

## 3. Capturas (`docs/capturas/f2-6`)
| Captura | Qué muestra |
|---|---|
| `01-asistente.jpg` y `02-asistente-derivado.jpg` | El asistente responde «cancelar mi pedido»; ante una pregunta sin respuesta abre el ticket TK-0004. |
| `03-whatsapp-en-mi-cuenta.jpg` | Número aceptado y columna WhatsApp en las notificaciones. |
| `04-whatsapp-plantillas.jpg` y `05-whatsapp-historial.jpg` | Modo prueba, plantillas por evento y el historial con un aviso y un mensaje de prueba simulados. |
| `06-asistente-base.jpg` y `07-asistente-consultas.jpg` | Base de conocimiento con «Probar el asistente» y las consultas de las empresas. |
| `08-reportes.jpg` y `09-centro-de-control.jpg` | Indicadores de la Fase 2. |
| `app-01-asistente.jpg` y `app-02-whatsapp-notificaciones.jpg` | Lo mismo en la app Android. |

## 4. Pruebas
- **Backend:** `php artisan test`, 135 de 135, con 6 pruebas nuevas en `AtencionTest`:
  - asistente por tipo de usuario;
  - derivación a ticket;
  - edición y prueba de la base;
  - WhatsApp solo con aceptación y evento elegido;
  - plantillas, prueba y modo Meta con la API simulada;
  - indicadores.
- **App:** `flutter analyze` sin observaciones y `flutter test` 71 de 71.
- **Web:** `npm run build` correcto. `npm run lint` sin advertencias nuevas.
- **Script de Workbench:** se corrió dos veces sobre una base vacía. Dio 86 tablas, 35 migraciones, 54 módulos, 158 permisos (64 con «Aprobar»), 14 respuestas y 7 plantillas, y el mismo esquema que dejan las migraciones (solo cambia el orden de tres índices, como antes).

## 5. Correcciones tras probar en un celular (13/12/2026)
Se probó la app en un Android 16 real contra la base local, como comprador y como fabricante. Errores encontrados y corregidos:

- **E37, asistente:** no reconocía verbos conjugados. «¿Cómo cancelo mi pedido?» respondía el tema de seguimiento. Ahora compara raíces (D-23). Además, «¿cómo pago mi plan?» empataba con el anticipo: el tema del plan suma la palabra «pago» (migración `2026_12_23_100000_ajuste_asistente_e37`, SQL cambio 018). Corrige también la web.
- **E38, formularios de pago:** un error seguía visible después de corregir el dato («Ya usaste este cupón» con el campo vacío; «Ya tienes PB-0001…» tras cambiar la fecha). Ahora se borra al editar ese dato.
- **E39, campos:** los errores y ayudas largos se cortaban («…por ejem…» en el número de WhatsApp). Ahora bajan hasta 3 líneas, en toda la app.
- **E40, Hablar con un asesor:** la etiqueta «Algo más que debamos sab…» se cortaba. Ahora dice «Más detalles (opcional)» y la frase completa queda como texto guía.
- **E41, confirmaciones:** «Cancelar» junto a «Cancelar solicitud» confundía. Cuando la acción es cancelar, el otro botón dice «Volver» (app y web).
- **E42, títulos:** «Mi cuenta y seg…» se cortaba junto a los iconos. Un título largo ahora se achica un poco.
- **E43, interruptores:** uno apagado pero disponible parecía deshabilitado. Ahora tiene borde y botón gris firme; el deshabilitado sigue tenue.

Pruebas: `AtencionTest` con 3 casos nuevos (verbos conjugados y empates), prueba de la app con el error del cupón que se borra, `flutter analyze` sin observaciones, `flutter test` 71 de 71, `npm run build` correcto y backend 135 de 135. El script de Workbench, corrido dos veces sobre una base vacía, da lo mismo: 36 migraciones y el resto de los conteos sin cambio.

## 6. Pendiente para usarlo de verdad
- **WhatsApp:** hacen falta la cuenta de Meta Business verificada, el número exclusivo y las plantillas aprobadas por Meta (una por evento, con dos parámetros: nombre y aviso). Luego, en el servidor: `WHATSAPP_MODO=meta`, `WHATSAPP_TOKEN` y `WHATSAPP_NUMERO_ID`. Meta cobra por conversación.
- **Base del asistente:** conviene que JCB la revise y la amplíe con lo que vaya apareciendo en «Consultas».
