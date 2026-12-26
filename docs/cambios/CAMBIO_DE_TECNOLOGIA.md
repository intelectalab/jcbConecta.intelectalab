# Cambio de tecnología: PostgreSQL, Node y Next.js

Fecha: 25 y 26/12/2026. Primera a octava parte. **Publicado en el servidor de desarrollo el 26/12/2026** (`docs/DESPLIEGUE.md`).

## 1. Cómo queda
```
Navegador -> Web (Next.js, 3010) -> API (Node, 4000) -> PostgreSQL y Redis
```
La API ya no necesita Laravel para nada: ni para los PDF, ni para las tareas programadas, ni para crear la base.

Las rutas, las respuestas y los permisos son los mismos. Decisiones D-40 a D-48.

Los documentos, fotos y videos están en una sola carpeta privada (`ARCHIVOS_RUTA`). Es la misma que usaba Laravel, así que los enlaces ya entregados siguen sirviendo.

## 2. Estado por módulo

| Módulo | Web | API |
|---|---|---|
| Acceso, dos pasos, contraseña, ver como otro usuario | Next.js | Node |
| Menú, avisos y Mi cuenta | Next.js | Node |
| Registro, empresas, evaluación, productos y catálogo | Next.js | Node |
| Cotizaciones, órdenes, casos y carrito | Next.js | Node |
| Anticipos, pagos, membresías y trading | Next.js | Node |
| Almacén, envíos y exportación | Next.js | Node |
| Chat, WhatsApp, ayuda, comunicados y asistente | Next.js | Node |
| Paneles, reportes, equipo, configuración, referidos y papelera | Next.js | Node |
| Documentos en PDF y tareas programadas | Next.js | Node |

**Las 263 rutas están en Node.**

### Tareas programadas
Las corre la propia API, en hora de Lima: vencer cotizaciones (cada hora), premios (00:10), membresías y publicidad (00:20). Cada turno queda anotado en la tabla `tareas_hechas`, así que corre una sola vez aunque haya varios servidores. Si el servidor estuvo apagado a esa hora, corre al encenderse. Con `TAREAS=no` se apagan en un servidor.

**Importante al publicar:** apagar antes las tareas de Laravel, para que no corran las dos.

### Estructura de la base
Está en `jcb-conecta-api/base`, en archivos numerados. La API aplica al arrancar los que falten (o `npm run migrar`) y los anota en la tabla `estructura`. Si la base se creó con Laravel, la reconoce y solo agrega lo nuevo. Un cambio de estructura va siempre en un archivo nuevo.

### Qué falta
Retirar Laravel, MySQL y la web anterior cuando el sistema nuevo tenga unos días de uso. Siguen en el servidor, detenidos, para poder volver atrás.

## 3. Arrancar en local
1. `infra`: copiar `.env.example` a `.env`, poner una clave y ejecutar `docker compose up -d`.
2. `jcb-conecta-api`: copiar `.env.example` a `.env`, `npm install`, `npm run migrar` y `npm run dev`.
3. En una instalación nueva, `npm run crear-admin` crea el primer administrador con los datos `ADMIN_INICIAL_*` del `.env`.
4. `jcb-conecta-web`: copiar `.env.example` a `.env`, `npm install` y `npm run dev`. Abrir `http://localhost:3010`.

Para traer los datos de MySQL: en `jcb-conecta-backend`, migrar en PostgreSQL y ejecutar `php artisan base:copiar-a-postgres` con las variables de `infra/.env` cargadas, antes de arrancar la API. MySQL solo se lee. La `APP_KEY` de la API debe ser la misma que la de Laravel.

La API y la web también corren en contenedores: `docker compose --profile app up -d --build` en `infra`.

## 4. Agregar o cambiar una ruta
1. Declararla en `src/contrato.json`, con su permiso y nivel. La API no arranca si falta una ruta del contrato.
2. Escribirla en `src/rutas` con su prueba en `pruebas/`.
3. `npm run preparar-pruebas` (la primera vez y cuando cambie la estructura) y `npm test`.
4. Mientras exista Laravel: `npm run comparar -- <Laravel> <Node>` con sesiones de cada rol: no debe quedar ninguna diferencia sin explicar.
5. Si la ruta guarda datos: agregarla a `herramientas/comparar-guardados.ts`, que repite los mismos guardados en dos copias de la base (`cmp_…`) y compara las respuestas y todas las tablas. Nunca se corre sobre la base de trabajo.

## 5. Errores corregidos
- **E70, E71 y E72 (corregidos el 26/12/2026 en la API en Node):** salida con saldo pendiente y números de operación repetidos en membresías, publicidad y pagos al fabricante. Detalle en `docs/NOTAS_VERSION.md`.
- **E62 (grave, en la web publicada):** Fabricantes, Evaluación de fabricantes y Compradores no abrían, porque la entrega anterior quitó sus llamadas a la API. Los datos no se afectaron. `npm run lint` ahora detecta este tipo de error.
- **E63:** un enlace de pago incompleto mostraba un mensaje en inglés.

- **E64:** con PostgreSQL, un texto en un campo de número (por ejemplo la categoría) respondía error 500 en vez de «no es válido».
- **E65:** invitar a un fabricante sin enviar el campo «rubro» respondía error 500.
- **E66:** marcar como principal la dirección que ya lo era dejaba a la empresa sin dirección principal.
- **E67:** no se podía agregar un feriado en la fecha de uno quitado. Ahora vuelve con la nueva descripción.

E64 a E67 están corregidos en Laravel y en Node. E62, E63, E65, E66 y E67 se publicaron en el servidor de desarrollo el 26/12/2026 (E64 no ocurre con MySQL).

