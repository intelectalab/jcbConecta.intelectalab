# Análisis · App de JCB CONECTA en Google Play y App Store (Flutter)

Fecha: 10/12/2026. Estado: **aprobado (versión 2, Flutter, 10/12/2026)**. P-75 a P-77 se aprobaron con la propuesta recomendada; P-78 queda a cargo del cliente. APP-1 a APP-4 construidas el 10/12/2026, APP-5 a APP-7 el 11/12/2026 (`docs/cambios/CAMBIOS_APP_1.md` a `CAMBIOS_APP_7.md`); sigue APP-8. APP-7 espera el proyecto de Firebase de JCB para enviar avisos reales.

## Historial de este análisis

| Fecha | Cambio |
|---|---|
| 10/12/2026 | Versión 1: empaquetar la aplicación web con Capacitor. Aprobada con P-63 a P-74. APP-1 llegó a funcionar en el emulador de Android (ingreso del comprador, pestañas, exportar y PDF). |
| 10/12/2026 | Versión 2: **el cliente decide hacer la app en Flutter.** El trabajo de Capacitor se guardó en git (`stash` «APP-1 Capacitor (reemplazado por Flutter el 10/12/2026)») y la web volvió a su estado publicado. Las respuestas a P-63 a P-74 siguen valiendo; las que cambian con Flutter se indican en la sección 6. |

## 1. Qué se pide

Publicar JCB CONECTA como aplicación nativa en Google Play (Android) y App Store (iPhone), hecha en **Flutter**.

El prototipo móvil (`PROTOTIPO/movil.html`) es la referencia de navegación: comprador y fabricante, con pestañas inferiores Inicio, Catálogo (comprador) o Productos (fabricante), Pedidos, Chat y Cuenta.

## 2. Propuesta técnica

Una app nueva en Flutter (Dart), en la carpeta `jcb-conecta-app` del repositorio, que usa **la misma API de Laravel** que la web. El backend no se duplica: las reglas de negocio, permisos, niveles, estados y cálculos siguen en un solo lugar. La app solo muestra datos y envía acciones.

