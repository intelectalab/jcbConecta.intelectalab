# JCB CONECTA - Notas de versión

## E104 y E105: vacío debajo de la página y otros errores visuales (29/12/2026) - publicado en licoria

Solo cambia la web.

- **E104:** en «Chat, revisión» y «Mi verificación» la página se alargaba y dejaba un gran vacío debajo, con dos barras de desplazamiento. La causa eran textos ocultos para lectores de pantalla que estiraban el documento. Se corrigió en `index.css` para todas las pantallas: lo que se desplaza por dentro ya retiene sus elementos.
- **E105, en el celular:**
  - Chat: al abrir una conversación se ve solo la conversación, con el cuadro para escribir a la vista. Las frases rápidas van en una línea.
  - Orden: los seis pasos se ven completos, en dos filas.
  - Planificación: las fechas del cronograma ya no se enciman.
  - Asistente: el botón «Preguntar» ya no se sale de su caja.
  - Notificaciones: los interruptores ya no se tocan. Membresías: el precio del plan va en una línea.
  - La cabecera ya no repite el título cortado («Mis …»).
- **E105, en todos los tamaños:** el aviso de mensaje retenido lleva su icono al lado; los nombres de empresa y los detalles de las alertas ya no se cortan; los deslizadores usan los colores de la marca; el panel lateral de Privacidad ya no se estira.
- **Pruebas:** 204 vistas de la versión compilada (68 pantallas y 34 detalles, ventanas o pestañas, en ancho de celular y de escritorio) sin página alargada, contenido fuera de su caja ni errores de consola. Tipos, lint y compilación sin errores. También se revisaron las páginas públicas. No se probó en un celular real.

## E103: Configuración y Reportes en el celular (29/12/2026) - publicado en licoria

Solo cambia la web.

- El filtro de grupos de «Configuración» y los gráficos de «Reportes» ya no se salen por la derecha.
- **Pruebas:** 67 pantallas de los tres roles a 360 px sin contenido cortado ni errores de consola. En escritorio, las dos pantallas corregidas se ven igual que antes. No se probó en un celular real.

## Tarjetas grandes con imagen (29/12/2026) - publicado en licoria

Cambian la web y tres consultas de la API. Sin migraciones. La app no cambia.

- **Tarjetas grandes (D-61):** cotizaciones, órdenes, muestras, reclamos, pagos, anticipos, recepción, envíos, trading, almacén, empresas, membresías, publicidad y referidos se ven como «Mis productos» de la demostración: imagen grande con el estado encima, nombre, el dato principal en grande, una frase simple y botones con texto.
- **Evaluación de fabricantes y «Red de fabricantes»** dejan la tabla.
- **Pagos:** una orden pagada muestra lo pagado y una cancelada lo dice. Antes se leía «falta pagarle US$ 0.00» o «ya cobraste todo».
- **Textos más simples** en 17 pantallas y botones que dicen qué hacen: «Preparar envío», «Ver los pasos», «Ver el taller», «Escribirle».
- **API:** envíos y trading incluyen la foto del producto; trading, además, el producto y la cantidad. Solo se agregan campos.

**Pruebas:** 159 de la API aprobadas; tipos, lint y compilación sin errores. 68 pantallas de los tres roles a 1280 y 360 px sobre la versión compilada, sin errores de consola. No se probó en un celular real.

**E103**, que venía de antes, se corrigió después: ver arriba.

## Todo en tarjetas y botón «Diseño» (29/12/2026) - publicado en licoria

Solo cambia la web.

- **Tarjetas para todos (D-60):** cotizaciones, órdenes, productos y las demás listas se ven en tarjetas para JCB, compradores y fabricantes. Antes JCB abría las cotizaciones en tabla y las órdenes se veían en tabla para todos. En órdenes queda además la vista «Por etapa».
- **Siguen en tabla:** el estado de cuenta y el detalle del Kardex, porque llevan un saldo que se acumula fila a fila, y la matriz de permisos.
- **E102:** «Diseño» pasó al menú del administrador, arriba a la derecha. El botón flotante tapaba otros botones en el celular.
- **App 1.0.7:** se compararon 106 consultas de comprador y fabricante entre la API anterior y la publicada: no falta ningún campo ni cambia ningún valor. No se probó en un celular real.

**Pruebas:** 56 vistas de los tres roles a 1280 y 360 px, sin errores de consola ni contenido cortado.

## Interfaz viva (29/12/2026) - publicado en licoria

La plataforma se ve y se usa como la demostración validada por la gerencia (E101). Cambian la API y la web, con la migración `0007_interfaz_viva.sql`. La app no cambia. Detalle: `cambios/CAMBIOS_INTERFAZ_VIVA.md`.

- **Fabricante:** edita precio, tallas y stock en la ficha, ve sus cobros con barras y propone una solución cuando JCB se la pide en un reclamo.
- **Comprador:** ve qué le toca pagar y en qué paso va cada pago, revisa las muestras punto por punto y sigue su pedido con una frase clara.
- **JCB:** revisa cada pago junto a su comprobante y habilita la orden con un botón, recibe la mercadería en tres pasos, ve el mapa del almacén y arma los envíos tocando los pedidos.
- **Chat:** avisa antes de enviar un dato de contacto.
- **Crear cuenta:** dos caminos claros y pasos con su nombre.
- **Pendiente de JCB:** cómo se compensa al comprador por un reclamo y qué medios de pago se aceptan.

**Pruebas:** 159 de la API aprobadas. 48 pantallas de los tres roles revisadas a 1280 y 360 px, sin errores.

## El fabricante se registra sin invitación y app 1.0.7 (28/12/2026) - publicado en licoria

Cambian la API, la web y la app. Sin migraciones.

- **Registro:** el fabricante crea su cuenta directamente, con sus datos, su cuenta bancaria y sus cuatro documentos obligatorios. Queda «En revisión» hasta que JCB lo evalúa y lo aprueba.
- **App:** ahora también se registra el fabricante; antes lo enviaba a la web.
- **Invitación:** JCB puede seguir enviándola, pero ya no es obligatoria.
- **Términos y condiciones:** versión 3; se quitó que los fabricantes ingresan solo por invitación.

**Pruebas:** 149 de la API y 76 de la app aprobadas. En el navegador, con una copia de la base, un fabricante se registró sin invitación con sus cuatro documentos y quedó «En revisión».

## El comprador se registra sin documentos y app 1.0.6 (28/12/2026) - publicado en licoria

Cambian la API, la web y la app, con la migración `0006_registro_comprador_sin_documentos.sql`. Se publicó junto con E84 a E100.

- **Registro:** solo el fabricante adjunta documentos y descarga formatos. El comprador completa sus datos y acepta los términos.
- **Aprobación:** JCB aprueba al comprador con sus datos, en Compradores > «Datos». Los documentos que se adjuntaron antes se conservan ahí.
- **Se retiran** la carta de responsabilidad y las referencias comerciales del comprador, y la opción de JCB de adjuntarle documentos.
- **No cambia:** los documentos de las órdenes (proforma, factura, packing list, acta, guía y constancia), ni los del fabricante.

**Pruebas:** 148 de la API y 76 de la app aprobadas. En el navegador, con una copia de la base, se registró un comprador sin documentos y JCB lo aprobó.


## Correcciones de seguridad E84 a E100 (28/12/2026) - publicado en licoria

Cambian la API, la web y la app. Sin migraciones. La API y la web deben publicarse juntas.

**Órdenes, planes y equipo**
- **E84:** con una cancelación en curso, el fabricante no registra hitos en esa orden. JCB sí puede.
- **E85:** al revisar una cancelación, JCB ve siempre lo ya pagado al taller y cuánto asumiría. El monto del reembolso no cambia.
- **E86:** dar un plan sin cobro exige nivel «Aprobar» en Membresías, un motivo y una fecha de vencimiento (12 meses como máximo). El plan inicial no vence.
- **E89:** solo un Administrador agrega personas al equipo, cambia su rol o cambia los permisos.
- **E94:** restaurar de la Papelera exige «Editar» en el módulo de origen.
- **E97:** cada pantalla cambia solo sus parámetros. Con acceso solo a Compradores no se abren documentos de fabricantes, ni al revés.

**Cuentas y sesiones**
- **E91:** el cierre por inactividad cierra también la sesión en el servidor, en la web y en la app.
- **E92:** el enlace de contraseña, la carta del registro y las recomendaciones no revelan si un correo o una empresa ya existen. JCB ve el motivo en el aviso. El formulario de registro todavía dice si un correo ya tiene cuenta: sin correo saliente no hay otra forma de avisar.
- **E93:** cambiar la cuenta bancaria y activar los dos pasos piden la contraseña. Tras 5 fallos hay que esperar 15 minutos. La empresa recibe un correo cuando cambia su cuenta bancaria.

**Datos y topes**
- **E90:** el color y la talla pasan el filtro de contacto. La otra parte ve un nombre neutro en los archivos.
- **E95:** el monto mínimo es US$ 0.01.
- **E96:** el precio sugerido para la contraoferta se ve solo mientras se negocia.
- **E98:** un RIF con o sin guiones es el mismo. Cada comprador puede tener hasta 20 pagos por verificar.
- **E99:** 60 evidencias por orden, 10 casos en curso por orden y parte, 40 archivos por caso, 30 mensajes de chat por minuto y 40 documentos por hora. Los formatos públicos se arman una sola vez.