- **E68:** en Laravel, la factura comercial no mostraba el RIF del comprador, aunque estuviera registrado. Corregido.

### Encontrado, por aprobar
- **E69:** en Laravel, la guía de remisión siempre dice «Punto de partida: Gamarra, Lima», aunque el taller tenga otra dirección. En Node, JCB y el fabricante ven la dirección registrada; el comprador sigue viendo «Gamarra, Lima», porque la dirección del taller está protegida.

### Diferencias a propósito
- Los PDF tienen los mismos datos y textos, con otra letra y márgenes algo distintos.
- Sin permiso, Node responde siempre 403. Laravel respondía 404 si el registro no existía, y así revelaba cuáles existen.
- Los documentos y videos se entregan con caché privada. Laravel los marcaba como públicos.
- El registro de una empresa se guarda completo o no se guarda. Dos envíos a la vez con el mismo RUC o RIF no crean dos empresas.
- Node calcula el dinero con decimales exactos. En dos casos difiere un centavo de Laravel: un precio sugerido de contraoferta (4.28 en vez de 4.27) y una publicidad en soles (260.79 en vez de 260.78).
- Si varios registros tienen la misma fecha y hora, pueden salir en otro orden: historial de la orden, planificación, estado de cuenta y papelera.
- Los enlaces que se copian (recomendar, pago) llevan la dirección de la web nueva.

## 6. Pruebas
- **Octava parte:**
  - API en Node: 101 de 101 pruebas.
  - Laravel, con las correcciones: 170 de 170 en MySQL y 170 de 170 en PostgreSQL.
  - PDF: 191 solicitudes comparadas con Laravel (77 dieron PDF). Mismos estados, nombres de archivo y textos, salvo el RIF de la factura (E68) y un encabezado sobrante de la carta, que ya se quitó. Cuatro formatos salían en dos hojas y se ajustaron a una.
  - Instalación nueva: base vacía, primer administrador, arranque y tareas. Las tablas quedan iguales a las que crea Laravel.
  - Imagen de la API construida con la carpeta `base`.
  - Web: 51 pantallas de administrador y comprador sin errores. En el navegador se probó descargar los PDF de la orden, la cotización, el estado de cuenta y el consolidado; pedir, responder y contraofertar una cotización; agregar al carrito; escribir en el chat; agregar un usuario; y agregar, quitar y volver a agregar un feriado.
- **Laravel:** 170 de 170 en PostgreSQL y 170 de 170 en MySQL.
- **Copia de datos:** todas las filas iguales, comparadas una por una.
- **MySQL frente a PostgreSQL:** 608 consultas iguales.
- **API en Node, tercera a séptima parte:** 93 de 93 pruebas, incluidas las anteriores.
  - Consultas con cuatro roles: 705 de 736 iguales. Las otras 31 son el 403 ya explicado (25), la dirección de la web en un enlace (2) y el registro de actividad que la propia comparación movía (4).
  - Guardados repetidos en Laravel y en Node (82 tablas comparadas en cada grupo):

| Grupo | Respuestas iguales | Tablas iguales |
|---|---|---|
| Cotizaciones, órdenes y casos | 245 de 258 | 82 de 82 |
| Anticipos, pagos, membresías y trading | 278 de 284 | 80 de 82 |
| Almacén, envíos y exportación | 166 de 166 | 82 de 82 |
| Chat, WhatsApp y asistente | 243 de 243 | 81 de 82 |
| Paneles, equipo, configuración y papelera | 294 de 301 | 82 de 82 |

  Lo distinto se revisó: son las diferencias a propósito de la sección 5, el número de fila en dos tablas (y su mención en la bitácora), un plan de fabricante sin límite de cotizaciones y un año mal escrito en Feriados, donde Node muestra el año actual.
- **Web, tercera a séptima parte:** las 80 pantallas de los cuatro roles abren sin errores, igual que el detalle de tres órdenes y dos casos. Se probó en el navegador agregar y quitar un feriado.
- **API en Node, segunda parte:** 55 de 55 pruebas. Consultas con cuatro roles: 589 de 608 iguales; las otras 19 son el 403 en lugar de 404 ya explicado. Guardados repetidos en Laravel y en Node: 203 de 204 respuestas y 80 de 82 tablas iguales. Lo distinto: el 403 ya explicado, el número de fila de los puntajes y quién modificó una dirección. El filtro de contacto dio lo mismo en 118 frases, y la duración, en todos los videos MP4 y WebM probados.
- **Web, segunda parte:** las 80 pantallas abren sin errores. Se probó en el navegador subir un producto con fotos y video, publicarlo, verlo como comprador y registrar una empresa.
- **API en Node, primera parte:** 27 de 27 pruebas. Laravel frente a Node con cuatro roles: 642 de 644 consultas iguales; las otras dos son el registro de actividad y un contador de visitas, que la propia comparación movía.
- **Web:** las 80 pantallas de los cuatro roles muestran lo mismo que en la web anterior, sin errores; las de administrador, comprador y fabricante también caben en 360 px. Se probó el ingreso, el detalle de una orden, volver, salir y ver como otro usuario, también en contenedores.

**Sin probar:** llenar en el navegador el resto de formularios, entre ellos pagos, almacén, membresías y la carta del registro (sus guardados se compararon directamente en la API), el envío real de correos y WhatsApp desde Node, y la carga con muchos usuarios.

## 7. Límites
- La web conserva sus pantallas en JavaScript; solo lo nuevo está en TypeScript.
- Las fechas se guardan en hora de Lima, como en Laravel. Pasar a hora universal espera a que Laravel se retire.
- Laravel no tiene contenedor propio, porque se va a retirar.

Capturas de la web nueva: `docs/capturas/cambio-tecnologia`.
