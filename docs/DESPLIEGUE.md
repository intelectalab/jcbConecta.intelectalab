# Despliegue de JCB CONECTA

Fecha: 08/12/2026. Rama desplegada: `main` (desde el 08/12/2026, tras fusionar `fase-1`).

Última actualización: 29/12/2026, 18:31 (hora del servidor; 12:31 en Lima), commit `e3e4574` (E104 y E105: vacío debajo de la página y otros errores visuales). Solo cambió la web. Respaldo previo de la base: `/var/backups/conecta/bd-pg-20261229-183033.dump`. Sin migraciones. La web previa (`f2c7aae`) quedó como `jcb-conecta-web:anterior` y se puede volver solo con ella; `jcb-conecta-api:anterior` sigue siendo la de `c6df170`. Verificado: la imagen del servidor es la misma que se construyó y la hoja de estilos publicada trae el arreglo; `/`, `/ingresar`, `/registro`, `/chat`, `/chat-revision`, `/mi-verificacion`, `/ordenes` y `/up` responden 200 y `/.env` 403; mismos usuarios, órdenes y cotizaciones; sin errores en el registro. No se abrieron las pantallas del servidor con sesión: el recorrido se hizo en el equipo de desarrollo.

Actualización anterior: 29/12/2026, 18:14 (hora del servidor; 12:14 en Lima), commit `f2c7aae` (E103: Configuración y Reportes en el celular). Solo cambió la web. Respaldo previo de la base: `/var/backups/conecta/bd-pg-20261229-181323.dump`. Sin migraciones. La web previa (`5940e19`) quedó como `jcb-conecta-web:anterior` y se puede volver solo con ella; `jcb-conecta-api:anterior` sigue siendo la de `c6df170`. Verificado: la imagen del servidor es la misma que se construyó; `/`, `/ingresar`, `/registro`, `/configuracion`, `/reportes`, `/cotizaciones` y `/up` responden 200 y `/.env` 403; mismos usuarios, órdenes y cotizaciones; sin errores en el registro. No se abrieron las pantallas del servidor con sesión: se revisaron a 360 y 1280 px en el equipo de desarrollo.

Actualización anterior: 29/12/2026, 18:06 (hora del servidor; 12:06 en Lima), commit `5940e19` (tarjetas grandes con imagen, D-61). Cambiaron la API y la web; la app no. Respaldo previo de la base: `/var/backups/conecta/bd-pg-20261229-180443.dump`. Sin migraciones. Las imágenes previas quedaron como `jcb-conecta-api:anterior` (`c6df170`) y `jcb-conecta-web:anterior` (`e520cc1`); si hay que volver, hacerlo con las dos. Verificado: las imágenes del servidor son las mismas que se construyeron; `/`, `/ingresar`, `/registro`, `/cotizaciones`, `/ordenes`, `/trading`, `/embalaje-envio`, `/mis-proveedores` y `/up` responden 200, `/.env` 403 y la API sin sesión 401; mismos usuarios, órdenes y cotizaciones; sin errores en el registro al arrancar. No se abrieron las pantallas del servidor con sesión: el recorrido se hizo en el equipo de desarrollo.

Actualización anterior: 29/12/2026, 16:29 (hora del servidor; 10:29 en Lima), commit `e520cc1` (tarjetas para todos los roles, D-60, y E102). Solo cambió la web. Respaldo previo de la base: `/var/backups/conecta/bd-pg-20261229-162825.dump`. Sin migraciones. La web previa (`c6df170`) quedó como `jcb-conecta-web:anterior` y se puede volver solo con ella; `jcb-conecta-api:anterior` sigue siendo la de `af8785a`. Verificado: la imagen del servidor es la misma que se construyó; `/`, `/ingresar`, `/registro`, `/cotizaciones`, `/ordenes` y `/up` responden 200 y `/.env` 403; mismos usuarios, órdenes y cotizaciones. No se abrieron las pantallas del servidor con sesión: el recorrido se hizo en el equipo de desarrollo.

Actualización anterior: 29/12/2026, 16:07 (hora del servidor; 10:07 en Lima), commit `c6df170` (interfaz viva: la demostración completa en la plataforma, D-56 a D-59). Cambiaron la API y la web; la app no. Respaldos previos: `/var/backups/conecta/bd-pg-20261229-160657.dump` (base) y `/root/respaldo-archivos-conecta-2026-12-29-1606.tar.gz` (archivos). Migración aplicada: `0007_interfaz_viva.sql`, que solo agrega columnas. Las imágenes previas quedaron como `jcb-conecta-api:anterior` y `jcb-conecta-web:anterior`; si hay que volver, hacerlo con las dos: las columnas nuevas no estorban a la versión anterior. Verificado con tokens temporales (borrados al terminar): administrador, Finanzas, comprador y fabricante consultan lo que les corresponde y reciben 403 en lo demás, y el fabricante no recibe el total del comprador; `/`, `/ingresar`, `/registro` y `/up` responden 200 y `/.env` 403; mismos usuarios, órdenes y cotizaciones; sin errores en el registro. No se recorrieron las pantallas del servidor con sesión ni se probó la app instalada contra esta versión.

