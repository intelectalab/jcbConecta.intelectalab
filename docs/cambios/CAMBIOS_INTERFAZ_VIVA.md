# Interfaz viva: la demostración de Máximo en la plataforma

Fecha: 29/12/2026. Error E101 y decisiones D-56 a D-61. **Publicado en el servidor el 29/12/2026** (`docs/DESPLIEGUE.md`), salvo D-61, que aún no se publica.

La gerencia validó `CONECTA-PERU-demostracion.html`. Aquí está qué quedó en la plataforma, qué es distinto a propósito y qué falta decidir.

## 1. Primera parte

| Pantalla | Qué cambió | Captura |
|---|---|---|
| Mis productos | Tarjetas; precio, tallas y stock se editan en la ficha | 01 a 03 |
| Catálogo | Fotos grandes y «Arma tu pedido» con regla y tallas | 04 |
| Cotizaciones | Tarjetas, consejos, negociar, comparar y ajustar precios | 05 y 06 |
| Órdenes e inicio | Recorrido, de quién es el turno y portada por rol | - |
| Moderación | Galería | 08 |

## 2. Segunda parte

| Pantalla | Qué cambió | Captura |
|---|---|---|
| Mis anticipos | Lo que toca pagar, arriba. Cada pago con sus tres pasos. Al registrar, barra de lo que quedaría y vista previa del comprobante | 09 |
| ADVANCE CONTROL | Lista y revisión al lado: comprobante, tres revisiones y un solo botón para habilitar | 10 |
| Mis pagos y saldos | Lo cobrado y lo que falta, con una barra por orden | 11 |
| Pagos y registro económico | Barra por orden: pagado, solicitado, lo que se puede solicitar y lo que aún no | 12 |
| Muestras | Pasos con fecha y revisión de tela, costuras, medidas y color | 13 |
| Chat protegido | Producto y estado arriba, frases rápidas y aviso antes de enviar un dato de contacto | 14 |
| Chat, revisión | Lo que se escribió junto a lo que recibiría la otra parte | 15 |
| Reclamos | Turno, días hábiles que quedan, unidades afectadas, propuesta del fabricante y decisión de JCB | 16 y 17 |
| Recepción | Contar, revisar y guardar, con botones de 48 px | - |
| Almacén | Mapa con lo que hay en cada ubicación y si ya puede salir | 18 |
| Exportación | Los pedidos se tocan para armar el envío; botón que dice a qué tramo avanza | 19 |
| Seguimiento | Una frase dice dónde está y qué significa, con el recorrido | 20 |
| Mi verificación | Anillo con el avance del expediente | 21 |
| Crear cuenta | Dos caminos, «Comprar en Gamarra» y «Vender a Venezuela», y los pasos con su nombre | 22 |

Las capturas están en `docs/capturas/interfaz-viva`.

### Tarjetas para todos (D-60)

Las listas de los tres roles van en tarjetas. La pieza común es `components/common/Tabla.jsx`: el primer dato es el título, el estado va arriba a la derecha y las acciones, abajo. Con `tabular` sigue siendo una tabla: solo en el estado de cuenta y el detalle del Kardex.

### Tarjetas grandes con imagen (D-61)

Las tarjetas de D-60 seguían pareciendo fichas de sistema. Ahora siguen el modelo de «Mis productos» de la demostración: imagen grande con el estado encima, nombre, dato principal en grande, una frase que dice qué pasa y botones con texto. Capturas 09, 11 a 13 y 23 a 26.

| Pantallas | Qué se ve primero |
|---|---|
| Cotizaciones y órdenes | El monto y qué pasa ahora |
| Muestras y Mis anticipos | Los pasos, sin cortarse |
| Pagos al fabricante y Mis pagos | Lo que falta, o lo cobrado si ya está pagado. Una orden cancelada lo dice y no muestra la barra |
| Compras y trading | Lo que gana JCB y el paso que sigue |
| Embalaje y envío | La ciudad de destino y dónde está el paquete |
| Almacén (saldo y Kardex) | Las unidades guardadas |
| Compradores, fabricantes, clientes y proveedores | Un icono con el color de su rol y si ya puede comprar o vender |
| Evaluación de fabricantes | Tarjetas en lugar de la tabla; en el celular, el expediente se abre arriba |
| Membresías, publicidad y referidos | El monto o los puntos |

Los datos vacíos ya no se muestran. En el Centro de control, «Red de fabricantes» pasa de tabla a lista. La API agrega la foto del producto en los envíos y, en trading, también el producto y la cantidad.

## 3. API

- Migración `0007_interfaz_viva.sql`: la nota de la muestra y, en los reclamos, la solución preferida, la propuesta y la solución.
- Rutas nuevas: `POST /casos/{id}/proponer` y `POST /chat/revisar`.
- `habilitar` en los anticipos confirma y vincula en una sola transacción. La bitácora guarda los dos pasos. Quien verificó no habilita, salvo el Administrador, y queda señalado.
- Los avisos del chat abren la conversación, y los de anticipos y muestras, su registro.
- Los campos que ya existían siguen iguales: la app instalada funciona sin cambios.

## 4. Distinto a la demostración, a propósito

| Demostración | Plataforma | Por qué |
|---|---|---|
| El fabricante se registra con invitación y el comprador presenta documentos | No | D-54 y D-55 |
| Un solo paso para pagar al fabricante | Se solicita, otra persona aprueba y se registra | P-47 |
| El comprador registra el pago del saldo | Lo registra Finanzas y lo confirma otra persona | D-34 |
| La entrega se marca desde el mapa | El mapa lleva a la ficha de envío | P-20 |
| Una ubicación guarda un pedido | Puede guardar varios; la casilla dice cuántos | Así trabaja el almacén hoy |

## 5. Fuera de alcance: depende de JCB

- **Compensar al comprador por un reclamo** (saldo a favor, menos en la orden o devolución). Hoy «Descontar su valor» solo propone el ajuste al fabricante; la pantalla lo dice y pide explicarle al comprador cómo se le compensa.
- **Catálogo de medios de pago**: falta que JCB confirme cuáles acepta y los datos de cada cuenta.

## 6. Pruebas

De la primera entrega (las de D-61 están en `docs/NOTAS_VERSION.md`):

- 159 pruebas de la API aprobadas. Tipos, lint y compilación de la web sin errores.
- En una copia de la base, 48 pantallas de los tres roles a 1280 y a 360 px, sobre la versión compilada: sin errores de consola, respuestas fallidas ni contenido cortado.
- Acciones hechas en el navegador: proponer y cerrar un reclamo con descuento, aprobar una muestra, aviso del chat, recibir con dos unidades menos, armar un envío y avanzar un viaje. También verificar y habilitar un anticipo; registrarlo con su comprobante se hizo por la API.
- **No se probó:** la app instalada contra esta versión, ni un celular real.

## 7. Al publicar

La API y la web se publican juntas. La API aplica la migración 0007 al arrancar; solo agrega columnas.