**App y servidor**
- **E88:** la app se firma con una llave propia, fuera del repositorio. Quien tenga la 1.0.5 o una anterior deberá desinstalarla una vez.
- **E100:** la web envía una política de contenido (CSP), la bitácora muestra el correo de cada persona y la app copia la clave de los dos pasos como dato privado. En el servidor se aplicaron el registro de nginx sin claves y un usuario de PostgreSQL sin superusuario (`infra/usuario-postgres.sh`).

**App 1.0.6:** reemplaza a la 1.0.5, que se desinstala antes. La 1.0.5 no envía la contraseña al cambiar la cuenta bancaria ni al activar los dos pasos; mostrará un mensaje de error hasta instalar la versión siguiente.

**Sin corregir:** E81, E87 y el RUC y la ciudad de E96 esperan una respuesta de JCB.

**Pruebas:** 148 de la API (16 nuevas) y 76 de la app aprobadas. La API pasó también sus pruebas con el usuario sin superusuario. Se recorrieron en el navegador los cambios de plan, cuenta bancaria, dos pasos, cancelación y cierre por inactividad, y la foto, el video y el Excel, sin bloqueos de la política de contenido. La app firmada compila; se probó en el emulador, no en un teléfono.

## Correcciones de seguridad E79, E80, E82 y E83 (28/12/2026) - publicado en licoria

Solo cambia la API. Sin migraciones ni cambios para las pantallas.

- **E79, formularios:** los textos de un formulario con archivos tienen un tope de 1 MB en total. Si se pasa, la API responde 413 y descarta el resto sin guardarlo en memoria.
- **E80, videos:** la medición de la duración tiene un tope de lecturas y de niveles para todo el archivo. Los videos normales se miden igual.
- **E82, ingreso:** el límite de intentos cuenta por la cuenta, sin importar tildes ni mayúsculas en el correo.
- **E83, listas:** los topes de elementos valen también cuando la lista llega como objeto. Las preferencias de avisos tienen ahora un tope.
- **Pruebas:** 132 de la API aprobadas, cuatro nuevas. E79 y E80 se comprobaron además en un contenedor con la misma memoria que el servidor.

## Alertas por páginas y app 1.0.5 (27/12/2026) - publicado en licoria

- **Centro de control:** las alertas llegan de a ocho, con búsqueda y filtros en el servidor (D-51). Era la única lista grande que seguía completa. Sin `?pagina` la API responde como antes.
- **App 1.0.5:** «Mi verificación» y «Crear cuenta» muestran qué debe tener cada documento (D-30). En «Mi verificación» también se descarga el formato. Es el único cambio frente a la 1.0.4.
- **Comprobado en el navegador:** los nueve enlaces de Reportes y los documentos en Compradores (ver, verificar y su guía), que faltaban revisar. Sin errores.
- **Documentos al día:** el manual de uso cubre la Fase 2 completa, el diseño y las vistas simple y avanzada. La guía de instalación y la documentación técnica se rehicieron para Node, Next.js y PostgreSQL; la instalación, el primer administrador y la restauración se probaron en contenedores vacíos.
- **Pruebas:** 128 de la API y 75 de la app aprobadas. La app no se probó en un celular real.

## Diseño para todos y configuración simple o avanzada (26/12/2026)

- **Botón «Diseño» solo para administradores.** Ya no aparece en la página de ingreso ni a los demás roles. La API también rechaza a quien no es administrador.
- **Los cambios son generales.** El administrador ve una vista previa y, al pulsar «Publicar para todos», el diseño queda guardado en la base. Lo ven todos, también antes de ingresar. Quien ya tenía la web abierta lo recibe al volver a la pestaña o en cinco minutos como máximo. «Descartar» deja todo como estaba y «Volver al diseño JCB» recupera el original.
- **Dos vistas, «Simple» y «Avanzada»**, en el panel de diseño, Configuración, Sistema de recomendaciones y la configuración de Referidos. Cada pantalla recuerda la última elegida.
  - Diseño: la simple tiene logo y combinaciones; la avanzada agrega cada color, menú, botones, fondo, esquinas y tamaño de letra.
  - Configuración: la simple tiene los parámetros de uso frecuente y los feriados; la avanzada, todos, con los valores que admiten y quién los cambió por última vez, más impuestos, inspección, tramos y límites de video.
  - Recomendaciones: la simple ofrece cinco repartos listos; la avanzada, cada peso.
  - Referidos: la simple tiene los puntos; la avanzada agrega vencimiento y premios.
- Con cualquier color elegido, los textos se ajustan para que se puedan leer.
- La app Android, los correos y los PDF conservan el diseño de JCB.
- **Base:** `0005_diseno_general.sql` crea la tabla `diseno` y la columna `configuracion.basico`. La API la aplica al arrancar.
- Las pruebas de diseño que cada persona tenía guardadas en su navegador se descartan.

## Listas de JCB por páginas (26/12/2026) - corrección E78

- **E78:** Cotizaciones, Órdenes, Planificación, Recepción, Almacén, Embalaje y envío, ADVANCE CONTROL, Pagos, Trading y Catálogo cargan una página a la vez. Con 3,000 órdenes y 6,000 cotizaciones, Cotizaciones baja de 3,556 a 20 KB y Almacén de 3,146 a 21 KB.
- La búsqueda, los filtros, las tarjetas y el orden se aplican en el servidor sobre todos los registros, no solo sobre la página visible. «Exportar» sigue descargando todo lo filtrado.
- El tablero de Órdenes muestra hasta 20 por etapa e indica el total de cada una.
- Reportes pide el detalle solo al exportar.
- La app 1.0.4 y las pantallas de compradores y fabricantes no cambian: sin pedir página, la API responde lo mismo que antes.
- **Pruebas:** 125 pruebas de la API aprobadas, 18 nuevas. Se recorrieron las diez listas y Reportes en el navegador con el volumen grande.
- El Centro de control sigue enviando todas sus alertas (265 KB con ese volumen). Cambian la API y la web; no hay migraciones.

## Ingresos simultáneos, contraseñas e índices (26/12/2026) - correcciones E75, E76 y E77

- **E75:** la plataforma ya no se congela cuando muchas personas ingresan a la vez. Cada acción usa una sola conexión a la base. Se corrigió en el ingreso y también en cobros de membresías, publicidad, contraofertas, carrito, muestras, casos, calificaciones y referidos. Quien no consigue conexión en 15 segundos recibe un error, en lugar de esperar para siempre.
- **E76:** las contraseñas se comprueban en hilos aparte, de a dos. Quien navega ya no espera a quien ingresa. Las contraseñas guardadas siguen sirviendo.
- **E77:** `0004_indices_de_relaciones.sql` crea los 133 índices que se perdieron al pasar de MySQL a PostgreSQL. La API la aplica al arrancar.
- **Pruebas:** 107 pruebas de la API aprobadas. Las nuevas fallan si una acción pide otra conexión dentro de su transacción, o si una relación nueva no trae su índice.
- Solo cambia la API. La web y la app no cambian.

## Prueba de carga (26/12/2026) - sin cambios de código

- Con los datos de hoy, 280 personas navegan a la vez sin problemas. Los registros simultáneos no se duplican.
- Se encontraron E75 (la plataforma se congela si unas 10 o más personas ingresan a la vez), E76, E77 y E78. Las tres primeras se corrigieron el mismo día (sección anterior). Detalle en `docs/analisis/PRUEBA_DE_CARGA.md`.

## App Android 1.0.4 (26/12/2026) - publicada en el enlace de descarga

- **E74 en la app:** en «Seguimiento de exportación», una orden ya recibida dice «JCB está preparando su envío», igual que en la web.
- Es el único cambio frente a la 1.0.3, que sigue funcionando. 75 pruebas aprobadas.

## Etiquetas de los desplegables y texto del seguimiento (26/12/2026) - correcciones E73 y E74

- **E73:** los desplegables quedan enlazados con su etiqueta. Un lector de pantalla dice qué son, y al pulsar la etiqueta se llega al control. Se corrigió en el componente `Campo`, que usan todas las pantallas.
- **E74:** en «Seguimiento de exportación», una orden ya recibida dice «JCB está preparando su envío». Antes decía que se consolidaría cuando llegara a JCB. En la app Android se corrigió en la 1.0.4.
- Solo cambia la web (`jcb-conecta-web`). Sin cambios en la API ni en la base.

## Formularios de trading, publicidad y exportación probados en la web nueva (26/12/2026) - sin cambios de código

- **Probados en el navegador, con una copia local de la base:** los cinco pasos de Compras y trading con sus facturas; contratar, cancelar, aprobar, rechazar y ordenar publicidad, y editar sus espacios; crear, editar y eliminar consolidados, sus documentos, el packing list, el tracking hasta la entrega y los tramos por vía. También los rechazos: archivos falsos, pasos fuera de orden, fechas ocupadas, operación repetida y salida con saldo pendiente o por confirmar. Sin errores de página.
- Se encontraron E73 y E74, menores y heredados de la web anterior, corregidos el mismo día (sección anterior).

