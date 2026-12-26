# Cambio de tecnología: PostgreSQL, Node y Next.js

Fecha: 25 y 26/12/2026. Primera a séptima parte. **Sin publicar:** el servidor de desarrollo sigue con Laravel, MySQL y la web anterior.

## 1. Cómo queda
```
Navegador -> Web (Next.js, 3010) -> API (Node, 4000) -> PostgreSQL y Redis
                                        |
                                        +-> Laravel (8000): PDF y tareas programadas -> PostgreSQL
```
Las rutas, las respuestas y los permisos son los mismos. Decisiones D-40 a D-45.

Los documentos, fotos y videos están en una sola carpeta privada, que usan Laravel y Node. Los enlaces firmados de uno sirven en el otro.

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

**Van 256 de 263 rutas en Node.**

### Qué sigue en Laravel
- **Siete rutas de PDF:** cotización, estado de cuenta, documentos de la orden (incluye el packing list), carta de responsabilidad vacía y llena, formatos del registro y términos.
- **Tareas programadas:** vencer cotizaciones (cada hora), premios (00:10) y membresías (00:20). Las ejecuta solo Laravel, para que no corran dos veces.

La octava parte, sin empezar: pasar esos PDF y tareas, y retirar Laravel, MySQL, la web anterior y la app en Flutter.

## 3. Arrancar en local
1. `infra`: copiar `.env.example` a `.env`, poner una clave y ejecutar `docker compose up -d`.
2. `jcb-conecta-backend`: migrar en PostgreSQL y copiar los datos con `php artisan base:copiar-a-postgres` (con las variables de `infra/.env` cargadas). MySQL solo se lee.
3. Laravel con `DB_CONNECTION=pgsql` hacia el puerto 5442: `php artisan serve`.
4. `jcb-conecta-api`: copiar `.env.example` a `.env` (misma `APP_KEY` que Laravel), `npm install` y `npm run dev`.
5. `jcb-conecta-web`: copiar `.env.example` a `.env`, `npm install` y `npm run dev`. Abrir `http://localhost:3010`.

La API y la web también corren en contenedores: `docker compose --profile app up -d --build` en `infra`.

## 4. Pasar una ruta a Node
1. Si cambió el contrato: `php artisan api:exportar-contrato`.
2. Escribirla en `src/rutas` con su prueba en `pruebas/`.
3. `npm run preparar-pruebas` (la primera vez) y `npm test`.
4. `npm run comparar -- <Laravel> <Node>` con sesiones de cada rol: no debe quedar ninguna diferencia sin explicar.
5. Si la ruta guarda datos: agregarla a `herramientas/comparar-guardados.ts`, que repite los mismos guardados en dos copias de la base (`cmp_…`) y compara las respuestas y todas las tablas. Nunca se corre sobre la base de trabajo.

## 5. Errores corregidos
- **E62 (grave, en la web publicada):** Fabricantes, Evaluación de fabricantes y Compradores no abrían, porque la entrega anterior quitó sus llamadas a la API. Los datos no se afectaron. `npm run lint` ahora detecta este tipo de error.
- **E63:** un enlace de pago incompleto mostraba un mensaje en inglés.

### Encontrados en Laravel, sin corregir ahí
En Node no ocurren.
- **E64:** con PostgreSQL, un texto en un campo de número (por ejemplo la categoría) responde error 500 en vez de «no es válido». La versión publicada usa MySQL y no lo tiene.
- **E65:** invitar a un fabricante sin enviar el campo «rubro» responde error 500. La web siempre lo envía.
- **E66:** marcar como principal la dirección que ya lo era deja a la empresa sin dirección principal.

En Node se comporta igual que en Laravel, a la espera de aprobación:
- **E67:** si se quita un feriado, no se puede agregar otro en la misma fecha. Hay que restaurar el anterior desde la Papelera. El mensaje que aparece no lo explica.

### Diferencias a propósito
- Sin permiso, Node responde siempre 403. Laravel respondía 404 si el registro no existía, y así revelaba cuáles existen.
- Los documentos y videos se entregan con caché privada. Laravel los marcaba como públicos.
- El registro de una empresa se guarda completo o no se guarda. Dos envíos a la vez con el mismo RUC o RIF no crean dos empresas.
- Node calcula el dinero con decimales exactos. En dos casos difiere un centavo de Laravel: un precio sugerido de contraoferta (4.28 en vez de 4.27) y una publicidad en soles (260.79 en vez de 260.78).
- Si varios registros tienen la misma fecha y hora, pueden salir en otro orden: historial de la orden, planificación, estado de cuenta y papelera.
- Los enlaces que se copian (recomendar, pago) llevan la dirección de la web nueva.

## 6. Pruebas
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

**Sin probar:** llenar en el navegador los demás formularios de la tercera a la séptima parte (sus guardados se compararon directamente en la API), el envío real de correos y WhatsApp desde Node, y la carga con muchos usuarios.

## 7. Límites
- La web conserva sus pantallas en JavaScript; solo lo nuevo está en TypeScript.
- Las fechas se guardan en hora de Lima, como en Laravel. Pasarán a hora universal cuando se retire.
- Laravel no tiene contenedor propio, porque se va a retirar.

Capturas de la web nueva: `docs/capturas/cambio-tecnologia`.