Actualización anterior: 28/12/2026, 15:15 (hora del servidor; 09:15 en Lima), commit `af8785a` (D-55: el fabricante se registra sin invitación). Cambiaron la API, la web y la app (1.0.7). Respaldos previos: `/var/backups/conecta/bd-pg-20261228-151456.dump` (base) y `/root/respaldo-archivos-conecta-2026-12-28-1514.tar.gz` (archivos). Sin migraciones. Las imágenes previas quedaron como `jcb-conecta-api:anterior` y `jcb-conecta-web:anterior`. Verificado: el registro pide cuatro documentos al fabricante y ninguno al comprador, y ya no exige invitación; con tokens temporales (borrados al terminar), administrador, Finanzas, comprador y fabricante conservan sus permisos; `/`, `/ingresar`, `/registro`, `/up` y la descarga responden 200 y `/.env` 403; mismos usuarios, órdenes y cotizaciones. No se envió un registro de prueba al servidor: el recorrido completo se hizo en el equipo de desarrollo.

Actualización anterior: 28/12/2026, 14:48 (hora del servidor; 08:48 en Lima), commit `dc054ba` (seguridad E84 a E100 y registro del comprador sin documentos). Cambiaron la API, la web, la app (1.0.6), nginx y el usuario de la base. Respaldos previos: `/var/backups/conecta/bd-pg-20261228-144707.dump` (base), `/root/respaldo-archivos-conecta-2026-12-28-1447.tar.gz` (archivos), `/root/conecta-peru.conf.2026-12-28-1447.bak` (nginx) y `/root/env-api-conecta-2026-12-28.bak` (configuración de la API). Migración aplicada: `0006_registro_comprador_sin_documentos.sql`. Las imágenes previas quedaron como `jcb-conecta-api:anterior` y `jcb-conecta-web:anterior`; si hay que volver, hacerlo con las dos y, para exigir otra vez documentos al comprador, restaurar también `obligatorio_registro` en `tipos_documento`. Verificado con tokens temporales (borrados al terminar): administrador, Finanzas, comprador y fabricante consultan lo que les corresponde y reciben 403 en lo demás; activar dos pasos sin contraseña responde 422; el registro del comprador no pide documentos; `/`, `/ingresar`, `/registro`, `/up` y la descarga responden 200 y `/.env` 403; el registro de nginx no guarda claves; la API trabaja con `conecta_app`, sin superusuario, y el respaldo diario funciona; mismos usuarios, órdenes y cotizaciones; sin errores en el registro. No se recorrieron las pantallas del servidor con sesión.

Actualización anterior: 28/12/2026, 06:34 (hora del servidor; 00:34 en Lima), commit `10162a7` (seguridad: E79, E80, E82 y E83). Solo cambió la API. Respaldos previos: `/var/backups/conecta/bd-pg-20261228-063342.dump` (base) y `/root/respaldo-archivos-conecta-2026-12-28-0633.tar.gz` (archivos). Sin migraciones. La imagen previa quedó como `jcb-conecta-api:anterior`. Verificado con tokens temporales (borrados al terminar): administrador, Finanzas, comprador y fabricante consultan lo que les corresponde y reciben 403 en lo demás; un formulario con 1.5 MB de texto responde 413 y uno normal se valida; `/`, `/ingresar`, `/up` y la descarga de la app responden 200 y `/.env` 403; mismos usuarios, órdenes y cotizaciones; sin errores en el registro. Las pruebas de carga y de videos se hicieron solo en el equipo de desarrollo.

Actualización anterior: 28/12/2026, 00:11 (hora del servidor; 27/12, 18:11 en Lima), commit `a88c7dc` (alertas del Centro de control por páginas y app 1.0.5). Cambiaron la API, la web y la app. Respaldos previos: `/var/backups/conecta/bd-pg-20261228-000944.dump` (base) y `/root/respaldo-archivos-conecta-2026-12-28-0009.tar.gz` (archivos). Sin migraciones. Las imágenes previas quedaron como `jcb-conecta-api:anterior` y `jcb-conecta-web:anterior`; si hay que volver, conviene hacerlo con las dos. Verificado por la API con tokens temporales (borrados al terminar): administrador y Finanzas reciben el Centro de control completo y por páginas; comprador y fabricante reciben 403 y sin sesión 401; `/`, `/ingresar`, `/up` y la descarga de la app responden 200 y `/.env` 403; mismos usuarios, órdenes y cotizaciones; sin errores en el registro. El servidor no tiene alertas en este momento, así que ahí no se vio el paso de una página a otra; tampoco se recorrieron sus pantallas con sesión en el navegador.

Actualización anterior: 27/12/2026, 17:51 (hora del servidor; 11:51 en Lima), commit `b1f60cd` (diseño para todos y configuración simple o avanzada). Cambiaron la API y la web; la app no. Respaldos previos: `/var/backups/conecta/bd-pg-20261227-174910.dump` (base) y `/root/respaldo-archivos-conecta-2026-12-27-1749.tar.gz` (archivos). Migración aplicada: `0005_diseno_general.sql`. Las imágenes previas quedaron como `jcb-conecta-api:anterior` y `jcb-conecta-web:anterior`; la tabla y la columna nuevas no les estorban. Verificado con tokens temporales (borrados al terminar): el botón «Diseño» no sale en el ingreso ni a un comprador; finanzas, comprador y fabricante reciben 403 al intentar publicar, y sin sesión 401; las vistas simple y avanzada abren en Configuración, Recomendaciones y Referidos. No se publicó ningún diseño: rige el de JCB.