## Salida con saldo pendiente y operaciones repetidas (26/12/2026) - correcciones E70, E71 y E72

- **E70:** la mercadería ya no sale del almacén de JCB si el comprador debe el saldo o si su pago está por confirmar. Vale para «Registrar salida» en Almacén y para la fecha de salida en Embalaje y envío. Antes solo se bloqueaban la entrega y los consolidados. Una ficha que ya tenía fecha de salida se puede seguir corrigiendo.
- **E71:** un número de operación sirve para un solo pago a JCB, sea anticipo, saldo, membresía o publicidad, sin importar mayúsculas, espacios ni signos. Si el cobro se rechaza o se anula, el número queda libre.
- **E72:** un número de operación sirve para un solo pago a fabricantes. Una transferencia que cubre varias órdenes no puede registrarse con el mismo número en cada una.
- **Base de datos:** `0003_operaciones_unicas.sql` agrega el número normalizado a los cobros y a los pagos al fabricante, y completa los existentes. La API la aplica al arrancar.
- **Pruebas:** 102 pruebas de la API aprobadas. La versión anterior en Laravel, detenida, no lleva estos cambios.

## Formularios de pagos, almacén y membresías probados en la web nueva (26/12/2026) - sin cambios de código

- **Probados en el navegador, con una copia local de la base:** anticipos, saldo, pagos y ajustes al fabricante, recepción, almacén, embalaje y envío, membresías, cupones, tipo de cambio y enlace de pago. Se probaron también los rechazos: archivos falsos, datos repetidos o incompletos y permisos. Sin errores de página.
- Se encontraron E70, E71 y E72, heredados de Laravel y corregidos el mismo día (sección anterior).

## El servidor de desarrollo pasa a Node (26/12/2026) - publicado

- **Publicado en https://conecta-peru.intelectalab.com:** web en Next.js, API en Node, PostgreSQL y Redis. Reemplaza a Laravel, MySQL y la web anterior.
- **Datos:** se copiaron todos y se compararon fila por fila. Las sesiones, los enlaces y las fotos siguen sirviendo.
- **App Android 1.0.3:** funciona sin actualizarla.
- **Nuevo:** respaldo diario de PostgreSQL y contenedores con límite de memoria.
- **Para volver atrás:** Laravel y MySQL siguen instalados, detenidos. Pasos en `docs/DESPLIEGUE.md`.

## Cambio de tecnología, octava parte: el sistema nuevo ya no depende de Laravel (26/12/2026) - publicado el 26/12/2026

- **Las 263 rutas están en Node**, con los documentos en PDF incluidos.
- **Tareas programadas en Node:** vencer cotizaciones, premios, membresías y publicidad. Si el servidor estuvo apagado, corren al encenderse.
- **Instalación nueva sin Laravel:** la API crea la base y el primer administrador.
- **Corrige E64, E65, E66 y E67** en Laravel y en Node: textos en campos de número, invitación sin rubro, dirección principal que se perdía y feriado que no se podía volver a agregar.
- **Corrige E68:** la factura comercial muestra el RIF del comprador.
- **E69:** la guía de remisión de Laravel siempre decía «Gamarra, Lima» como punto de partida. La API en Node ya muestra la dirección registrada a JCB y al fabricante; el comprador sigue viendo «Gamarra, Lima».
- **Publicado en el servidor de desarrollo el 26/12/2026:** solo las correcciones E62, E63 y E65 a E68.

Detalle: `docs/cambios/CAMBIO_DE_TECNOLOGIA.md`.

## Cambio de tecnología, tercera a séptima parte (26/12/2026) - publicado el 26/12/2026

- **API en Node:** cotizaciones, órdenes, casos, carrito, anticipos, pagos, membresías, trading, almacén, envíos, exportación, chat, WhatsApp, asistente, paneles, reportes, equipo, configuración, referidos y papelera. **Van 256 de 263 rutas.**
- **Sin cambios a la vista:** mismas pantallas, reglas y mensajes que con Laravel.
- **Sigue en Laravel:** siete rutas de PDF y las tareas programadas.
- Se encontró E67: no se puede volver a agregar un feriado en la fecha de uno quitado; hay que restaurarlo desde la Papelera.

Detalle: `docs/cambios/CAMBIO_DE_TECNOLOGIA.md`.

## Cambio de tecnología, segunda parte: empresas y catálogo (25/12/2026) - publicado el 26/12/2026

- **API en Node:** registro, fabricantes, evaluación, compradores, Mi empresa, Mis productos, moderación, catálogo, favoritos, recomendados y entrega de documentos, fotos y videos (75 de 263 rutas).
- **Sin cambios a la vista:** mismas pantallas, reglas y mensajes que con Laravel.
- El registro de una empresa se guarda completo o no se guarda.
- Se encontraron E64, E65 y E66 en Laravel. En Node no ocurren.

Detalle: `docs/cambios/CAMBIO_DE_TECNOLOGIA.md`.

## Cambio de tecnología, primera parte (25/12/2026) - publicado el 26/12/2026

- **Base de datos:** funciona en PostgreSQL. Los datos se copian desde MySQL y se comparan fila por fila.
- **API en Node con TypeScript:** ya atiende el acceso, la sesión, el menú, los avisos y Mi cuenta (28 de 263 rutas). Lo demás lo sigue respondiendo Laravel a través de ella.
- **Web en Next.js:** los 55 módulos y las páginas públicas, con el mismo aspecto. Se puede instalar desde el navegador.
- **Corrige E62:** en la web publicada el 25/12 no abrían Fabricantes, Evaluación de fabricantes ni Compradores. Publicado el 26/12/2026.
- Corrige E63: un enlace de pago incompleto mostraba un mensaje en inglés.

Detalle: `docs/cambios/CAMBIO_DE_TECNOLOGIA.md`.

## Pendientes de la reunión del 22/12: V7, V9 y V10 (25/12/2026) - publicado en el servidor de desarrollo

- **Mi carrito (V7):** el comprador reúne productos y pide todas las cotizaciones de una vez, una por producto.
- **Impuestos de Perú y Venezuela (V9):** estimado al aceptar una cotización y en la orden. **JCB debe definir las tasas:** no aparece nada hasta activarlas en Configuración.
- **Enlace de pago (V10):** otra persona paga la membresía sin ingresar a la plataforma. Se copia y se envía a mano.
- **Saldo de la orden:** lo registra una persona y lo confirma otra.
- **Nombres que abren su detalle** y aviso de a quién le toca el siguiente paso.
- Base de datos: SQL cambio 023. **App 1.0.3:** carrito, impuestos y saldo por confirmar.

Detalle: `docs/cambios/CAMBIOS_PENDIENTES_REUNION.md`.

## Registro de empresas y pagos seguros (25/12/2026) - publicado en el servidor de desarrollo

- **Registro:** los datos y documentos que pidió JCB, carta con los datos ya escritos, términos en PDF y tres aceptaciones. Los fabricantes ingresan solo con invitación.
- **Pagos:** Finanzas verifica y otra persona confirma; número de operación único; no se paga al fabricante más de lo cobrado; la mercadería no sale con saldo pendiente.
- **Empresas:** no se aprueban sin verificar sus documentos obligatorios.
- **Chat:** el filtro detecta teléfonos y correos disfrazados.
- **Avisos:** las solicitudes de cotización y las muestras también envían correo. El primer acceso vale 72 horas.
- Corrige E52 a E61. Base de datos: SQL cambio 022. **App 1.0.2 para descargar:** la 1.0.1 ya no puede crear cuentas; hay que actualizarla.

Detalle: `docs/cambios/CAMBIOS_REGISTRO_Y_PAGOS.md`.

## Plantillas para los documentos de las empresas (23/12/2026) - publicado en el servidor de desarrollo

- Los 14 documentos de verificación dicen «Qué debe tener».
- Formatos en PDF para llenar y firmar: carta de responsabilidad, autorización de uso de marca, ficha de muestras, referencias comerciales y declaración de cumplimiento.
- Se ven al crear la cuenta, en Mi verificación, en Evaluación de fabricantes y en Compradores. Sin cambios en la base de datos.

Detalle: `docs/cambios/CAMBIOS_PLANTILLAS_DOCUMENTOS.md`.

## Pedidos de la reunión del 22/12: V5, V6 y V8 (23/12/2026) - publicado en el servidor de desarrollo

### Qué incluye
- **Ver como otro usuario (V5):** el administrador ve la plataforma como un comprador, un fabricante o alguien del equipo. Solo de consulta, 60 minutos como máximo y registrado en la bitácora (D-29).
- **Menú del usuario (V6):** al pulsar el nombre, arriba a la derecha: cuenta, ver como otro usuario, soporte y cerrar sesión.
- **Tarjetas con enlaces (V8):** los indicadores, el embudo y la red de fabricantes abren su detalle. Íconos con color y el ícono de cada módulo junto al título.
- Base de datos: una columna nueva (SQL cambio 021).

Detalle: `docs/cambios/CAMBIOS_REUNION_22_12_V5_V8.md`.

## Pedidos de la reunión del 22/12: V1 a V4 (23/12/2026) - publicado en el servidor de desarrollo

