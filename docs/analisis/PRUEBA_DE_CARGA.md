# JCB CONECTA - Prueba de carga (26/12/2026)

Mide cuántas personas pueden usar la API (Node) y la web (Next.js) a la vez. Se hizo en un equipo de desarrollo, con una copia de la base; el servidor `licoria` no se tocó.

## Cómo se midió

- Las mismas imágenes y límites de memoria del servidor: API 512 MB, PostgreSQL 512 MB, web 384 MB. Procesador limitado a 1.5 núcleos para la API y 2 para la base. El servidor es compartido y su procesador es distinto: los tiempos son una referencia, no una promesa.
- Cada persona abre una pantalla, la lee de 3 a 7 segundos y pasa a otra. De cada 14 personas, 10 son compradores, 3 fabricantes y 1 de JCB.
- **Volumen de hoy:** los datos actuales más cuentas de prueba. **Volumen grande:** 3,000 órdenes, 6,000 cotizaciones, 1,500 productos, 200 compradores y 60 fabricantes.

## Resultados

Tiempo para abrir una pantalla, en segundos: mediana / 95 % de los casos.

| Personas a la vez | Volumen de hoy, comprador | Volumen grande, comprador | Volumen grande con índices (E77), comprador |
|---|---|---|---|
| 50 | - | 0.2 / 1.6 | 0.03 / 1.0 |
| 100 | 0.01 / 0.1 | 2.0 / 4.6 | 0.07 / 0.6 |
| 200 | - | 8.8 / 13.7 | 2.2 / 4.0 |
| 280 | 0.01 / 0.6 | sin medir | 5.5 / 11.0 |

- Navegando no hubo errores ni reinicios en ninguna ronda.
- **Registros simultáneos:** 100 cotizaciones a la vez en 1 s y 100 aceptaciones en 2.4 s, sin códigos repetidos ni saltos. La misma cotización aceptada 30 veces a la vez crea una sola orden.
- **Web:** unas 600 páginas por segundo; no es el límite.
- **Ingresos simultáneos:** fallan (E75 y E76).

## Estado de los hallazgos

E75, E76 y E77 se corrigieron y publicaron el 26/12/2026. E78 se corrigió ese mismo día y falta publicarlo. Con la API corregida, sobre el volumen grande:

| Ingresos a la vez | Antes | Después |
|---|---|---|
| 10 | Bien; otra persona esperaba hasta 2.7 s | Bien; otra persona espera hasta 0.05 s |
| 12, 20 y 60 | La API se congelaba | Todos ingresan; otra persona espera hasta 0.09 s |

Con 60 ingresos a la vez, el último entra a los 10 segundos. La navegación no se volvió a medir en condiciones comparables, porque el equipo estaba ocupado con otros programas; el procesador que usa cada consulta es igual al de la versión anterior. Los tiempos con índices de la tabla son de la primera medición.

### E78: listas por páginas

Un usuario a la vez, con el volumen grande. Tamaños antes de comprimir. «Antes» es la versión con E75 a E77 corregidos.

| Lista | Antes | Una página |
|---|---|---|
| Cotizaciones | 3,556 KB, 288 ms | 20 KB, 43 ms |
| Almacén, saldo | 3,146 KB, 496 ms | 21 KB, 215 ms |
| Almacén, Kardex | 3,146 KB, 547 ms | 78 KB, 183 ms |
| Recepción | 2,175 KB, 421 ms | 31 KB, 87 ms |
| Órdenes, tabla | 1,744 KB, 502 ms | 11 KB, 58 ms |
| Órdenes, tablero | 1,744 KB, 451 ms | 87 KB, 64 ms |
| ADVANCE CONTROL | 1,430 KB, 100 ms | 17 KB, 33 ms |
| Embalaje y envío | 1,424 KB, 437 ms | 21 KB, 112 ms |
| Compras y trading | 1,419 KB, 446 ms | 27 KB, 314 ms |
| Pagos al fabricante | 1,158 KB, 540 ms | 12 KB, 311 ms |
| Planificación | 739 KB, 388 ms | 31 KB, 68 ms |
| Catálogo y videos | 496 KB, 33 ms | 10 KB, 20 ms |
| Reportes | 708 KB, 465 ms | 1 KB, 453 ms |

Pagos, Trading y Reportes envían mucho menos, pero el servidor todavía calcula sobre todas las órdenes. No se repitió la prueba con muchas personas a la vez. El Centro de control no se cambió: 265 KB.

## Hallazgos

- **E75, crítico: la plataforma se congela si unas 10 o más personas ingresan a la vez.** El ingreso abre una transacción, que ocupa una de las 10 conexiones a la base, y dentro pide otra conexión (`datosUsuario` en `src/rutas/acceso.ts`). Si las 10 están en lo mismo, ninguna termina y nadie puede usar la API hasta reiniciarla. Con 10 ingresos funcionó; con 12, 20 y 60 se congeló. Con 70 conexiones no ocurre, lo que confirma la causa. El mismo defecto está, con menos riesgo, en cobros de membresías, contraofertas, casos, referidos y tareas automáticas, que leen la configuración u otros datos fuera de su transacción.
  - Corrección: usar siempre la conexión de la transacción, un tiempo máximo de espera por conexión y una prueba que impida repetirlo.
- **E76, alto: comprobar contraseñas detiene a los demás.** Cada ingreso ocupa cerca de 0.3 s el único hilo de la API. Con 10 ingresos a la vez, otra persona espera hasta 2.7 s; con 60, hasta 6 s.
  - Corrección: comprobar las contraseñas en hilos aparte, con las mismas claves guardadas.
- **E77, alto cuando crezcan los datos: faltan 133 índices.** MySQL crea un índice por cada relación entre tablas y PostgreSQL no; se perdieron en el cambio de base. El catálogo pasa de 350 a 7 milisegundos en la base al agregarlos.
  - Corrección: una migración que los crea.
- **E78, medio cuando crezcan los datos: las listas de JCB envían todos los registros.** Con el volumen grande, Cotizaciones pesa 3.5 MB, Almacén 3.1 MB, Recepción 2.1 MB y Órdenes 1.7 MB antes de comprimir. Después de E77 es lo que más limita.
  - Corrección: páginas en el servidor, con sus filtros. Cambian la API y la web; la app sigue recibiendo la lista completa (D-51).

## Qué no cubre

La red real, los archivos y videos pesados, los PDF, el envío de correos y WhatsApp, y el uso durante varias horas.