Actualización anterior: 27/12/2026, 01:11 (hora del servidor; 26/12, 20:11 en Lima), commit `b800a3e` (E78: listas de JCB por páginas). Cambiaron la API y la web; la app no. Respaldos previos: `/var/backups/conecta/bd-pg-20261227-011030.dump` (base) y `/root/respaldo-archivos-conecta-2026-12-27-0110.tar.gz` (archivos). Sin migraciones. Las imágenes previas quedaron como `jcb-conecta-api:anterior` y `jcb-conecta-web:anterior`; si hay que volver, conviene hacerlo con las dos. Verificado con tokens temporales (borrados al terminar): las diez listas responden completas y por páginas según los permisos de administrador, finanzas, comprador y fabricante; las diez y Reportes abren sin errores en el navegador; `/`, `/up` y la descarga de la app responden 200 y `/.env` 403; sin errores en el registro.

Actualización anterior: 26/12/2026, 20:52 (hora del servidor; 15:52 en Lima), commit `da874dd` (E75, E76 y E77: ingresos simultáneos, contraseñas e índices). Solo cambió la API. Respaldos previos: `/var/backups/conecta/bd-pg-20261226-205106.dump` (base) y `/root/respaldo-archivos-conecta-2026-12-26-2051.tar.gz` (archivos). Migración aplicada: `0004_indices_de_relaciones.sql`. La imagen previa quedó como `jcb-conecta-api:anterior`; los índices no le estorban si hay que volver a ella. Verificado con tokens temporales (borrados al terminar): 33 consultas de administrador, finanzas, comprador y fabricante responden lo esperado según sus permisos, sin errores en el registro; 12 ingresos a la vez con correos inexistentes responden en 2.1 segundos o menos y otra persona no espera.

Actualización anterior: 26/12/2026, 18:11 (hora del servidor; 13:11 en Lima), commit `51ed70e` (E73 y E74: etiquetas de los desplegables y texto del seguimiento). Solo cambió la web. Respaldos previos: `/var/backups/conecta/bd-pg-20261226-181115.dump` (base) y `/root/respaldo-archivos-conecta-2026-12-26-1811.tar.gz` (archivos). Sin migraciones. La imagen previa quedó como `jcb-conecta-web:anterior`; para volver a ella: `docker tag jcb-conecta-web:anterior jcb-conecta-web:latest` y repetir el `up -d`. Verificado en el navegador, con tokens temporales ya borrados: 11 pantallas de administrador y comprador sin errores ni etiquetas sueltas. No se guardó ningún formulario en el servidor.

Actualización anterior: 26/12/2026, 13:15 (hora del servidor; 08:15 en Lima), commit `d1559b0` (E70, E71 y E72: salida con saldo pendiente y operaciones repetidas). Solo cambió la API. Respaldos previos: `/var/backups/conecta/bd-pg-20261226-131504.dump` (base) y `/root/respaldo-archivos-conecta-2026-12-26-1315.tar.gz` (archivos). Migración aplicada: `0003_operaciones_unicas.sql`. La imagen previa quedó como `jcb-conecta-api:anterior`; para volver a ella: `docker tag jcb-conecta-api:anterior jcb-conecta-api:latest` y repetir el `up -d`; la columna nueva no le afecta. Verificado: `/up` y las pantallas de almacén, recepción, envíos, anticipos, pagos, publicidad, exportación y órdenes responden 200, con un token temporal ya borrado; la regla reconoce como repetidas dos operaciones existentes. No se registraron operaciones de prueba en el servidor.

Actualización anterior: 26/12/2026, commit `3395143` (**cambio a Node, Next.js y PostgreSQL**). Respaldos previos en `/root`, con la marca `2026-12-26-0907`: `respaldo-conecta-….sql.gz` (MySQL), `respaldo-archivos-conecta-….tar.gz`, `conecta-peru.conf.….bak` (nginx) y `cron-conecta-….bak`; y `respaldo-conecta-pg-….sql.gz` (PostgreSQL recién copiado). El cambio tomó 26 segundos. Verificado: 790 filas iguales una por una entre MySQL y PostgreSQL; antes del cambio, 416 consultas con cuatro roles dieron lo mismo que Laravel, salvo cinco de una ficha que no existe (403 en lugar de 404, sin efecto en pantalla); después, 80 pantallas sin errores, un PDF, la foto del catálogo, las cuatro tareas y la app Android en el emulador, con tokens temporales ya borrados. Los demás sitios siguen respondiendo.

Actualización anterior: 26/12/2026, commit `11dec5b` (E68: RIF del comprador en la factura comercial). Respaldos previos: `/root/respaldo-conecta-2026-12-26-0806.sql.gz` (base) y `/root/respaldo-archivos-conecta-2026-12-26-0806.tar.gz` (archivos). Sin migraciones ni cambios en la web. Verificado en una transacción que se deshizo: JCB y el comprador descargan la factura de una orden despachada, con el RIF; `/` y `/up` responden 200 y `/.env` 403; sin errores nuevos en `storage/logs`. No se ingresó con contraseña.