### Qué incluye
- **Registro (V1):** teléfono obligatorio, RUC validado, cargo del contacto y, para el fabricante, foto del local, carta de responsabilidad con modelo descargable y cuenta bancaria. JCB ve el contacto y la cuenta en Evaluación y en Pagos.
- **Ficha del producto (V2):** secciones con título, stock por color y talla con colores, precios por volumen que se resaltan según la cantidad y total estimado.
- **Reclamos y tickets (V3):** sobre qué es, prioridad, unidades afectadas, área y orden relacionada. JCB abre reclamos desde su pantalla.
- **Historial de la orden (V4):** pestaña nueva para las tres partes; JCB ve además la bitácora con cada usuario.
- **App Android:** los mismos datos en registro, casos, tickets y cuenta, y la pestaña Historial.
- Base de datos: columnas nuevas y 5 tipos de documento (SQL cambio 020).
- **App 1.0.1 para descargar:** la 1.0.0 no pide el teléfono y ya no puede crear cuentas: hay que actualizarla.

Detalle: `docs/cambios/CAMBIOS_REUNION_22_12.md`.

## Corrección E51 (22/12/2026)

- La web ya no muestra una versión anterior guardada en el navegador después de publicar. Es un ajuste de nginx en el servidor; detalle en `docs/DESPLIEGUE.md`.

## App Android para descargar (22/12/2026)

- La app 1.0.0 se descarga desde https://conecta-peru.intelectalab.com/descargas/jcb-conecta.apk, conectada al servidor. Incluye las correcciones E37 a E43 y el estado «Anulada». Detalle en `docs/DESPLIEGUE.md`.

## Actualización web E44 a E50 (17/12/2026) - sin publicar

### Qué incluye
- **Cotizaciones:** columna «Acciones» con Ver, Descargar PDF y Anular (JCB con nivel «Aprobar»); la fila entera abre el detalle. El detalle tiene formato de cotización y se descarga en PDF (JCB, comprador y fabricante). En lugar de editar o eliminar, JCB anula con motivo (D-25).
- **En toda la web:** cursor de mano sobre lo que se puede pulsar; botones secundarios con color; ventanas con cabecera azul noche.
- **Catálogo:** la ficha del producto ordenada (galería e información lado a lado, video debajo).
- **Documentos:** el visor muestra el nombre del archivo. Los PDF de prueba que no eran PDF válidos se reemplazan por uno legible.
- **App Android:** reconoce el estado «Anulada» y muestra el motivo.
- Base de datos: estado «Anulada» y dos columnas en cotizaciones (SQL cambio 019).

Detalle: `docs/cambios/CAMBIOS_ACTUALIZACION_WEB.md`.

## Correcciones E37 a E43 (13/12/2026) - sin publicar

### Qué incluye
- **Asistente:** entiende verbos conjugados («cancelo», «pagué») y ya no confunde el pago del plan con el anticipo (web y app).
- **App:** los errores se borran al corregir el dato; los mensajes largos ya no se cortan; títulos largos visibles completos; «Volver» en lugar de «Cancelar» cuando la acción es cancelar (también en la web); interruptores apagados más claros.
- Base de datos: una migración de datos, sin cambio de estructura (SQL cambio 018).
- **Cuentas de prueba sin verificación en dos pasos (D-24):** variable `DOS_PASOS_EXCEPTUADOS` con los correos exceptuados; vacía en producción.

Detalle: `docs/cambios/CAMBIOS_F2_6.md`, sección 5.

## F2-6 Atención y comunicación (12/12/2026) - sin publicar

### Qué incluye
- **Asistente de ayuda (web y app Android):** dentro de «Ayuda y soporte», responde por palabras clave con la base de JCB, sin servicios externos. Si no sirve, «Hablar con un asesor» abre un ticket con la pregunta.
- **Asistente de ayuda (JCB):** módulo nuevo para editar y probar la base de conocimiento (viene con 14 respuestas) y revisar las consultas sin respuesta, no útiles y derivadas.
- **WhatsApp Business:** el usuario registra su número, acepta y elige qué avisos recibe por WhatsApp (web y app). JCB edita la plantilla de cada evento, envía mensajes de prueba y ve el historial. **Funciona en modo prueba (registra sin enviar) hasta tener la cuenta de Meta.**
- **Indicadores de la Fase 2** en Reportes (también en el Excel) y en el Centro de control: cumplimiento de plazos, reclamos abiertos y vencidos, consolidados en curso, modalidad A y B con valor, cobros aprobados, publicidad activa y consultas al asistente. Alertas nuevas de pagos de membresía y de publicidad por aprobar.
- Base de datos: 4 tablas, 3 columnas, 2 módulos y 6 permisos (SQL sección 25 / cambio 017).
- **Con esta entrega la Fase 2 está construida.**

Detalle: `docs/cambios/CAMBIOS_F2_6.md`.

## F2-5 Membresías y publicidad (11/12/2026) - sin publicar

### Qué incluye
- **Membresía pagada (web y app Android):** la empresa paga o renueva su plan por transferencia con voucher, en dólares o en soles, por 1, 3, 6 o 12 meses, con cupón. JCB lo aprueba y el plan rige hasta una fecha. Se avisa antes del vencimiento y, al vencer, la empresa vuelve al plan gratis sin perder datos.
- **Membresías (JCB):** pestañas Cobros (aprobar con nivel «Aprobar»), Planes, Cupones y Tipo de cambio. Finanzas pasa a «Aprobar» en Membresías.
- **Publicidad:** banner del catálogo, destacado por categoría y primeros resultados de búsqueda. El fabricante los contrata por 7, 15 o 30 días en «Mi publicidad» (web y app); JCB aprueba, fija el orden y vencen solos. El comprador los ve con la etiqueta «Publicidad».
- Tarea diaria nueva `membresias:vencer` y variable `PAGO_INSTRUCCIONES` (datos de la cuenta de JCB).
- Base de datos: 5 tablas, 2 columnas, 2 módulos y 5 permisos (SQL sección 24 / cambio 016).
- **Pendiente:** los datos de la cuenta de JCB, los precios reales de los espacios y la pasarela de pago (tarjeta y renovación automática).

Detalle: `docs/cambios/CAMBIOS_F2_5.md`.

## App móvil · APP-9 Aspecto de aplicación nativa (11/12/2026) - sin publicar en tiendas

### Qué incluye
- La app deja de parecer el sitio web adaptado: títulos grandes sin párrafos de explicación (siguen en «Ayuda»), superficies sin bordes y listas en tarjetas.
- Búsqueda en píldora y tarjetas dinámicas como chips deslizables.
- Inicio con saludo, buscador (comprador), accesos rápidos y botón flotante «Subir producto» (fabricante).
- Cuenta con tarjeta de perfil, cuadrícula de accesos con pendientes y lista corta de ajustes.
- Sin cambios en el backend ni en la web.

Detalle: `docs/cambios/CAMBIOS_APP_9.md`.

## F2-4 Exportación (11/12/2026)

### Qué incluye
- **Consolidación y exportación (JCB):** consolidados con órdenes recibidas en JCB del mismo destino y vía, de varios fabricantes y compradores. Packing list consolidado en PDF, documentos de exportación subidos y tracking por tramos que solo avanza. La salida completa las fichas de envío y despacha el almacén; «Entregado al comprador» registra la entrega de cada orden.
- **Seguimiento de exportación (comprador, web y app Android):** cada orden, tramo por tramo, sin ver las órdenes de otros compradores.
- **Tramos por vía** configurables en Configuración (Aérea, Marítima y Terrestre).
- La Papelera recupera compradores y fabricantes que eliminaron su cuenta.
- La app trae la tipografía de la marca dentro: ya no la descarga.
- Base de datos: 5 tablas nuevas, 2 módulos y 5 permisos (SQL sección 23 / cambio 015).

Detalle: `docs/cambios/CAMBIOS_F2_4.md`.

## F2-3 Almacén: inspección, Kardex, ajustes y reversos (11/12/2026) - sin publicar

### Qué incluye
- **Recepción e inspección:** al recibir se registran las unidades por talla y color y el control de calidad por punto. El estado se calcula. Con observaciones se abre un reclamo de JCB y, si faltan unidades, se propone un ajuste al fabricante.
- **Puntos de control** configurables en Configuración (vienen Costuras, Tallas, Etiquetas y Empaque).
- **Almacén e inventario:** Kardex por pedido, talla, color y lote (cada recepción es un lote LT-0001), con saldo acumulado y valor solo para la mercadería de JCB (modalidad B).
- **Ajustes y reversos** con motivo, que aprueba otra persona con nivel «Aprobar» en Almacén. Ningún movimiento se borra.
- Ingresos y salidas por talla y color. El menú pasa a «Recepción e inspección» y «Almacén e inventario».
- Base de datos: 3 tablas nuevas y columnas en `recepciones` y `almacen_movimientos` (SQL sección 22 / cambio 014).

Detalle: `docs/cambios/CAMBIOS_F2_3.md`.

## App móvil · APP-7 Notificaciones push (11/12/2026) - sin publicar en tiendas

