# Pendientes de la reunión del 22/12: carrito, impuestos y enlace de pago

Fecha: 25/12/2026. Completa los pedidos V7, V9 y V10 de la reunión y agrega el doble control del saldo. Publicado en el servidor de desarrollo el 25/12/2026, con la app 1.0.3.

## 1. Qué cambia

| Pedido | Qué hace | Decisión |
|---|---|---|
| V7. Carrito | El comprador reúne productos y pide todas las cotizaciones de una vez, una por producto. Salen todas o ninguna | D-35 |
| V9. Impuestos | Estimado por país al aceptar una cotización y en la orden, con las tasas que JCB defina en Configuración | D-36 |
| V10. Pago de la membresía | Enlace de un solo uso para que otra persona pague y suba el voucher sin ingresar | D-37 |
| Saldo de la orden | Lo registra una persona y lo confirma otra, o lo devuelve con un motivo | D-34 |
| Interfaz | Los nombres abren su detalle en una ventana y se indica a quién le toca el siguiente paso | D-38 |

La app 1.0.3 incluye el carrito, los impuestos estimados y el estado «Por confirmar» del saldo. El enlace de pago y las ventanas de detalle están solo en la web.

## 2. Límites
- **Las tasas de impuestos están vacías.** JCB debe definirlas con su contador y su agente de aduana. El 10 % de las capturas es un ejemplo.
- El estimado usa el flete y el seguro referenciales de Configuración, no los reales del embarque.
- El enlace de pago se copia y se envía a mano: falta configurar el correo (SMTP). El pago es por transferencia; no hay pasarela de tarjeta.
- La página de pago solo muestra la cuenta de JCB si se configura `PAGO_INSTRUCCIONES` en el servidor.
- Para confirmar un saldo hace falta un usuario con «Aprobar» en ADVANCE CONTROL distinto de quien lo registró. El Administrador puede hacer ambos pasos.
- Un producto cotizado por tallas y colores se cambia volviendo a agregarlo desde su ficha.

## 3. Al publicar (en el servidor de desarrollo falta el paso 2; repetir todo en producción)
1. Respaldar la base y ejecutar la migración `2026_12_29_100000_carrito_impuestos_enlace_de_pago_y_saldo` (o el SQL, cambio 023). Los saldos ya pagados siguen confirmados.
2. Crear un usuario de Gerencia, o decidir quién confirma los saldos.
3. Compilar y publicar la web y la app 1.0.3.

## 4. Archivos
- **Backend:** `CarritoService`, `TributoService`, `EnlacePagoService`, `OrdenService`, `ExpedienteService`, `CotizacionService`; controladores `Carrito`, `Tributo`, `EnlacePago` y `Empresa`; `PendientesReunionTest`.
- **Web:** `Carrito.jsx`, `PagarMembresia.jsx`, `TarjetaImpuestos.jsx`, `EstimadoImpuestos.jsx`, `ModalEnlacePago.jsx`, `SaldosPorConfirmar.jsx`, `components/vida`; autoayuda.
- **App:** `pantallas/cotizaciones/carrito.dart`, `widgets/impuestos.dart`, ficha, cotización por tallas y orden.

## 5. Capturas (`docs/capturas/pendientes-reunion`)
`01` a `03` carrito · `04` a `06` impuestos · `07` a `11` enlace de pago · `12` y `13` saldo · `14` y `15` ventanas y turno · `16` a `19` app.

## 6. Pruebas
- **Backend:** 170 de 170 (12 nuevas).
- **App:** 75 de 75 (3 nuevas), sin avisos del analizador. En el emulador con sesión de comprador: agregar desde la ficha, enviar dos cotizaciones y ver el saldo y los impuestos de una orden. Sin probar en un celular real.
- **Web:** compilación correcta. En el navegador, con una copia de los datos locales: los cinco cambios, y el ancho de celular en las pantallas nuevas y en las del fabricante.
- **Base de datos:** la migración se aplicó, se revirtió y se volvió a aplicar. El SQL de Workbench se ejecutó dos veces y deja el mismo esquema y datos que la migración.