Actualización anterior: 26/12/2026, commit `d0f5c43` (correcciones E62, E63, E65, E66 y E67; sigue con Laravel, MySQL y la web de siempre). Respaldos previos: `/root/respaldo-conecta-2026-12-26-0740.sql.gz` (base), `/root/respaldo-archivos-conecta-2026-12-26-0740.tar.gz` (archivos) y `/root/respaldo-web-conecta-2026-12-26-0740.tar.gz` (web compilada). Migración aplicada: `comparaciones_en_postgresql`, que en MySQL no cambia nada. La API en Node y la web en Next.js bajaron con el repositorio, pero no están instaladas ni en uso. Verificado con tokens temporales (borrados al terminar): las 32 pantallas del administrador abren sin errores, con datos en Fabricantes, Evaluación y Compradores; invitar sin rubro, volver a agregar un feriado quitado y marcar otra vez la dirección principal responden bien (se probaron en una transacción que se deshizo, sin dejar datos ni enviar correos); `/`, `/up`, la descarga y los términos responden 200 y `/.env` 403; sin errores nuevos en `storage/logs`. No se ingresó con contraseña.

Actualización anterior: 25/12/2026 (26/12 en la hora del servidor), commit `81c2b94` (V7, V9, V10 y doble control del saldo) y app 1.0.3. Respaldos previos: `/root/respaldo-conecta-2026-12-26-0317.sql.gz` (base) y `/root/respaldo-archivos-conecta-2026-12-26-0317.tar.gz` (archivos). Migración aplicada: `carrito_impuestos_enlace_de_pago_y_saldo`; el saldo ya pagado sigue confirmado. Verificado con tokens temporales (borrados al terminar), solo con consultas: el carrito es solo del comprador, los impuestos solo se configuran desde la cuenta de administrador y el fabricante no los ve; Mi carrito, Mi membresía, Configuración, Membresías, una orden y un enlace de pago inexistente se ven bien en el navegador; `/`, `/carrito`, `/up` y la descarga responden 200 y `/.env` 403; sin errores nuevos en `storage/logs`. En el servidor no se enviaron cotizaciones, ni se generaron enlaces, ni se registraron pagos. No se ingresó con contraseña. Las tasas de impuestos están vacías y sin activar.

Actualización anterior: 25/12/2026 (26/12 en la hora del servidor), commit `94624b6` (registro de empresas y pagos seguros, E52 a E61) y app 1.0.2. Respaldos previos: `/root/respaldo-conecta-2026-12-26-0215.sql.gz` (base) y `/root/respaldo-archivos-conecta-2026-12-26-0215.tar.gz` (archivos). Migración aplicada: `pagos_seguros_y_registro_de_empresas`. `pagos:repetidos` no encontró números de operación repetidos. Verificado con tokens temporales (borrados al terminar): administrador, Finanzas, comprador y fabricante consultan sus pantallas; Compradores, Pagos, ADVANCE CONTROL, Mis anticipos y los dos primeros pasos del registro se ven bien en el navegador; los términos se abren en PDF y un fabricante sin invitación es rechazado; `/`, `/registro`, `/up` y la descarga responden 200 y `/.env` 403; sin errores nuevos en `storage/logs`. No se envió ninguna solicitud ni se registraron pagos en el servidor. No se ingresó con contraseña. Los términos y las cartas son preliminares.

Actualización anterior: 23/12/2026 (24/12 en la hora del servidor), commit `f5c8c7e` (plantillas e indicaciones para los documentos de las empresas, D-30). Respaldos previos: `/root/respaldo-conecta-2026-12-24-0250.sql.gz` (base) y `/root/respaldo-archivos-conecta-2026-12-24-0250.tar.gz` (archivos). Sin migraciones. Verificado sin ingresar: los 14 documentos traen sus indicaciones, los 6 formatos se descargan como PDF, un documento sin formato responde 404, la dirección anterior de la carta sigue activa y el registro del comprador muestra los suyos en el navegador (no se envió ninguna solicitud); `/up` responde 200 y `/.env` 403; sin errores nuevos en `storage/logs`. La app Android no cambia.

Actualización anterior: 23/12/2026, commit `ce48aaf` (pedidos V5, V6 y V8 de la reunión del 22/12). Respaldos previos: `/root/respaldo-conecta-2026-12-23-2355.sql.gz` (base) y `/root/respaldo-archivos-conecta-2026-12-23-2355.tar.gz` (archivos). Migración aplicada: `ver_como_otro_usuario_v5`. Verificado por la API con tokens temporales (borrados al terminar): el administrador ve como un comprador, un fabricante y un usuario interno, cada uno con su menú; viendo como el fabricante, los 7 cambios de cuenta probados, el chat y las sesiones responden 403; al terminar, el acceso queda anulado (401); `centro-control`, `reportes`, `compradores` y `fabricantes` responden 200; `/`, `/up` y la descarga de la app responden 200 y `/.env` 403; sin errores nuevos en `storage/logs`. Las pantallas no se revisaron en el navegador contra el servidor. No se ingresó con contraseña. La app Android no cambia.

Actualización anterior: 23/12/2026, commit `83f08df` (pedidos V1 a V4 de la reunión del 22/12). Respaldos previos: `/root/respaldo-conecta-2026-12-23-2145.sql.gz` (base) y `/root/respaldo-archivos-conecta-2026-12-23-2145.tar.gz` (archivos). Migración aplicada: `registro_reclamos_y_tickets_v1_v3`. Verificado con tokens temporales (borrados al terminar): el registro ofrece 11 documentos y valida RUC y teléfono; la carta se descarga en PDF; el historial de una orden lo ven JCB, el comprador y el fabricante, y la bitácora solo JCB; tickets con áreas y órdenes; cuenta del fabricante en Pagos; `/`, `/registro` y `/up` responden 200 y `/.env` 403; sin errores nuevos en `storage/logs`. No se ingresó con contraseña.