### Qué incluye
- Los avisos de la campana llegan al teléfono como notificación, aunque la app esté cerrada. Al tocarla se abre el módulo del aviso; con la app abierta, el aviso aparece en pantalla.
- Respeta la preferencia «En la app» de cada aviso. Al cerrar la sesión, el teléfono deja de recibir avisos.
- Backend: tabla `dispositivos`, ruta `POST /api/notificaciones/dispositivo` y envío con Firebase Cloud Messaging (`FCM_MODO`, `FCM_CREDENCIALES`). Por defecto en modo `log`.
- **Para recibir avisos reales falta el proyecto de Firebase de JCB.** Sin él, la app funciona igual, sin push.

Detalle: `docs/cambios/CAMBIOS_APP_7.md`.

## App móvil · APP-6 Requisitos de tiendas (11/12/2026) - sin publicar en tiendas

### Qué incluye
- **Eliminar mi cuenta** en la app y en la web (Mi cuenta, Seguridad): si hay órdenes en curso, anticipos, pagos por cobrar o reclamos abiertos, dice qué falta cerrar; si no, da de baja la empresa con borrado lógico, cierra todas las sesiones y conserva los trabajos anteriores.
- **Política de privacidad pública** (borrador para revisión de JCB) en la web (`/privacidad`) y en la app, también sin sesión.
- Página pública **`/eliminar-cuenta`** para Google Play.
- Textos de permisos del iPhone revisados (sin micrófono) y borrador de los formularios de datos de las tiendas (`docs/analisis/FORMULARIOS_TIENDAS.md`).
- Backend: tres rutas nuevas y `config/privacidad.php`. Sin cambios en la base de datos. **Falta publicar backend y web en el servidor.**

Detalle: `docs/cambios/CAMBIOS_APP_6.md`.

## App móvil · APP-5 Cuenta y red (11/12/2026) - sin publicar en tiendas

### Qué incluye
- **Crear cuenta** desde la app en 4 pasos, con los documentos del teléfono y el código de recomendación.
- **Mi cuenta y seguridad:** datos de la empresa y del usuario, avisos por app y correo, cambio de contraseña, verificación en dos pasos con la app autenticadora del mismo teléfono, sesiones activas, direcciones de entrega y política de privacidad.
- **Mi membresía**, **Recomienda y gana** (compartir el código, referidos y premios), **Mi verificación** del fabricante y **Ayuda y soporte** (preguntas, primeros pasos y tickets).
- Todos los módulos de compradores y fabricantes ya están en la app.
- Backend: la app aparece como «App JCB CONECTA · Android» en Sesiones activas. Sin cambios en la base de datos ni en la web.

Detalle: `docs/cambios/CAMBIOS_APP_5.md`.

## App móvil · APP-4 Operación (10/12/2026) - sin publicar en tiendas

### Qué incluye
- **Mis órdenes** en la pestaña Pedidos, con el **expediente** de cada orden: resumen, producción por hitos, documentos en PDF, pagos y términos.
- **Comprador:** acepta los términos, registra el anticipo con su comprobante, abre reclamos, devoluciones o cancelaciones y califica al fabricante.
- **Fabricante:** marca los hitos de producción, control de calidad y despacho, y sube fotos, videos o el informe de calidad.
- **Mis anticipos, estado de cuenta y mis proveedores** (con recompra) para el comprador; **mis pagos y saldos, planificación y mis clientes** para el fabricante.
- **Reclamos y devoluciones** con conversación y adjuntos.
- La fecha del pago del anticipo es la de Lima aunque el teléfono esté en otra zona horaria.
- Sin cambios en el backend ni en la web.

Detalle: `docs/cambios/CAMBIOS_APP_4.md`.

## App móvil · APP-3 Parte comercial del fabricante (10/12/2026) - sin publicar en tiendas

### Qué incluye
- **Mis productos** en la pestaña Productos: uso del plan, tarjetas por estado, motivo del rechazo, pausar, reactivar y eliminar.
- **Subir y editar productos** desde el teléfono: hasta 4 fotos de la galería o la cámara, video con el límite del plan, variantes con stock por color y talla, y especificaciones.
- **Solicitudes de cotización:** responder con precios por escala, plazo, validez y condición de pago, y aceptar o rechazar la contraoferta del comprador.
- **Perfil del fabricante** con los datos de la empresa y el uso del plan.
- La ficha del propio producto se ve como la verá el comprador, con «Editar».
- Sin cambios en el backend ni en la web.

Detalle: `docs/cambios/CAMBIOS_APP_3.md`.

## App móvil · APP-2 Parte comercial del comprador (10/12/2026) - sin publicar en tiendas

### Qué incluye
- **Catálogo** en su pestaña, con búsqueda, filtros y tarjetas como en la web; **recomendados**, **favoritos** y **fabricantes verificados** con su perfil público.
- **Ficha del producto** con fotos, video dentro de la app, stock por color y talla, precios por volumen y productos similares.
- **Cotizaciones:** solicitud simple o por tallas y colores, Mis cotizaciones, y aceptar (eligiendo la modalidad), rechazar o enviar contraoferta.
- **Muestras:** el comprador confirma la recepción y aprueba o rechaza; el fabricante marca el envío con la guía.
- **Chat protegido** para comprador y fabricante, con aviso y apelación de los mensajes retenidos.
- **Búsqueda global** desde cualquier pantalla.
- Sin cambios en el backend ni en la web.

Detalle: `docs/cambios/CAMBIOS_APP_2.md`.

## App móvil · APP-1 Base en Flutter (10/12/2026) - sin publicar en tiendas

### Qué incluye
- **App nueva para compradores y fabricantes** (`jcb-conecta-app`, Flutter): ingreso con verificación en dos pasos, sesión segura en el teléfono y cierre por inactividad.
- **Cinco pestañas** como el prototipo móvil: Inicio, Catálogo o Productos, Pedidos, Chat y Cuenta.
- **Inicio** del comprador y del fabricante con los mismos indicadores y listas de la web.
- **Ayuda en cada pantalla** con el mismo contenido de la web, notificaciones y «Escribir a soporte».
- **Personal de JCB:** la app le indica usar la versión web.
- Los demás módulos dicen en qué entrega llegan y se abren en la web mientras tanto.
- Sin cambios en el backend ni en la web. Se instala como APK de prueba; la publicación en tiendas es desde APP-6.

Detalle: `docs/cambios/CAMBIOS_APP_1.md`. Análisis: `docs/analisis/ANALISIS_APP_MOVIL.md`.

## Documentación del proyecto (10/12/2026) - en el repositorio

### Qué incluye
- **Entregables nuevos** en `docs/entregables/`: informe del proyecto de desarrollo de software, documentación técnica, manual de uso, guía de instalación y script repetible de base de datos para Workbench.
- **Carpeta `docs` ordenada:** análisis en `docs/analisis/`, documentos de cambios en `docs/cambios/`, fuentes para regenerar los entregables en `docs/fuentes/`, e índice en `docs/README.md`.

Detalle: `docs/README.md`.

## Menú lateral con grupos plegables (10/12/2026) - publicado en el servidor de desarrollo

### Qué incluye
- **Grupos plegables:** cada grupo del menú (por ejemplo «Operación», «Plataforma» o «Control») se pliega y se despliega pulsando su título.
- **Se recuerda:** los grupos plegados siguen así al volver a entrar desde el mismo navegador.
- **Sin perder la ubicación:** un grupo plegado sigue mostrando la pantalla abierta, y su título muestra cuántos pendientes tiene.
- Sin cambios en la base de datos ni en la API.

Detalle: `docs/cambios/CAMBIOS_MENU.md`.

## Fase 2 · F2-2 Corrección de pagos simultáneos (09/12/2026) - publicado en el servidor de desarrollo

### Qué incluye
- **Pagos al fabricante:** si dos personas actúan a la vez sobre la misma solicitud, la segunda recibe un aviso y no cambia nada. Una solicitud ya no puede pagarse dos veces ni quedar rechazada después de pagada o aprobada después de rechazada.
- Sin cambios en la base de datos ni en las pantallas.

Detalle: `docs/cambios/CAMBIOS_F2_2.md`, sección 8.

## Fase 2 · F2-2 Pagos al fabricante y trading (08/12/2026) - publicado en el servidor de desarrollo

### Qué incluye
- **Pagos con aprobación:** cada pago al fabricante se solicita, lo aprueba otra persona con nivel «Aprobar» y después se registra con su comprobante. Admite adelantos al taller y pagos parciales.
- **Ajustes al saldo:** descuentos o sumas por diferencias, calidad, devoluciones o penalidades, también con aprobación. Saldo = valor ± ajustes − pagos.
- **Compras y trading (modalidad B):** cadena de 5 pasos, desde la orden de compra nacional hasta la factura de exportación (número y PDF), con costo, venta, margen y dueño de la mercadería.
- **Mis pagos y saldos:** el fabricante ve lo cobrado, lo que falta cobrar, los ajustes y los comprobantes.
- **Permisos:** Finanzas recibe «Aprobar» en Pagos. Hay dos módulos nuevos: «Compras y trading» y «Mis pagos y saldos».

Detalle: `docs/cambios/CAMBIOS_F2_2.md`. Base de datos: sección 20 de `docs/DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql`.

