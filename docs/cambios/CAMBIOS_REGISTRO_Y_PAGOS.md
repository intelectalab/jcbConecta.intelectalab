# Registro de empresas y pagos seguros

Fecha: 25/12/2026. Origen: la lista de datos y documentos que pidió JCB para crear una empresa, y la revisión de la documentación del 24/12. Publicado en el servidor de desarrollo el 25/12/2026, con la app 1.0.2.

## 1. Registro de empresas (D-32)

| Lo que pidió JCB | Comprador | Fabricante |
|---|---|---|
| DNI, nombres, apellidos, teléfono, correo, país, cargo | Obligatorio | Obligatorio |
| RUC (RIF en Venezuela), razón social, dirección | Obligatorio | Obligatorio |
| Rubro | Opcional | Opcional |
| Ficha RUC | Registro mercantil / RIF, obligatorio | Obligatorio |
| Documento del representante | Obligatorio | Obligatorio |
| Foto del local o fábrica | Opcional | Obligatorio |
| Cuenta bancaria | No se pide: JCB no le paga | Obligatorio |
| Cuenta de detracciones | No aplica | Obligatorio, o marcar «Mi empresa no tiene cuenta de detracciones» |
| Carta de responsabilidad de servicios | Obligatorio | Obligatorio |
| Términos y condiciones en archivo | Se abre el PDF antes de aceptar | Se abre el PDF antes de aceptar |

- El documento depende del país: DNI, carné de extranjería o pasaporte en Perú; cédula o pasaporte en Venezuela.
- La carta se descarga con los datos ya escritos, solo para firmar.
- Se aceptan por separado los términos, el uso de datos personales y la veracidad de lo declarado. Se guarda la fecha y la versión.
- **Los fabricantes solo se registran con la invitación de JCB.** Sin ella, la pantalla lo explica y no deja continuar.
- El enlace para crear la primera contraseña vale 72 horas (D-33). El de «Olvidé mi contraseña» sigue valiendo 60 minutos.

## 2. Pagos y otros errores corregidos

| Error | Qué pasaba | Cómo queda |
|---|---|---|
| E52 | Un anticipo podía habilitar dos órdenes, o reembolsarse cuando ya estaba vinculado, si dos personas actuaban a la vez | Cada acción bloquea el anticipo y la orden: la segunda recibe un aviso y no se aplica |
| E53 | Se podía pagar al fabricante más de lo que el comprador había pagado | El tope es lo cobrado por la orden |
| E54 | Se podía pagar al fabricante sin términos aceptados o sin la orden de compra nacional (modalidad B) | Se exigen ambos y la pantalla dice qué falta |
| E55 | El saldo de la orden no descontaba lo pagado de más en el anticipo y se registraba sin monto | El saldo es el total menos lo ya cobrado. Se escribe el monto recibido, que debe cubrirlo |
| E56 | Un anticipo se registraba sin comprobante o con una operación repetida, y la misma persona lo verificaba y confirmaba | El comprobante es obligatorio y cada número de operación se usa una sola vez, aunque cambien los espacios o signos. Finanzas verifica y otra persona con nivel «Aprobar» confirma, vincula o reembolsa; se ve quién hizo cada paso |
| E57 | La mercadería podía salir y entregarse con saldo pendiente | Se bloquea en el envío propio y en el consolidado |
| E58 | Se aprobaba a una empresa sin verificar sus documentos obligatorios | No se aprueba hasta verificarlos. No afecta a quien se registró antes de que se pidieran |
| E59 | El filtro del chat dejaba pasar teléfonos y correos disfrazados | Detecta números en palabras, separados o con letras, «arroba» y «punto», redes y enlaces |
| E60 | Un anticipo aplicado y luego cerrado dejaba de contar como pagado | Sigue contando |
| E61 | Las solicitudes de cotización y las muestras no enviaban correo | Envían aviso y correo, y el enlace abre el registro |

**Nuevo estado «Observado»:** JCB pide corregir un pago con un motivo que el comprador lee. Su número de operación queda libre para registrarlo de nuevo.

## 3. Límites
- **Los términos y las cartas son textos preliminares: JCB debe validarlos con su asesor legal.** Si JCB ya tiene su archivo de términos, reemplaza a este.
- El Administrador puede hacer solo todos los pasos de un pago. Queda señalado en la bitácora.
- El pago del saldo lo registra una sola persona; todavía no tiene doble control.
- El chat también retiene números largos legítimos, como un RUC o un lote de 8 cifras o más. JCB los libera en «Chat · revisión».
- La app 1.0.1 ya no puede crear cuentas: hay que instalar la 1.0.2 desde el mismo enlace.
- El comprador registrado antes no tiene datos personales separados; se muestran solo si existen.

## 4. Al publicar (hecho en el servidor de desarrollo; repetir en producción)
1. Respaldar la base y ejecutar la migración `2026_12_28_100000_pagos_seguros_y_registro_de_empresas` (o el SQL, cambio 022).
2. Ejecutar `php artisan pagos:repetidos`: lista los números de operación que ya estaban repetidos, para revisarlos a mano. No cambia nada.
3. Revisar en «Equipo y permisos» quién tiene «Aprobar» en ADVANCE CONTROL. Finanzas pasa a «Editar» y Compras a «Ver».
4. Compilar y publicar la versión nueva de la app.

## 5. Archivos
- **Backend:** `AnticipoService`, `PagoFabricanteService`, `OrdenService`, `EnvioService`, `ExportacionService`, `RegistroService`, `EmpresaService`, `FiltroContactoService`, `AccesoService`, `CotizacionService`, `MuestraService`; modelos `Anticipo` y `Orden`; `app/Support/Operacion.php`; comando `pagos:repetidos`; `pdf/carta_responsabilidad` y `pdf/terminos`.
- **Web:** `Registro.jsx`, `useRegistro.js`, `CuentaBancaria.jsx`, `DatosPersona.jsx`, `AdvanceControl.jsx`, `TablaAnticipos.jsx`, `ModalRegistrarAnticipo.jsx`, `ModalesOrden.jsx`, `PagosFabricante.jsx`, `Compradores.jsx`, `EvaluacionFabricantes.jsx`; autoayuda.
- **App:** registro del comprador, comprobante obligatorio, estado «Observado», enlaces de los avisos y autoayuda.

## 6. Capturas (`docs/capturas/registro-y-pagos`)
`01` a `08` registro · `10`, `11` y `17` revisión de la empresa · `12` a `16` anticipo · `18` y `19` pagos al fabricante · `20` y `21` saldo · `22` registro en la app.

## 7. Pruebas
- **Backend:** 158 de 158 (14 nuevas), más 26 frases de ejemplo para el filtro del chat.
- **App:** 72 de 72, sin avisos del analizador. En el emulador, contra el servidor: ingreso, aviso al fabricante y datos personales. Sin probar en un celular ni con sesión iniciada.
- **Web:** compilación correcta. En el navegador: registro completo de comprador y de fabricante invitado, número de operación repetido, verificación por Finanzas, corrección pedida al comprador, documentos y formularios de pago, sin errores en la consola.
- **Base de datos:** la migración se aplicó, se revirtió y se volvió a aplicar. El SQL de Workbench se ejecutó dos veces y deja los mismos datos que la migración.