Actualización anterior: 17/12/2026, commit `ce11ed8` (actualización web E44 a E50). Respaldos previos: `/root/respaldo-conecta-2026-12-17-1557.sql.gz` (base) y `/root/respaldo-archivos-conecta-2026-12-17-1557.tar.gz` (`storage/app/private`). Migración aplicada: `anular_cotizaciones`. Se reemplazaron 9 PDF de prueba que no eran PDF válidos (15 a 192 bytes) por un PDF legible (E49). Verificado con un token temporal de la cuenta de administrador de prueba (borrado al terminar): la lista de cotizaciones trae `puede_anular`, el PDF de una cotización y un documento de comprador responden 200 como `application/pdf` válidos; `/`, `/cotizaciones`, `/compradores` y `/up` responden 200; `/.env` responde 403; sin errores nuevos en `storage/logs`. No se ingresó con contraseña.

Actualización anterior: 16/12/2026, commit `f2c03c0` (correcciones E37 a E43 y D-24). Respaldo previo: `/root/respaldo-conecta-2026-12-16-0517.sql.gz`. Migración aplicada: `ajuste_asistente_e37`. Se agregó `DOS_PASOS_EXCEPTUADOS=mguandoq@gmail.com` al `.env`: esa cuenta de administrador de prueba, creada el 15/12/2026 y compartida, entra sin verificación en dos pasos; el resto del personal la sigue usando. Verificado: `/`, `/up` y `/ayuda` responden 200; `/.env` responde 403; con un token temporal de esa cuenta (borrado al terminar) `auth/yo` indica la verificación como no obligatoria y `menu` responde 200; el asistente responde bien «¿cómo cancelo mi pedido?» y «¿cómo pago mi plan?»; sin errores nuevos en `storage/logs`. No se ingresó con contraseña.

Actualización anterior: 12/12/2026, commit `ed4ce6f` (F2-6). Respaldo previo: `/root/respaldo-conecta-2026-12-12-2137.sql.gz`. Migraciones aplicadas: `crear_atencion_whatsapp_f2_6` y `datos_iniciales_f2_6` (14 respuestas del asistente y 7 plantillas de WhatsApp). Verificado: `/`, `/ayuda`, `/asistente` y `/whatsapp` responden 200; `/.env` responde 403; con un token temporal (borrado al terminar) responden 200 `asistente/base`, `asistente/consultas`, `asistente/temas`, `whatsapp`, `cuenta/whatsapp`, `reportes` y `centro-control`; sin errores nuevos en `storage/logs`. WhatsApp queda en modo prueba (sin `WHATSAPP_MODO` en el `.env`) hasta tener la cuenta de Meta. El 12/12/2026 también se pusieron contraseñas nuevas a los usuarios del servidor (están en un archivo local fuera de git).

Actualización anterior: 12/12/2026, commit `b853911` (APP-9 y F2-5). Respaldo previo: `/root/respaldo-conecta-2026-12-12-0126.sql.gz`. Migraciones aplicadas: `crear_membresias_publicidad_f2_5` y `datos_iniciales_f2_5`. Verificado: `/`, `/ingresar` y `/publicidad` responden 200; `/.env` responde 403; `membresias:vencer` aparece en `schedule:list`; con un token temporal (borrado al terminar) responden 200 `auth/yo`, `membresias/cobros`, `membresias/cupones`, `membresias/tipos-cambio` y `publicidad`; sin errores nuevos en `storage/logs`. Pendiente: `PAGO_INSTRUCCIONES` en el `.env` del servidor.

URL: https://conecta-peru.intelectalab.com

## Cómo funciona hoy (Node, desde el 26/12/2026)
```
Navegador y app -> nginx -> /api: API en Node (4000)   -> PostgreSQL 17 (5442) y Redis
                         -> lo demás: web en Next.js (3010)
```
- **Contenedores propios:** `jcb-conecta-api`, `jcb-conecta-web`, `jcb-conecta-postgres` y `jcb-conecta-redis`. Solo escuchan dentro del servidor, tienen límite de memoria (unos 150 MB en uso) y arrancan solos.
- **Archivos:** `infra/docker-compose.yml`, `infra/docker-compose.servidor.yml` y `infra/nginx-servidor.conf` (copia de `/etc/nginx/sites-available/conecta-peru.conf`).
- **Configuración:** `infra/.env` (clave de PostgreSQL) y `jcb-conecta-api/.env`, permiso 640, dueño `conecta`. Después de cambiarlas, repetir el `up -d` de abajo. Los nombres nuevos están en `jcb-conecta-api/.env.example`: el correo usa `CORREO_*` en lugar de `MAIL_*`.
- **Tareas programadas:** las corre la API. La línea de Laravel en el cron de `conecta` quedó comentada.
- **Documentos, fotos y videos:** siguen en `jcb-conecta-backend/storage/app/private`. **No borrar esa carpeta al retirar Laravel.**
- **`/up`:** responde 200 solo si la API, la base y Redis funcionan.
- **Respaldo diario:** a las 03:05, `/usr/local/sbin/conecta-respaldo-postgres.sh` (`infra/respaldo-postgres.sh`, cron `/etc/cron.d/conecta-postgres`) guarda PostgreSQL y la configuración en `/var/backups/conecta`. A las 03:10, `respaldo-local.sh` guarda los archivos subidos y borra lo de más de 14 días. Se probó restaurar una copia. Quedan en el mismo servidor.