## Filtros y tarjetas dinámicas · Etapa 3 (08/12/2026) - publicado en el servidor de desarrollo

### Qué incluye
- **Comprador y fabricante:** catálogo, recomendados, favoritos, fabricantes verificados, mis productos, cotizaciones, solicitudes, anticipos, estado de cuenta, proveedores, clientes, chat, referidos, verificación y tickets de ayuda tienen filtros desplegables, búsqueda y tarjetas que filtran.
- **Inicio:** los indicadores llevan a su pantalla, y algunos la abren ya filtrada (por ejemplo, «Por aceptar»).
- **Sin pestañas:** Mis cotizaciones y Solicitudes cambian sus pestañas por tarjetas.

Detalle: `docs/cambios/CAMBIOS_AUTOAYUDA.md`, etapa 3.

## Filtros y tarjetas dinámicas · Etapa 2 (08/12/2026) - publicado en el servidor de desarrollo

### Qué incluye
- **Pantallas de JCB:** las 23 tienen filtros desplegables, búsqueda y «Limpiar filtros». Las que muestran listas tienen además tarjetas que filtran al pulsarlas y se recalculan con los filtros.
- **Pantallas compartidas:** Órdenes, Reclamos y Muestras también lo traen para compradores y fabricantes.
- **Corrección:** una orden cancelada ya no muestra saldo por pagar al fabricante ni admite pagos.

Detalle: `docs/cambios/CAMBIOS_AUTOAYUDA.md`, etapa 2.

## Autoayuda por pantalla · Etapa 1 (08/12/2026) - publicado en el servidor de desarrollo

### Qué incluye
- **Ayuda en cada pantalla:** botón «Ayuda» en la barra superior. Abre un panel con:
  - para qué sirve la pantalla;
  - los pasos de sus tareas;
  - sus preguntas frecuentes;
  - «Escribir a soporte», que crea un ticket indicando la pantalla.
- **Alcance:** las 46 pantallas, con versión por tipo de usuario donde corresponde.
- **Componentes para filtros desplegables y tarjetas dinámicas:** se aplican en las etapas 2 y 3.
- **Configuración:** la vigencia de invitaciones ahora dice que es la de los fabricantes invitados (SQL sección 19).

Detalle: `docs/cambios/CAMBIOS_AUTOAYUDA.md`.

## Revisión general del diseño (08/12/2026) - publicado en el servidor de desarrollo

### Qué incluye
- **Avance de hitos:** la barra muestra como costura lo que falta y como línea continua lo avanzado.
- **Coherencia:**
  - los títulos del expediente y del caso usan el mismo estilo que el resto;
  - los gráficos de montos van en azul noche;
  - todos los desplegables tienen el mismo foco.
- **ADVANCE CONTROL:** «Cerrar» pasa a botón secundario.
- **Panel temporal de diseño:** ya no tapa «Cerrar sesión».

Detalle: `docs/cambios/CAMBIOS_DISENO.md`.

## Estructura de la aplicación (08/12/2026) - publicado en el servidor de desarrollo

### Qué incluye
- **Tipografía:** Archivo en todas las pantallas, con títulos y cifras en su versión expandida.
- **Colores:** fondos grises fríos en el tono del azul noche; el dorado queda para marcar.
- **Menú lateral:** secciones sin mayúsculas, y la pantalla activa marcada con la puntada dorada del ingreso.
- **Barra superior:** sección y pantalla actual, e iniciales del usuario.
- **Tablas:** encabezados sin mayúsculas.

Detalle: `docs/cambios/CAMBIOS_DISENO.md`.

## Pantallas de acceso: la costura (08/12/2026) - publicado en el servidor de desarrollo

### Qué incluye
- **Ingreso, registro y creación de contraseña:** en computadora, el panel de marca muestra una costura dorada que une las seis etapas de una orden y se anima una vez al cargar. En celular, una franja de marca con el titular.
- **Formulario:** sin tarjeta, con títulos en Archivo expandida.
- **Fuente:** incluida en el proyecto, sin servicios externos.

Detalle: `docs/cambios/CAMBIOS_DISENO.md`.

## Fase 2 · F2-1 Control interno y postventa (08/12/2026) - publicado en el servidor de desarrollo

### Qué incluye
- **Permisos por nivel:** cada rol interno tiene Ver, Editar o Aprobar en cada módulo, y la matriz de Equipo y permisos se edita. Aprobar se exige para aprobar o rechazar cancelaciones y para reembolsar anticipos. Nadie aprueba lo que solicitó.
- **Reclamos, devoluciones y cancelaciones:**
  - Un solo módulo de casos, con área responsable, plazo en días hábiles y conversación con evidencias.
  - Reemplaza a las incidencias, que pasaron a casos de tipo Reclamo.
- **Cancelación de órdenes:**
  - Antes de la producción: con reembolso completo del anticipo.
  - Con la producción iniciada: si el fabricante acepta, descontando lo pagado al taller.
  - La orden cancelada no avanza ni suma en indicadores.
- **Feriados y plazos:** feriados por año en Configuración y plazos de 5, 7 y 3 días hábiles, configurables.

Detalle: `docs/cambios/CAMBIOS_F2_1.md`. SQL: sección 18.

## Diseño con la marca JCB (08/12/2026) - publicado en el servidor de desarrollo

### Qué incluye
- **Paleta de la marca:** el dorado del logo es el acento y el azul noche es la base. El menú lateral queda oscuro, con el logo y el elemento activo marcado en dorado. Los botones principales usan la base.
- **Pantalla de ingreso y registro:** en computadora, panel de marca a la izquierda con el logo; en celular, el logo sobre el formulario.
- **Logo procesado automáticamente:**
  - Se quita el fondo.
  - Se arma una versión para fondo oscuro (blancos del logo) y otra para fondo claro (los blancos pasan al color base).
  - Los colores de marca del logo no cambian.
- **Favicon** con la marca.
- **Panel temporal "Diseño"** (solo en el servidor de desarrollo, `VITE_CONTROLES_DISENO=true`):
  - Subir otro logo (PNG, JPG, WEBP o SVG de hasta 2 MB).
  - La paleta completa se arma sola con los colores del logo, y se puede ajustar el acento y la base a mano.
  - Trae combinaciones listas y un botón para volver al diseño JCB.
  - La prueba se guarda solo en el navegador de quien la hace.

Detalle: `docs/cambios/CAMBIOS_DISENO.md`.

## Revisión general · Correcciones E7 a E35 (07/12/2026) - sin desplegar

### Qué incluye
- **Seguridad**:
  - Límite de ingreso por cuenta desde cualquier IP, con aviso por correo.
  - Límite de códigos en el segundo paso; un código ya usado no se acepta otra vez.
  - Errores siempre en español.
  - Descargas con nombres con tildes.
  - La lectura de conversaciones por JCB queda en la bitácora.
  - Recomendaciones con un mensaje neutro y un límite de uso.
- **Privacidad**:
  - El fabricante no ve el anticipo del comprador.
  - En la modalidad B el comprador ve solo su total (Q4).
- **Reglas de negocio**:
  - Un anticipo debe cubrir la condición de pago para vincularse.
  - Filtro de contacto en productos y muestras.
  - Los ingresos al almacén no superan la orden.
  - Límites para cantidades y montos.
- **Reglas de operación configurables**: 9 umbrales en Configuración (atraso, plazo de incidencias, aprobación de fabricantes, validez, invitaciones, capacidad y contraoferta sugerida).
- **Impuesto en cotizaciones**: el fabricante indica si su precio incluye impuesto; todo se calcula y se muestra sin impuesto.
- **Papelera**: fotos y variantes de productos, y documentos de empresas.
- **Frontend**:
  - Buscador con órdenes y cotizaciones.
  - Errores visibles con "Reintentar".
  - Iconos en lugar de símbolos.
  - Límites de archivo unificados.
  - Toda la lógica de las pantallas pasa por hooks.
- Detalle por código en `docs/cambios/CAMBIOS_REVISION.md`.

### Base de datos
Migración `2026_12_14_100000_ajustes_revision_general`. Documentada en `docs/DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql`, sección 17.

## E6 · Paneles y red (07/12/2026) - sin desplegar

