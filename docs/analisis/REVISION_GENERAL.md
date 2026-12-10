# Revisión general · Fase 1 (E0 a E6)

Fecha: 07/12/2026.

La revisión cubrió cinco frentes:
- seguridad y permisos de la API;
- cumplimiento de las reglas obligatorias 1 a 9;
- arquitectura del frontend;
- cobertura del análisis aprobado;
- coherencia de los indicadores.

Revisé cada hallazgo contra el código. Según la forma de trabajo, cada uno se informa con código y se corrige después de la aprobación.

**Estado (07/12/2026): E7 a E35 corregidos.** Para Q4 se aplicó la propuesta. El detalle está en `docs/cambios/CAMBIOS_REVISION.md`. Los códigos siguen la numeración anterior (E1 a E6 ya usados).

Severidad:
- **Alta**: fuga de datos, riesgo de seguridad o error que duplica operaciones.
- **Media**: regla incumplida o función rota en un caso real.
- **Baja**: robustez, consistencia o detalle.

## Alta

| Código | Dónde | Qué pasa | Qué ve el usuario |
|---|---|---|---|
| **E7** | `ExpedienteService.php:70-71` | El expediente entrega al fabricante el anticipo del comprador: monto, % sobre el total y referencia bancaria. | El fabricante puede calcular el total del comprador y la comisión o margen de JCB, y ve la referencia de la transferencia. Incumple P-34. |
| **E8** | `CotizacionService::previaModalidades` y `CotizacionController::fila/show` | Al aceptar, el comprador recibe para la modalidad B el valor del fabricante y el margen de JCB. En la cotización ve el precio del fabricante aunque la orden sea B. | En la ventana "Aceptar" ve el margen de JCB en B. El expediente y la proforma sí lo ocultan, así que el sistema es incoherente. Ver la pregunta Q4. |
| **E9** | `components/common/Boton.jsx:17-18` | Cuando la pantalla pasa `disabled`, ese valor pisa al de `cargando`, y el botón queda activo mientras guarda. | Un doble clic duplica productos, cotizaciones (y gasta el cupo del plan), mensajes del chat, incidencias, calificaciones, el pago del saldo, etc. |
| **E10** | `routes/api.php:48`, `AuthController` | El límite de intentos de ingreso es por correo e IP (5 por minuto). No hay límite por IP ni bloqueo creciente. | Desde una IP se puede probar una contraseña común contra muchos correos, o insistir sobre un correo cambiando de IP. |
| **E11** | `auth/dos-pasos`, `DosPasosService` | El código de dos pasos solo tiene el límite general de 10 por minuto por IP. No hay contador por usuario, y un código ya usado se acepta otra vez dentro de su ventana. | Con la contraseña de un usuario interno, el segundo factor se puede adivinar con tiempo y varias IP. |

## Media

| Código | Dónde | Qué pasa | Qué ve el usuario |
|---|---|---|---|
| **E12** | `AnticipoService::ejecutar` (vincular) | Se vincula un anticipo de cualquier monto. | Un anticipo de US$ 1 confirmado por error inicia la producción y habilita los pagos al fabricante. |
| **E13** | `ProductoService` (crear, actualizar), `MuestraService` (guía) | El filtro de datos de contacto no revisa nombre, composición, cuidado, tallas, colores ni la guía de la muestra. Un producto publicado se actualiza sin moderación (P-30). | Un fabricante puede publicar "WhatsApp 999…" en la ficha y el comprador lo ve. |
| **E14** | `PanelService::red` y `IndicadoresService::capacidad` | La carga de capacidad se calcula de dos formas: etapas 0 a 5 en el Centro de control y 1 a 4 en Planificación. | Para el mismo fabricante, el Centro de control y Planificación muestran porcentajes distintos (regla 5). |
| **E15** | `bootstrap/app.php` | Solo se traducen los errores 401, 403 y 404. | Un error 500 muestra "Server Error". Una foto con el enlace firmado vencido (60 min) muestra "Invalid signature.". Un 405 sale en inglés (regla 2). |
| **E16** | `hooks/useChat.js:28` y `Chat.jsx:29` | Los errores al enviar un mensaje no se muestran. | Si la API responde con error, el mensaje no sale y no aparece ningún aviso. |
| **E17** | `BuscadorGlobal.jsx`, `BusquedaService` | La búsqueda global no incluye órdenes ni cotizaciones (1.7). La ficha que abre desde la búsqueda no permite cotizar ni guardar en favoritos. | Buscar "OC-2612" o "CT-0001" no da resultados. Desde la búsqueda no se puede cotizar. |
| **E18** | `TarjetaPrivacidad.jsx` | Falta "Solicitar mis datos". Estaba anunciado para E6 y no se hizo. | La pantalla de privacidad no tiene cómo pedir los datos personales. |
| **E19** | `ModalProducto.jsx:69`, `services/logistica.js` | Al editar, los campos vacíos no se envían. | Se vacía "Composición" o una fecha, aparece "guardado" y el valor anterior sigue ahí. |
| **E20** | `Membresias.jsx:72`, `PlanActual.jsx:9`, `Ingresar.jsx:15` | Enlaces fijos a pantallas que el rol no tiene. Además, después de ingresar se vuelve a la ruta del usuario anterior. | Finanzas y el fabricante en revisión ven "La página no existe". Al cambiar de usuario en el mismo navegador ocurre lo mismo. |
| **E21** | `Fabricante.php:44` | La cascada de borrado incluye `evaluaciones`, pero ese modelo no tiene borrado lógico. | Hoy no hay forma de borrar un fabricante; si se agrega, el borrado falla. |
| **E22** | Umbrales en el código (regla 5) | Más de 3 días = atrasada, 72 h para incidencias, 4 documentos y un promedio de 3,0 para aprobar, validez de 15 días, invitación de 14 días, colores de capacidad 85 % y 60 %, contraoferta sugerida al 95 %. | No se pueden ajustar desde Configuración. |
| **E23** | Estados escritos a mano (regla 6) | Varios servicios y pantallas comparan textos como "Abierta" o "Pendiente" en lugar de las constantes del modelo. "Pagado", "Por cobrar", "Completado" y "En curso" no están en ningún catálogo. La habilitación de usuarios al cambiar el estado de la empresa no está en el evento `updated` del modelo. | Hoy no hay fallo visible; hay riesgo de que un cambio de texto rompa botones o cálculos. |
| **E24** | Indicador de impuesto (regla 7) | La respuesta del fabricante siempre guarda "sin impuesto". Las escalas y la contraoferta no guardan el indicador. | No se puede cotizar un precio con impuesto incluido. |
| **E25** | Formato de montos en avisos y bitácora (regla 7) | Avisos y bitácora escriben "US$ 12500.00" sin separador de miles, y la capacidad de la ficha sale como "10.000". | Números con otro formato que el de las pantallas. |