### Actualizar
Las imágenes se construyen en el equipo de desarrollo, para no cargar el servidor compartido:

```bash
docker build -t jcb-conecta-api jcb-conecta-api
docker build -t jcb-conecta-web --build-arg NEXT_PUBLIC_API_URL=https://conecta-peru.intelectalab.com/api jcb-conecta-web
docker save jcb-conecta-api jcb-conecta-web | gzip -1 | ssh licoria 'docker load'
```

En el servidor, como root:

```bash
/usr/local/sbin/conecta-respaldo-postgres.sh
cd /var/www/conecta && git pull --ff-only && cd infra
docker compose -f docker-compose.yml -f docker-compose.servidor.yml --profile app up -d --no-build
curl -s https://conecta-peru.intelectalab.com/up
```

La API aplica al arrancar los cambios de la base que falten.

### Refuerzos aplicados el 28/12/2026 (E100)
- **Registro de nginx sin claves:** `/etc/nginx/sites-available/conecta-peru.conf` es igual a `infra/nginx-servidor.conf`. Los registros anteriores conservan las claves hasta que se roten. El registro de errores puede incluir la dirección completa si la API o la web no responden.
- **Usuario de PostgreSQL sin superusuario:** la API usa `conecta_app` (`infra/usuario-postgres.sh`). Su clave está solo en `jcb-conecta-api/.env` del servidor. `infra/.env` y el respaldo diario siguen con `jcb`. Para volver atrás, poner en ese archivo el `PG_USUARIO` y la `PG_CLAVE` de `/root/env-api-conecta-2026-12-28.bak` y repetir el `up -d`. Después de restaurar un respaldo completo, volver a correr el guion.

### Volver a Laravel
Laravel, MySQL y la web anterior siguen instalados, en mantenimiento y con los datos del 26/12/2026 a las 09:07. **Lo registrado después está solo en PostgreSQL y no pasa a MySQL.**

```bash
cp -p /root/conecta-peru.conf.2026-12-26-0907.bak /etc/nginx/sites-available/conecta-peru.conf
nginx -t && systemctl reload nginx
docker stop jcb-conecta-api jcb-conecta-web
crontab -u conecta /root/cron-conecta-2026-12-26-0907.bak
cd /var/www/conecta/jcb-conecta-backend && sudo -u conecta php artisan up
```

# Instalación anterior (Laravel, detenida desde el 26/12/2026)

## Servidor
- **Host:** `licoria` (Ubuntu 24.04), compartido con otros sitios. Este despliegue no toca los demás sitios.
- **Software:** PHP 8.4, Composer 2.9, MySQL 8.0, Node 20, nginx y certbot.
- **Usuario del sitio:** `conecta`. Es dueño de `/var/www/conecta` y ejecuta PHP-FPM y el cron.
- **PHP-FPM:** pool propio `/etc/php/8.4/fpm/pool.d/conecta.conf`, socket `/run/php/php8.4-fpm-conecta.sock`. Subida máxima de 110 MB (video de 100 MB).
- **nginx:** `/etc/nginx/sites-available/conecta-peru.conf`.
  - Redirige HTTP a HTTPS.
  - `/api` y `/up` van a Laravel (`jcb-conecta-backend/public`).
  - Lo demás sirve el build de React (`jcb-conecta-frontend/dist`), con `try_files ... /index.html`. Los recursos de `/assets/` se guardan en caché por un año.
- **Certificado:** Let's Encrypt, válido hasta el 07/03/2027. certbot lo renueva solo.
- **Base de datos:** `jcb_conecta`, con un usuario propio limitado a esa base. Su contraseña está solo en el servidor (`/root/conecta-db.env`, permiso 600) y en el `.env` del backend.
- **Clave de despliegue:** `/root/.ssh/github_conecta`, de solo lectura en GitHub (alias `github-conecta` en `/root/.ssh/config`).