### Qué incluye
- **Corrección E6** (aprobada): la API ya no acepta un anticipo para una orden iniciada, con anticipo o con otro anticipo por verificar.
- **Centro de control** (JCB): valor transado, ingreso JCB, pipeline y alertas abiertas; "Requiere atención" (anticipos, cotizaciones sin responder, órdenes fuera de plan, incidencias, mensajes retenidos y productos por moderar); embudo comercial; valor transado por mes; red de fabricantes (carga / capacidad, horas de respuesta y cumplimiento de hitos, P-21); actividad reciente.
- **Reportes** (JCB): volumen operado, ingreso JCB, conversión cotización a orden, incidencias abiertas, órdenes por mes, fabricantes por plan, modalidad A/B y top de fabricantes por calificación; rango de fechas y exportación a Excel.
- **Inicio** del comprador (cotizaciones del mes / límite, órdenes en curso, por aceptar, anticipos activos, compras por mes, favoritos, recomendados, órdenes y cotizaciones por responder) y del fabricante (solicitudes, órdenes activas, productos / límite, calificación, ventas por mes, productos más vistos con vistas reales, solicitudes por cotizar y uso del plan). Es la primera pantalla de ambos.
- **Recomienda y gana** (empresas): código y enlace propios, compartir por WhatsApp, puntos, nivel, próximo premio, mis referidos, premios con canje y reglas. El registro con `?ref=` deja el referido "Registrado".
- **Programa de referidos** (JCB): indicadores, avance de cada referido (Invitado → Registrado → En evaluación → Calificado o Rechazado), premios canjeados, ranking y configuración (puntos por tipo, vencimiento, puntos de cada premio).
- **Premios**: plan superior por 1, 3 o 12 meses (vuelve al plan base con la tarea diaria `premios:vencer`) o beneficios por días; los puntos vencen según la configuración.
- **Ayuda y soporte**: preguntas frecuentes, primeros pasos (5 por rol) y tickets TK-0001… con conversación; JCB lo ve como **Soporte (tickets)**, responde y cierra.
- **Comunicados** (JCB): a compradores activos, fabricantes aprobados o ambos (P-39); llegan a la campana con el mensaje.
- **Contadores en el menú** (pendientes por módulo) y **pestañas inferiores en celular** para comprador y fabricante (Inicio, Catálogo o Productos, Pedidos, Chat, Cuenta). Indicadores en dos columnas en pantallas chicas.

### Base de datos
Migraciones `2026_12_13_100000` y `2026_12_13_100100`. Documentadas en `docs/DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql`, secciones 15 y 16.

### Requisito para el servidor
La tarea diaria `premios:vencer` corre con el mismo cron de `schedule:run` (ver E3).

## E5 · Logística y finanzas (07/12/2026) - sin desplegar

### Qué incluye
- **Recepción** ahora pide las unidades recibidas y la ubicación, y crea el **ingreso al almacén** en la misma acción (P-18).
- **Almacén** (JCB): indicadores Unidades en almacén, Órdenes con mercadería y Movimientos; saldo por orden (ubicación, ingresado, despachado, saldo); movimientos recientes (MV-0001…); Registrar ingreso (solo órdenes con recepción) y Registrar salida a despacho (exige la ficha de envío y no supera el saldo).
- **Embalaje y envío** (JCB): ficha por orden desde "Control de calidad" con bultos, peso, dimensiones, observaciones y foto, y la ficha de envío (consignatario, destino, ruta, vía, transportista, guía, fecha de salida y fecha de entrega). Estado calculado: Sin datos, Embalada, En tránsito, Entregada.
- **Entrega al comprador por el envío (P-20)**: el hito «Entregado al comprador» ya no se marca con un botón; lo registra la fecha de entrega, que exige la salida y todo el saldo del almacén despachado. Con la entrega, la ficha queda cerrada.
- **Pagos y registro económico** (JCB): indicadores Pagado a fabricantes, Órdenes en trading (B) e intermediación (A); tabla por orden (valor, comisión o margen, pagado, saldo); detalle con documentos exigidos por modalidad, pagos registrados y registro de pago (importe, fecha, comprobante u operación, concepto, archivo opcional). No se paga más que el valor de la mercadería (P-02). El fabricante recibe aviso de cada pago.
- **Estado de cuenta** (comprador): cargos (órdenes, con su etapa, P-16), abonos (anticipos Confirmado, Comprometido o Aplicado y el pago del saldo), saldo por pagar y saldo a favor; Exportar a Excel e Imprimir en PDF.
- **Mis proveedores** (comprador): fabricantes con los que operó, con calificación, órdenes y total; **Recomprar** crea una cotización con la misma cantidad, tallas e Incoterm (queda ligada a la orden de origen); **Escribir** abre el chat.
- **Mis clientes** (fabricante): cliente, ciudad, órdenes, valor de su mercadería y última orden.
- **Documentos PDF**: Packing list (bultos de la ficha de embalaje o estimados con los parámetros de costeo), Factura comercial informativa y Guía de remisión Gamarra, en el expediente de la orden según la parte.

### Base de datos
Migraciones `2026_12_12_100000` y `2026_12_12_100100`. Documentadas en `docs/DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql`, secciones 13 y 14.

## E4 · Operación: órdenes, anticipos y TRADE PROTECT (07/12/2026) - sin desplegar

### Qué incluye
- **Órdenes** (JCB) y **Mis órdenes** (comprador y fabricante): indicadores Valor en curso, Atrasadas, Entregadas y Con incidencia; vista Tabla (búsqueda, vistas Todas / En producción / En tránsito / Entregadas / Con incidencia / Atrasadas, orden por columna, paginación de 8, exportación a Excel) y vista Tablero por etapa. Cada parte ve solo sus órdenes; el fabricante ve el valor de su mercadería y no el total del comprador.
- **Expediente 360°** con pestañas Resumen, Costeo, Producción, Documentos, Pagos, Términos y Auditoría. Costeo y Auditoría solo para JCB; Pagos no se muestra al fabricante; la comisión solo la ve el comprador en modalidad A (P-34).
- **Hitos TRADE PROTECT** con fechas plan y real y desvío: 1 se marca al vincular el anticipo, 2 a 4 los marca el fabricante (o JCB), 5 solo al registrar la recepción (P-18) y 6 lo marca JCB. La producción no se inicia sin los términos aceptados por ambas partes (P-19).
- **Términos** de la orden con aceptación de cada parte (fecha e IP, visible para JCB).
- **Evidencias de producción** (fotos, video o informe PDF) del fabricante, guardadas en el disco privado y servidas con URL firmada.
- **Incidencias**: las reporta el comprador (hasta 72 h después de la entrega) o JCB, el fabricante responde y JCB resuelve (P-29). Se rechazan datos de contacto.
- **ADVANCE CONTROL** (JCB): indicadores Por verificar, Disponibles, Comprometidos y Aplicados; filtro por estado; acciones Verificar pago, Confirmar, Vincular a orden, Reembolsar y Cerrar. "Aplicado" es automático al entregar la orden (P-07). Comprobante protegido por permisos.
- **Mis anticipos** (comprador): registro con monto sugerido según la condición de pago (P-06), referencia, fecha, comprobante opcional (PDF o imagen hasta 5 MB) y orden.
- **Pagos** de la orden: cronograma (anticipo y saldo contra despacho con estados Programado / Por cobrar / Pagado) y registro del pago del saldo (JCB).
- **Recepción y logística** (JCB): órdenes por recibir y estado logístico; el registro (fecha, bultos, peso, estado y observaciones) marca el hito «Recibido en JCB».
- **Planificación** (JCB) y **Planificación y capacidad** (fabricante): cronograma por hitos, capacidad del mes frente al plan (rojo más de 85 %, ámbar más de 60 %) y calendario de entregas.
- **Documentos PDF** (dompdf): Proforma, Orden de compra, Acta de recepción y Constancia de entrega, cada uno solo para la parte que corresponde. Cada descarga queda en la bitácora.
- **Calificación** del fabricante (una por orden entregada): promedio, opiniones y pedidos entregados en Fabricantes (JCB), Fabricantes verificados, perfil público (con opiniones sin la razón social del comprador), ficha de producto y expediente. La calificación entra al puntaje de recomendaciones.
- Botón **Ver orden** en el detalle de la cotización aceptada.
- **Configuración**: grupo "Costeo referencial" (peso por prenda, flete por kg y seguro).

### Base de datos
Migraciones `2026_12_11_100000` y `2026_12_11_100100`. Documentadas en `docs/DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql`, secciones 11 y 12. La primera crea el plan de hitos de las órdenes existentes.

### Requisito para el servidor
Datos de JCB para los PDF en el `.env`: `JCB_RAZON_SOCIAL`, `JCB_RUC`, `JCB_DIRECCION` y `JCB_ALMACEN` (si faltan, los PDF salen sin RUC ni dirección).

## E3 · Motor comercial y chat protegido (07/12/2026) - sin desplegar

### Qué incluye
- **Solicitar cotización** desde la ficha: cantidad (mínimo del producto), indicaciones y muestra; o **por tallas y colores** (matriz, Incoterm, fecha requerida, muestra, especificaciones). Límite mensual del plan (cuenta todas las solicitudes del mes, P-24). Códigos CT-0001 sin huecos.
- **Responder** (fabricante): precios por escala de volumen, plazo, validez de la oferta y condición de pago. El precio aplicado es el de la escala que corresponde a la cantidad.
- **Contraoferta** (una por cotización): mientras está pendiente no se puede aceptar; si el fabricante la acepta, cambia el precio y la escala vigente (P-26).
- **Aceptar** con modalidad A (comisión) o B (margen): queda bloqueada, se crea la **orden OC-AAMM-NNN** con el % congelado y el total que paga el comprador (P-02, P-03). **Rechazar**. **Vencida** automáticamente al pasar la validez (P-27).
- Pantallas **Cotizaciones** (JCB, con exportación a Excel), **Mis cotizaciones** (comprador) y **Solicitudes de cotización** (fabricante), con detalle, escalas, variantes y negociación.
- **Muestras**: Solicitada → Enviada (con courier y guía) → Recibida → Aprobada o Rechazada, con indicadores por estado.
- **Chat protegido**: conversación general con un fabricante o ligada a una cotización; retiene teléfonos, correos, canales externos y enlaces (sin confundir fechas ni cantidades, P-36); el autor ve el aviso y puede **apelar** (P-37).
- **Chat · revisión** (JCB): aprobar ocultando datos o bloquear, resolver apelaciones y supervisar conversaciones en solo lectura.
- El filtro de contacto también rechaza datos de contacto en indicaciones, especificaciones y comentarios de contraoferta.
- Las **recomendaciones** usan ahora las cotizaciones reales (afinidad y novedad).
- Un producto con cotizaciones en curso u órdenes no se puede eliminar (se puede pausar).
- **Q2**: la duración del video se mide en el servidor (`james-heinrich/getid3`).