## Baja

| Código | Dónde | Qué pasa |
|---|---|---|
| **E26** | Aceptar, contraoferta, calificar, recepción, vincular | Dos clics simultáneos terminan en un error 500 en lugar de un mensaje, porque la base impide el duplicado. Con peticiones en paralelo se puede superar el límite mensual de cotizaciones. |
| **E27** | Validaciones numéricas | Cantidades y precios muy grandes desbordan las columnas y dan error 500. Falta un máximo en escalas, capacidad y límites de plan. |
| **E28** | `ArchivoController`, `AnticipoController`, `PagoFabricanteController` | La descarga de un archivo con tildes o caracteres especiales en el nombre puede fallar (la cabecera se arma a mano). |
| **E29** | `DocumentoService.php:58` | El documento se guarda con la extensión que declara el cliente en lugar de la detectada. El riesgo es bajo, porque el archivo es privado y se sirve con su tipo real. |
| **E30** | `ChatRevisionController` | JCB lee conversaciones completas sin que quede en la bitácora. La política de privacidad dice "solo por revisión de incidencias". |
| **E31** | `ReferidoService::invitar` | El mensaje "ya está registrada" revela qué empresas usan la plataforma, y la ruta no tiene límite de uso. |
| **E32** | `AlmacenService::ingresoAdicional` | Se puede ingresar más mercadería que la cantidad de la orden. |
| **E33** | Papelera (regla 3) | Solo registra usuarios y productos. Las fotos, variantes, escalas y documentos reemplazados se borran sin poder restaurarse uno por uno. "Primeros pasos" se borra en forma física. |
| **E34** | Frontend | Varios detalles. "Chat" y "Mi cuenta" quedan cargando si la API falla. El premio vacío se envía como 0. El texto de WhatsApp tiene el nombre fijo en lugar de `VITE_APP_NAME`. Las vistas previas de fotos no liberan memoria. "Equipo y permisos" describe un flujo de aprobación que no existe (P-05). Los tamaños máximos de los mensajes están escritos a mano y el límite de PDF difiere: 5 MB en comprobantes y 10 MB en documentos. Se usan los símbolos ⇄ y → como iconos (regla 1). |
| **E35** | Arquitectura del frontend | Unas 25 pantallas y componentes llaman a los servicios desde el propio componente en lugar de un hook (por ejemplo Almacén, Envíos, Pagos, Referidos, Ayuda, Ficha y Mi cuenta). Funciona, pero no cumple la regla "lógica en hooks". |

## Sin hallazgos
- Filtrado por empresa en órdenes, cotizaciones, chat, muestras, documentos, tickets, estado de cuenta y proveedores; los ids ajenos dan 404 o 403.
- Tokens con vencimiento, cierre por inactividad y CORS restringido.
- Una sola instancia de axios.
- Las 44 claves del menú tienen pantalla y todos los iconos existen.
- No hay emojis ni textos visibles en inglés en las pantallas.
- El SQL documentado coincide con las migraciones.
- Los PDF respetan lo que ve cada parte.

## Pregunta
- **Q4. Modalidad B y el precio del fabricante.** P-34 dice que el comprador ve su total y la comisión solo en modalidad A. Pero antes de aceptar, la ventana compara A y B con el valor de la mercadería. ¿El comprador debe ver en B solo su total? Propuesta: sí; la ventana "Aceptar" muestra en B solo el total a pagar, y la cotización ya aceptada en B muestra el precio unitario al comprador.

## Orden de corrección propuesto
1. **E7, E8 y E9**: fugas de datos y operaciones duplicadas.
2. **E10 y E11**: ingreso y segundo factor.
3. **E12 a E20**: reglas de negocio y funciones rotas.
4. **E21 a E25**: reglas obligatorias.
5. **E26 a E35**: robustez y detalles.