## Configuración de producción
- **Backend `.env`** (permiso 640, dueño `conecta`):
  - `APP_ENV=production`, `APP_DEBUG=false`.
  - `APP_URL` y `FRONTEND_URL` con el dominio. CORS solo acepta ese origen; se comprobó que un origen ajeno no recibe la cabecera.
  - `LOG_STACK=daily`, `LOG_LEVEL=warning`, `SESSION_ENCRYPT=true`.
  - `MAIL_MAILER=log`: **no se envían correos** hasta configurar SMTP.
  - `PAGO_INSTRUCCIONES` (F2-5): banco, cuenta y titular de JCB para pagar la membresía y la publicidad por transferencia. Se muestran a la empresa al pagar. Si está vacío, la pantalla dice «Transfiere a la cuenta de JCB que te indicó tu asesor». Después: `php artisan config:cache`.
  - `WHATSAPP_MODO`, `WHATSAPP_TOKEN` y `WHATSAPP_NUMERO_ID` (F2-6): con `WHATSAPP_MODO=prueba` (valor por defecto) los avisos por WhatsApp se registran como «Simulado» y no se envían. Para enviar: `WHATSAPP_MODO=meta`, el token permanente y el id del número que entrega Meta, y las plantillas aprobadas con el mismo nombre que figura en «WhatsApp Business». Después: `php artisan config:cache`.
  - `DOS_PASOS_EXCEPTUADOS` (D-24): correos de cuentas de prueba compartidas que entran sin verificación en dos pasos, separados por coma. En el servidor de desarrollo: `mguandoq@gmail.com`. **En producción debe quedar vacío.** Después: `php artisan config:cache`.
  - `FCM_MODO` y `FCM_CREDENCIALES` (APP-7, notificaciones push de la app): con `FCM_MODO=log` (valor por defecto) no se envía nada, solo se escribe en el log. Para enviar: `FCM_MODO=firebase` y `FCM_CREDENCIALES` con la ruta absoluta del JSON de la cuenta de servicio de Firebase, fuera de `public/`, dueño `conecta` y permiso 600. Después: `php artisan config:cache`.
  - Los datos legales de JCB (`JCB_RAZON_SOCIAL`, `JCB_RUC`, `JCB_DIRECCION`, `JCB_ALMACEN`) siguen pendientes (Q3). Mientras tanto los PDF salen con la razón social "JCB CONECTA", sin RUC ni dirección.
- **Frontend `.env.production`:** `VITE_API_URL=https://conecta-peru.intelectalab.com/api`, `VITE_APP_NAME="JCB CONECTA"` y, temporalmente, `VITE_CONTROLES_DISENO=true` (panel de diseño).
- **Cron** del usuario `conecta`: `schedule:run` cada minuto, con tres tareas: `cotizaciones:vencer` cada hora, `premios:vencer` cada día a las 00:10 y `membresias:vencer` cada día a las 00:20 (F2-5: vence los planes pagados y la publicidad, y avisa antes del vencimiento).
- **Cola:** no hace falta un worker, porque ninguna notificación ni trabajo va a la cola. Las notificaciones push se envían justo después de responder al usuario (`defer`), sin cola.

## Datos cargados
- Copia de la base local: 62 tablas y 4 usuarios. Se borraron los tokens y las sesiones locales.
- Archivos de `storage/app/private` y `storage/app/public` copiados desde el equipo local.
- `migrate --force` confirmó que no quedaba ninguna migración pendiente.
- **Cuentas de prueba:** el 08/12/2026 se desactivaron y luego se reactivaron a pedido del usuario. Es un servidor de pruebas que se eliminará, así que Finanzas, comprador y fabricante de prueba (ids 2, 3 y 4) están activos, junto con el Administrador JCB. Sus credenciales son las del `.env` local (`ADMIN_INICIAL_*` y `PRUEBA_*`).

## Verificación
- `/up` responde 200 por HTTPS.
- La pantalla de ingreso carga, y las rutas profundas del frontend (por ejemplo `/centro-control`) responden 200.
- Con tokens temporales de un usuario interno, uno comprador y uno fabricante, creados en el servidor y borrados al terminar, `auth/yo`, `menu` y `menu/contadores` responden 200. Cada rol recibe su propio menú.
- `/.env` responde 403.
- No hay errores en `storage/logs` ni en el log de nginx.
- No se ingresó con contraseña en el navegador: el dominio es de producción.

## Cómo actualizar
Ejecutar en el servidor como root:

```bash
cd /var/www/conecta
git pull                      # rama main
chown -R conecta:conecta /var/www/conecta

cd jcb-conecta-backend
sudo -u conecta composer install --no-dev --optimize-autoloader --no-interaction
sudo -u conecta php artisan down
sudo -u conecta php artisan migrate --force
sudo -u conecta php artisan config:cache
sudo -u conecta php artisan route:cache
sudo -u conecta php artisan view:cache
sudo -u conecta php artisan up

cd ../jcb-conecta-frontend
sudo -u conecta -H npm ci --no-audit --no-fund
sudo -u conecta -H npm run build

systemctl reload php8.4-fpm   # libera el opcache
```

Antes de migrar, respaldar la base:

```bash
mysqldump jcb_conecta | gzip > /root/respaldo-conecta-$(date +%F).sql.gz
```

