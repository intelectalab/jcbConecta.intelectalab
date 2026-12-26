# Pedidos de la reunión del 22/12/2026 · V1 a V4

Fecha: 23/12/2026. Origen: dos reuniones de revisión grabadas (10:01 y 11:10) y los documentos de ejemplo del cliente.

## 1. Qué se cambió

| N.° | Pedido | Qué se hizo |
|---|---|---|
| V1 | Que el registro dé confianza y JCB lo valide a mano | Teléfono obligatorio, RUC de 11 dígitos validado y cargo del contacto. El fabricante adjunta la foto de su fábrica, taller o tienda y la carta de responsabilidad firmada (con modelo para descargar). Opcionales: cuenta bancaria, cuenta de detracciones, constancias, registro de marca y logo. JCB ve el contacto y la cuenta en «Evaluación de fabricantes» y la cuenta en «Pagos y registro económico». |
| V2 | Ficha del producto más clara; la tabla de tallas se veía «muy seca» | Cada sección tiene su título en una banda. El stock se ve por color y talla: verde, ámbar (menos que el pedido mínimo) o rojo (agotado), con el total por color. Los precios por volumen son tarjetas y se resalta la que corresponde a la cantidad. El comprador ve el total estimado al escribir la cantidad. La galería tiene flechas y contador. |
| V3 | Reclamos y tickets con más datos | Casos: sobre qué es, prioridad y unidades afectadas, con filtro por prioridad. JCB también abre reclamos desde «Reclamos y casos». Tickets: área, prioridad y orden relacionada, con filtros. |
| V4 | Saber quién hizo qué en una orden | La pestaña «Auditoría», que solo veía JCB, pasa a «Historial». La ven las tres partes, sin montos ni acciones internas de otra parte. JCB conserva debajo la bitácora con cada usuario, que ahora incluye los casos. |

Decisiones: D-26, D-27 y D-28 en `docs/analisis/ANALISIS_FASE2.md`.

## 2. Lo que se tomó de los documentos de ejemplo
- **Carta de responsabilidad de productos y marcas:** el modelo cubre los mismos temas (productos originales y lícitos, marcas autorizadas, documentos vigentes, indemnidad) y agrega los compromisos de stock, cantidad y plazo que se pidieron en la reunión. **Es un modelo preliminar: JCB debe validarlo con su asesor legal.**
- **Constancias bancarias:** de ahí salen banco, titular, número, CCI, moneda y la cuenta de detracciones del Banco de la Nación.
- **Registro de marca (Indecopi) y logo:** tipos de documento opcionales.
- **Términos y condiciones para vendedores:** son de otra empresa y no se copiaron. Sirven de guía para los de JCB (ver pendientes).

Los documentos de ejemplo tienen datos de otra empresa: no están en el repositorio.

## 3. Archivos

### Backend
- `database/migrations/2026_12_26_100000_registro_reclamos_y_tickets_v1_v3.php`.
- Registro y empresa: `RegistroController` (reglas de teléfono y cuenta, `carta()`), `RegistroService`, `MiEmpresaController`, `EvaluacionController`, `CompradorController`, `PagoFabricanteController`; `Fabricante` (oculta la cuenta al serializarse) y `Comprador`.
- `resources/views/pdf/carta_responsabilidad.blade.php`; ruta pública `registro.carta`.
- Casos y tickets: `Caso`, `Ticket`, `CasoController`, `CasoService`, `SoporteController`, `SoporteService`.
- `ExpedienteService`: `historial()` y bitácora con los casos.
- Pruebas: `EmpresasTest` (2 nuevas), `ControlInternoPostventaTest` (1 nueva), y casos nuevos en `PanelesRedTest`, `PagosTradingTest` y `CatalogoTest`.

### Web
- Registro: `views/auth/Registro.jsx`, `hooks/useRegistro.js`, `services/registro.js`.
- Cuenta bancaria: `components/empresas/CuentaBancaria.jsx`, `utils/cuentaBancaria.js`, `DatosEmpresa.jsx`, `EvaluacionFabricantes.jsx`, `PagosFabricante.jsx`, `Compradores.jsx`.
- Ficha: `components/catalogo/SeccionesFicha.jsx`, `FichaProducto.jsx`, `SolicitarCotizacion.jsx`, `utils/escalas.js`.
- Casos y tickets: `ModalNuevoCaso.jsx`, `DetalleCaso.jsx`, `Casos.jsx`, `Ayuda.jsx`, `utils/estados.js`.
- Historial: `components/ordenes/expediente/Historial.jsx`, `Auditoria.jsx`, `ExpedienteOrden.jsx`.
- Autoayuda de órdenes, casos, ayuda y evaluación.

### App Android
- `lib/widgets/cuenta_bancaria.dart`, registro, Mi cuenta, casos, tickets y pestaña «Historial» de la orden. La ficha del producto de la app no cambió: ya tenía sus secciones separadas.

### Base de datos
- SQL de Workbench: cambio 020. Documentación de la base: sección 28.

## 4. Capturas (`docs/capturas/reunion-22-12`)
1. `01-registro-datos.jpg`: datos de la empresa con validaciones y cuenta bancaria.
2. `02-registro-documentos.jpg`: documentos y modelo de la carta.
3. `03-evaluacion.jpg`: contacto y cuenta para JCB.
4. `04-ficha-producto.jpg` y `05-ficha-cotizacion.jpg`: ficha del producto y total estimado.
5. `06-nuevo-caso.jpg`: reclamo abierto por JCB.
6. `07-historial.jpg`: historial que ve el comprador.
7. `08-tickets.jpg`: tickets con área, prioridad y orden.
8. `09-carta-responsabilidad.pdf`: modelo de la carta.

Las capturas 01 y 02 son anteriores a agregar la cuenta de detracciones, su constancia y el logo.

## 5. Pruebas
- **Backend:** 141 de 141.
- **Web:** `npm run build` correcto y `npm run lint` sin advertencias nuevas. En el navegador: registro completo de un fabricante, evaluación, ficha y cálculo por cantidad, reclamo de JCB, historial, ticket y cambio de cuenta. Se comprobó que la cuenta bancaria no aparece en lo que recibe un comprador. Sin errores en la consola. Los datos de prueba se borraron.
- **App:** `flutter analyze` sin observaciones y `flutter test` 72 de 72. En el emulador se revisó el registro del fabricante hasta el paso de documentos, contra el servidor, y la instalación sobre la versión anterior. No se revisó en un celular ni las pantallas con sesión.
- **Script de Workbench:** corrido dos veces sobre una base vacía, da lo mismo: 38 migraciones y 14 tipos de documento, con el mismo esquema que las migraciones (solo cambia el orden de un índice).

## 6. Pendiente
- **De JCB:** validar la carta de responsabilidad y entregar sus propios términos y condiciones para fabricantes y compradores. Los de ejemplo dan 7 días para devolver; el sistema usa las horas configuradas en «Configuración».
- **Siguen de la misma reunión:** V7 (carrito), V9 (impuestos) y V10 (pago fuera de la app) están en `CAMBIOS_PENDIENTES_REUNION.md`. V5, V6 y V8 están en `CAMBIOS_REUNION_22_12_V5_V8.md`.