### Base de datos
Migraciones `2026_12_10_100000` y `2026_12_10_100100`. Documentadas en `docs/DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql`, secciones 9 y 10.

### Requisito para el servidor
Tareas programadas: agregar al cron `* * * * * cd /ruta/jcb-conecta-backend && php artisan schedule:run >> /dev/null 2>&1` (vence cotizaciones cada hora).

## E2 · Catálogo (07/12/2026) - sin desplegar

### Qué incluye
- **Mis productos** (fabricante): subir, editar, pausar/reactivar y eliminar. Fotos (hasta 4, JPG/PNG/WebP hasta 5 MB), video (MP4/WebM hasta 100 MB, con la duración máxima del plan), variantes color x talla con stock, especificaciones (composición, gramaje, tejido, cuidado, capacidad mensual, días de producción) y precio con indicador de impuesto. Límite de productos del plan.
- **Catálogo y videos** (JCB): pendientes de moderación (Publicar / Rechazar con motivo), todos los productos y ficha completa.
- **Catálogo** (comprador): búsqueda por producto o fabricante, orden (más recomendados, menor y mayor precio), precio máximo, fabricante, solo favoritos y categorías. Solo productos publicados de fabricantes aprobados.
- **Ficha de producto**: galería, video, precio sin impuesto, pedido mínimo, tallas, colores, fabricante (contacto protegido), variantes y disponibilidad, precios por volumen (parámetros en Configuración), especificaciones y productos similares. Registra la vista del comprador.
- **Mis favoritos**, **Recomendados para mí** y **Fabricantes verificados** con perfil público.
- **Recomendaciones** (JCB): pesos del algoritmo y vista previa por comprador; el mismo cálculo ordena el catálogo.
- **Búsqueda global** (Ctrl+K) con productos, fabricantes y compradores según lo que ve cada rol.
- **Fabricantes**: columna Productos.
- **Fotos y videos**: disco privado y URL firmada de 60 minutos; la API solo la entrega a quien puede ver el producto.
- **Papelera**: productos (vuelven con sus fotos y variantes).
- Correcciones aprobadas de E1: **E3** (registro con los 6 documentos; un fabricante en revisión al que se le pide información entra solo a Mi verificación y Mi cuenta) y **E4** (punto de producción en el registro y en Mi cuenta).

### Base de datos
Migraciones `2026_12_09_100000` y `2026_12_09_100100`. Documentadas en `docs/DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql`, secciones 7 y 8.

### Requisito para el servidor
Subida de archivos de hasta 100 MB (video): en nginx `client_max_body_size 120m;` y en php-fpm `upload_max_filesize = 110M`, `post_max_size = 120M`. En local, inicie PHP con esos valores: `php -d upload_max_filesize=110M -d post_max_size=120M` (el `php.ini` del equipo trae 2 MB).

## E1 · Empresas y membresías (07/12/2026) - sin desplegar

### Qué incluye
- **Crear cuenta** (público, 4 pasos): tipo, datos de la empresa, documentos (archivos reales, validados), confirmación con aceptación de términos y privacidad. Crea la empresa (comprador Pendiente, fabricante En revisión) y su usuario desactivado hasta la aprobación.
- **Invitar fabricante**: crea el fabricante Invitado y envía un enlace de registro (vence en 14 días) que precarga sus datos.
- **Fabricantes**: filtro por estado, cambio de plan, Suspender y Reactivar, acceso a Evaluar.
- **Evaluación de fabricantes**: expediente con 6 documentos (ver y verificar), 4 criterios de 1 a 5, puntaje promedio y decisión (Aprobar, Pedir más información, Rechazar). Aprobar exige 4 documentos verificados y promedio de 3,0 o más.
- **Compradores**: lista, documentos (ver y verificar), cambio de plan, Aprobar, Suspender y Reactivar.
- Al aprobar se activa el usuario de la empresa y se le envía el enlace para crear su contraseña; al suspender o rechazar se bloquea y se cierran sus sesiones.
- **Membresías**: planes de comprador y de fabricante editables (precio con indicador de impuesto, límites, video, nivel de recomendación, capacidad); solicitudes de cambio de plan para Aplicar (con referencia de pago) o Rechazar.
- **Mi membresía** (empresas): planes, plan actual y "Solicitar cambio".
- **Perfil del fabricante** y **Mi verificación** (adjuntar o reemplazar documentos; ver la evaluación de JCB).
- **Mi cuenta** para empresas: Datos de la empresa, Documentos verificados, Direcciones de entrega (comprador) y Plan.
- **Configuración**: tarjeta "Límites de video por plan".
- **Archivos privados**: tipos PDF, JPG, PNG y WebP; PDF hasta 10 MB e imágenes hasta 5 MB; guardados en `storage/app/private`; servidos por `GET /api/archivos/documentos/{id}` solo a la empresa dueña o al personal con módulo de empresas.
- **Portal de empresa**: todas las rutas `mi-empresa` y `mi-membresia` usan la empresa del usuario; nunca un id enviado por el frontend.
- Mensajes de ingreso según el estado de la empresa (en evaluación, suspendida, rechazada).
- Correcciones aprobadas de E0: E1 (sesión abierta al crear contraseña) y E2 (texto del aviso).

### Base de datos
Migraciones `2026_12_08_100000` y `2026_12_08_100100`. Documentadas en `docs/DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql`, secciones 5 y 6.

## E0 · Base del sistema (07/12/2026) - sin desplegar

### Qué incluye
- **Proyecto**: `jcb-conecta-backend` (Laravel 13.45, PHP 8.4, MySQL 8, Sanctum, dompdf, Excel, google2fa) y `jcb-conecta-frontend` (React 19, Vite 8, Tailwind CSS 4, react-router-dom 7, axios).
- **Idioma**: todo en español; `lang/es` (validation, auth, passwords, pagination) y `lang/es.json`; `locale` y `fallback_locale` fijos en `es`; `<html lang="es">`. Zona horaria `America/Lima`.
- **Acceso**: ingreso con correo y contraseña, límite de 5 intentos por minuto (correo + IP), verificación en dos pasos obligatoria para el personal de JCB (app autenticadora), recuperación de contraseña por correo, creación de contraseña para usuarios nuevos, "Mantener sesión".
- **Seguridad de sesión**: tokens con vencimiento (720 min), cierre por inactividad (30 min) en la API y en el navegador, usuarios desactivados sin acceso, CORS limitado a `FRONTEND_URL`.
- **Roles y permisos**: 9 roles (7 internos + Comprador + Fabricante), tablas `modulos` y `rol_modulo`, menú desde `GET /api/menu`, rutas del frontend armadas desde el menú, `config/permisos_rutas.php` aplicado por el middleware `permiso` y verificado por `RutasDeclaradasTest`.
- **Pantallas**: Ingresar, Crear contraseña, Equipo y permisos, Bitácora de auditoría, Configuración, Papelera, Mi cuenta y seguridad (Perfil, Notificaciones, Seguridad, Privacidad), campana de notificaciones.
- **Reglas transversales**: bitácora inmutable, borrado lógico con cascada por fecha y bloqueo de borrado (`BorradoLogicoEnCascada`), Papelera con restauración, configuración con validación de rango y registro en bitácora.
- **Componentes comunes** (`components/common`): Boton, Campo, Selector, Tabla (con paginación), Modal, ConfirmarAccion, TarjetaIndicador, BotonActualizar, EstadoVacio, MensajeError, Cargando, Insignia, Interruptor, Pestanas, Tarjeta, EncabezadoPagina, MedidorContrasena. El estilo sale de variables en `src/index.css` (provisionales).

### Base de datos
Migraciones `2026_12_07_100000` a `2026_12_07_100300`. Documentadas en `docs/DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql`, secciones 1 a 4.

### Puesta en marcha local
```
cd jcb-conecta-backend
composer install
cp .env.example .env   # completar DB_* y ADMIN_INICIAL_*
php artisan key:generate
php artisan migrate
php artisan db:seed    # crea el administrador inicial
php artisan serve
```
```
cd jcb-conecta-frontend
npm install
cp .env.example .env
npm run dev
```

### Pendiente o fuera de esta entrega
- Correo real: `MAIL_MAILER=log` hasta tener servidor SMTP.
- "Solicitar mis datos" (privacidad) se conecta en E6 con los tickets de soporte.
- Datos de la empresa en Perfil, Direcciones de entrega y Plan: E1.