## Descarga de la app Android
- **Enlace:** https://conecta-peru.intelectalab.com/descargas/jcb-conecta.apk (público; para entrar hace falta una cuenta de comprador o fabricante).
- **Archivo:** `/var/www/conecta-descargas/jcb-conecta.apk`, fuera del repositorio y de `dist`, que se rehace en cada compilación.
- **nginx:** bloque `location ^~ /descargas/` en `/etc/nginx/sites-available/conecta-peru.conf`. Copia anterior: `/root/conecta-peru.conf.2026-12-22-1557.bak`.
- **Publicado el 28/12/2026 (15:19 en el servidor, 09:19 en Lima):** versión 1.0.7 (8), 42 MB, Android 7 o superior. SHA-256: `7b2a45281150ef2a29c75bf53bea4033e9c31323ae02fe030922b737b9a73e2f`. El fabricante también crea su cuenta en la app. Misma firma que la 1.0.6: se instala encima (comprobado en el emulador con una compilación del mismo código). La 1.0.6 quedó en `/root/jcb-conecta-1.0.6.apk`. Sin probar en un celular real.
- **Anterior, 28/12/2026 (14:52 en el servidor, 08:52 en Lima):** versión 1.0.6 (7), 42 MB, Android 7 o superior. SHA-256: `245574e7ea1b620d0b0d2eabb202c5d7862ebf2cb3382ef79ac68e154cc80566`. Primera con la llave de JCB: **quien tenga una versión anterior debe desinstalarla antes**. En el emulador, una compilación con el mismo código y la misma firma se instaló, abrió y cargó el registro desde el servidor; no se probó en un celular real. La 1.0.5 quedó en `/root/jcb-conecta-1.0.5.apk`.
- **Anterior, 28/12/2026 (00:11 en el servidor; 27/12, 18:11 en Lima):** versión 1.0.5 (6), 42 MB, Android 7 o superior. SHA-256: `616a4d0037ba2d407ce51e28f78925a04dd2bfc5aab8cb07e27891b37fbfe67e`. Muestra qué debe tener cada documento y permite descargar los formatos en «Mi verificación». Misma firma que la 1.0.4: se instala encima. La 1.0.4 quedó en `/root/jcb-conecta-1.0.4.apk`. Sin probar en emulador ni en un celular real.
- **Publicado el 26/12/2026 (18:34 en el servidor, 13:34 en Lima):** versión 1.0.4 (5), 42 MB, Android 7 o superior. SHA-256: `403ecaabdf3235f94eee1d4cb2c03c4b8177767a126c5ac65f54455c93d2daeb`. Corrige el texto E74 en «Seguimiento de exportación». Se instala sobre la 1.0.3 sin desinstalarla y abre (comprobado en el emulador). La 1.0.3 quedó en `/root/jcb-conecta-1.0.3.apk` y sigue funcionando. Verificado: la descarga pública coincide con el archivo generado.
- **Anterior, 25/12/2026:** versión 1.0.3 (4), 42 MB, Android 7 o superior. SHA-256: `26ae8be5fafb3469e74868d74a39ec413a7e6080bb167c931dd9aa24a8556deb`. Se instala sobre la 1.0.2 sin desinstalarla (comprobado en el emulador). La 1.0.2 quedó en `/root/jcb-conecta-1.0.2.apk` y sigue funcionando, sin el carrito.
- **Anterior, 25/12/2026:** versión 1.0.2 (3), 42 MB, Android 7 o superior. SHA-256: `b911ae0988349958e7d73ad43151e0a97c2cb2f9fb383cdf140a1dc8b7480d48`. Se instala sobre la 1.0.1 sin desinstalarla (comprobado en el emulador). La 1.0.1 quedó en `/root/jcb-conecta-1.0.1.apk`; ya no puede crear cuentas ni registrar anticipos sin comprobante.
- **Anterior, 23/12/2026:** versión 1.0.1 (2), 42 MB, Android 7 o superior, conectada a la API del servidor. SHA-256: `c575a843a5b2c46fabe3acd15df163b4d49960e644472c24673838d2cdda3d0f`. Se instala sobre la 1.0.0 sin desinstalarla. La 1.0.0 quedó en `/root/jcb-conecta-1.0.0.apk`; no puede crear cuentas porque no pide el teléfono.
- **Firma:** hasta la 1.0.5 es la de desarrollo del equipo local. Desde la versión siguiente es la llave de JCB (E88), que vive fuera del repositorio; huella SHA-256 `6b054546824c4717ebe8c3167dc6f9f3528a3f0227d884c2ac0e4b0c070e90a4`. Quien tenga la 1.0.5 o una anterior deberá desinstalarla antes de instalar la nueva.
- **Para actualizarla:** en `jcb-conecta-app`, `flutter build apk --release --target-platform android-arm,android-arm64` y copiar `build/app/outputs/flutter-apk/app-release.apk` al servidor con el mismo nombre.

## Caché de la web (E51, corregido el 22/12/2026)
- **Problema:** `index.html` se entregaba sin `Cache-Control`. El navegador podía mostrar una copia guardada: la versión anterior después de publicar, o la pantalla «La página no existe» en un enlace creado después.
- **Corrección:** en `/etc/nginx/sites-available/conecta-peru.conf`, `location /` envía `Cache-Control: no-cache` y repite las cabeceras de seguridad, porque nginx no las hereda si el bloque agrega las suyas. Los archivos de `/assets/` siguen en caché un año: su nombre cambia en cada compilación. Copia anterior: `/root/conecta-peru.conf.2026-12-22-1612.bak`.
- **Verificado:** las páginas responden 200 con `no-cache` y las cabeceras de seguridad; sin cambios responden 304; `/up`, `/.env` (403) y la descarga de la app siguen igual.

## Diseño de marca
El diseño con la marca JCB (`docs/cambios/CAMBIOS_DISENO.md`) está en `main`. Incluye un panel temporal de diseño que solo se compila con `VITE_CONTROLES_DISENO=true`. `.env.production` queda fuera de git (`.gitignore`). Desde el 26/12/2026 el panel es definitivo, solo para administradores, y no usa ninguna variable (D-52).

## Pendientes
- SMTP: hasta configurarlo no llegan los avisos ni la recuperación de contraseña.
- Datos legales de JCB para los PDF (Q3).
- Notificaciones push: crear el proyecto de Firebase de JCB y cargar su cuenta de servicio (ver APP-7 en `docs/cambios/CAMBIOS_APP_7.md`).
- `/root/conecta-import` guarda el respaldo inicial (base y archivos). Se puede borrar cuando ya no haga falta.