| Tema | Elección | Motivo |
|---|---|---|
| Flutter | 3.41 (instalado en este equipo), Material 3 con la paleta JCB (azul noche #1b2430 y dorado #b88f51) | Aspecto nativo en Android e iPhone con un solo código. |
| Estado | Riverpod | Equivale a los hooks de la web: las pantallas piden datos a proveedores, nunca llaman a la API directo (misma regla que E35). |
| Navegación | go_router | Rutas con nombre, pestañas inferiores con su propio historial y botón «atrás» de Android correcto. |
| API | dio con el token de sesión en cada pedido; errores 401, 403, 422 y 429 con los mensajes en español que ya devuelve el backend | Mismo contrato que la web. |
| Sesión | Token en almacenamiento seguro del teléfono (Keystore / Keychain), con «Mantener sesión» y cierre por inactividad | Más seguro que el almacenamiento de un navegador. |
| Archivos | Elegir fotos, videos y documentos de la galería o la cámara; ver y compartir PDF y Excel con el menú del teléfono | Lo que la web hace con el navegador. |
| Gráficos | fl_chart | Indicadores de Inicio y estado de cuenta. |
| Notificaciones | Firebase Cloud Messaging (APP-7) | Avisos aunque la app esté cerrada. |

**CORS no aplica:** las apps nativas no pasan por las reglas de origen del navegador. El backend no necesita cambios para que la app se conecte.

**Cambios en el backend que sí hacen falta** (pequeños, y sirven también a la web):
- registrar el dispositivo para las notificaciones (APP-7);
- eliminar la cuenta (P-67) y la página pública de privacidad (P-68), que exigen las tiendas (APP-6);
- devolver archivos y PDF ya con el tipo y nombre correctos, si alguno no lo hace (se revisa en cada entrega).

### 2.1 Reglas de las pantallas

Las pantallas de la app siguen las mismas reglas que las de la web, adaptadas al celular:
- **Filtros:** búsqueda arriba y filtros en una hoja inferior («Filtrar»), con «Limpiar filtros».
- **Tarjetas que filtran:** los indicadores de cada lista se tocan para filtrar, igual que en la web.
- **Ayuda:** el botón «Ayuda» de cada pantalla abre los mismos textos de autoayuda de la web, con «Escribir a soporte».
- **Mensajes:** los mismos textos de error y confirmación de la web.

### 2.2 Costo de mantener dos aplicaciones

Con Flutter, cada pantalla del comprador o del fabricante existe dos veces: en la web (React) y en la app (Flutter). Cada cambio visible para esas empresas debe hacerse en las dos. Las pantallas internas de JCB solo existen en la web.

Propuesta: cada entrega futura (F2-3 a F2-6) indica qué parte toca a la app. Por ahora la afectan F2-4 («Seguimiento de exportación» del comprador), F2-5 (pago de membresías y cupones) y F2-6 (chatbot y preferencias de WhatsApp).

## 3. Pantallas de la app

Salen del menú real de cada rol (módulos asignados en la base) y del prototipo móvil.

| Grupo | Comprador | Fabricante |
|---|---|---|
| Acceso | Ingresar, verificación en dos pasos (si la activó), recuperar contraseña, crear cuenta (4 pasos con documentos, código de recomendación) | Igual, con los 6 documentos del fabricante y punto de producción |
| Pestañas inferiores | Inicio, Catálogo, Pedidos (mis órdenes), Chat, Cuenta | Inicio, Productos (mis productos), Pedidos (mis órdenes), Chat, Cuenta |
| Comercial | Catálogo con filtros y ficha de producto, Recomendados para mí, Favoritos, Fabricantes verificados, Mis cotizaciones (pedir simple o por tallas y colores, ver respuesta con escalas, contraoferta, aceptar con modalidad, rechazar), Muestras | Mis productos (crear y editar con fotos, video, variantes y especificaciones; pausar, eliminar), Perfil del fabricante, Solicitudes (responder con escalas, contraoferta), Muestras |
| Operación | Mis órdenes con expediente (resumen, producción con evidencias, documentos PDF, pagos, términos), calificar al recibir, Mis anticipos (registrar con voucher), Estado de cuenta, Reclamos y casos | Mis órdenes con expediente y marcar hitos con evidencias, Planificación (entregas y capacidad), Mis pagos y saldos, Reclamos y casos (incluye responder cancelaciones) |
| Red | Mis proveedores (recompra), Recomienda y gana, Mi membresía | Mis clientes, Recomienda y gana, Mi membresía, Mi verificación |
| Cuenta | Mi cuenta y seguridad (perfil, notificaciones, contraseña, dos pasos, sesiones, direcciones de entrega, privacidad, eliminar cuenta), Ayuda y soporte (tickets) | Igual, sin direcciones de entrega |
| Comunes | Campana de notificaciones, búsqueda global, chat protegido con filtro de contactos y apelación | Igual |

Son 17 módulos del comprador y 16 del fabricante, más el acceso y el registro. Si entra un usuario interno de JCB, la app le indica que use la versión web (P-63).

## 4. Entregas propuestas

| Entrega | Contenido |
|---|---|
| **APP-1 Base** | Proyecto Flutter, tema JCB, cliente de la API, sesión segura, ingresar, dos pasos, recuperar contraseña, menú según el rol con las 5 pestañas y «Más», Inicio del comprador y del fabricante con sus indicadores, campana de notificaciones, ayuda por pantalla, aviso para usuarios internos, icono y pantalla de inicio. APK de prueba. |
| **APP-2 Comercial del comprador** | Catálogo, ficha, recomendados, favoritos, fabricantes verificados, cotizaciones completas, muestras, chat. |
| **APP-3 Comercial del fabricante** | Mis productos con fotos y video, perfil, solicitudes y respuestas con escalas, muestras. |
| **APP-4 Operación** | Órdenes y expediente para ambos, hitos con evidencias, anticipos, estado de cuenta, mis pagos y saldos, casos y reclamos, planificación, proveedores y clientes. |
| **APP-5 Cuenta y red** | Mi cuenta y seguridad, membresía, recomienda y gana, verificación, ayuda y tickets, crear cuenta en 4 pasos. |
| **APP-6 Requisitos de tiendas** | Eliminar cuenta (app, web y backend), privacidad pública, borrador de formularios de datos, textos de permisos. |
| **APP-7 Notificaciones** | Registro de dispositivos en el backend y envío en los eventos actuales. |
| **APP-8 iPhone y publicación** | Compilación iOS (Mac o servicio en la nube), fichas, prueba cerrada y envío a revisión. |

Cada entrega lleva documento de cambios con capturas del emulador, notas de versión y pruebas (pruebas de widgets y de los proveedores de datos en Flutter; pruebas del backend cuando cambie).

La app se puede publicar en las tiendas a partir de APP-6. Antes se entrega como APK de prueba para instalar en celulares Android.

## 5. Lo que necesita JCB

Igual que en la versión 1:
- **Google Play Console:** US$ 25 una sola vez; como empresa, número D-U-N-S. Una cuenta personal nueva necesita una prueba cerrada con al menos 12 personas durante 14 días.
- **Apple Developer:** US$ 99 al año; como empresa, número D-U-N-S.
- **Mac con Xcode** o servicio de compilación en la nube, para iPhone.
- **Servidor de producción** estable para la app publicada.
- **Proyecto de Firebase** para las notificaciones.
- **Material de las fichas:** nombre, descripciones, icono, capturas.

## 6. Preguntas

Siguen valiendo las respuestas aprobadas: P-63 (comprador y fabricante; internos a la web), P-64 (identificador `pe.jcbconecta.app`), P-65 (logo JCB sobre azul noche), P-66 (servidor de desarrollo hasta tener producción), P-67 (eliminar cuenta conservando órdenes y pagos), P-68 (privacidad en `/privacidad`), P-69 (notificaciones con los eventos de la campana), P-70 (servicio en la nube si no hay Mac), P-71 (cuentas a nombre de JCB), P-72 (una versión en tiendas por entrega), P-73 (enlaces de correo abren la web), P-74 (solo teléfono).

Nuevas por el cambio a Flutter:

- **P-75 [Bloquea] Diseño.** Propuesta: componentes nativos de Material 3 con la paleta, tipografía y logo de JCB, siguiendo la navegación del prototipo móvil. No se copia pantalla por pantalla el diseño web: en el celular se usan listas y hojas inferiores en lugar de tablas.
- **P-76 Orden de entregas.** Propuesta: el orden de la sección 4. ¿Prefiere JCB priorizar al comprador completo (APP-2, APP-4 del comprador, APP-5) antes que al fabricante?
- **P-77 Cambios futuros.** Propuesta: cada entrega de la web que toque pantallas del comprador o del fabricante incluye su parte en la app (2.2). ¿Se acepta que eso alargue esas entregas?
- **P-78 Licencias de Android.** El SDK de Android de este equipo tiene licencias sin aceptar (`flutter doctor`). Aceptarlas es un paso tuyo: corre `flutter doctor --android-licenses` en una terminal y acepta las que correspondan. Sin eso, algunas compilaciones pueden fallar.

Nuevas para APP-6 (respondidas el 11/12/2026):

- **P-79 Eliminar cuenta.** Si la empresa tiene órdenes en curso, anticipos, pagos o reclamos abiertos, no se elimina y se le dice qué falta cerrar. Si no tiene pendientes, se elimina al momento **con borrado lógico**: el usuario y la empresa quedan dados de baja, se cierran todas sus sesiones y ya no puede ingresar, pero se conserva la información de los trabajos anteriores (órdenes, pagos, expedientes, conversaciones). La política de privacidad debe decir que esa información se conserva.
- **P-80 Política de privacidad.** Se redacta un borrador según la Ley 29733 y lo que la app realmente recoge. Queda marcado como borrador hasta que JCB (o su abogado) lo apruebe.
- **P-81 Enlace web para eliminar.** Página pública `/eliminar-cuenta` que explica los pasos y lleva a ingresar; en Mi cuenta de la web está el mismo botón de eliminar que en la app.

## 7. Lo que no cambia

- Las reglas de negocio, permisos, niveles y estados son los del backend, para la web y la app.
- La web sigue igual para todos los usuarios.
- Pendientes que también afectan a la app: SMTP (los correos de crear y recuperar contraseña todavía no salen), pasarela de pago (P-43) y WhatsApp (P-50).
