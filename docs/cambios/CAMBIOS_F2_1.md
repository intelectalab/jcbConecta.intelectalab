# F2-1 · Control interno y postventa

Fecha: 08/12/2026. Verificado en local (MySQL 8.0 en Docker, PHP embebido, `npm run dev`). Sin commit y sin desplegar.

Decisiones aplicadas de `docs/analisis/ANALISIS_FASE2.md`: P-47 (permisos por nivel), P-57 (casos que unifican las incidencias), P-58 (cancelación de órdenes), P-60 (días hábiles).

## 1. Qué se construyó

### Permisos por nivel (P-47)
- Cada rol interno tiene en cada módulo uno de tres niveles:
  - **Ver**: solo consulta;
  - **Editar**: registra y modifica;
  - **Aprobar**: además autoriza.
- **Equipo y permisos:** la matriz ahora se edita. Se cambia el nivel de cada celda o se quita el acceso con «—».
  - Al dar acceso a un módulo, aparece en el menú en la misma sección que tiene en el menú del Administrador.
  - El Administrador siempre tiene Aprobar y su columna no se edita.
- **Qué nivel pide cada acción:**
  - El servidor exige el nivel en cada ruta: las consultas piden Ver y las acciones piden Editar.
  - Las acciones que piden Aprobar se declaran en `config/niveles_rutas.php`.
  - Un usuario con nivel Ver que intenta una acción recibe «Tu nivel en este módulo es solo de consulta».
- **Acciones que piden Aprobar:**
  - aprobar o rechazar una cancelación;
  - reembolsar un anticipo en ADVANCE CONTROL.
- **Nadie aprueba lo que solicitó:** quien pidió una cancelación no puede aprobarla.
- **Niveles iniciales**, puestos para no cambiar lo que cada rol hace hoy:
  - Administrador y Gerencia: Aprobar.
  - Los roles que ya usaban ADVANCE CONTROL (Finanzas y Compras): Aprobar en ese módulo, porque ya reembolsaban.
  - Todo lo demás: Editar.

### Reclamos, devoluciones y cancelaciones (P-57)
- Módulo **Reclamos y casos** para JCB y **Reclamos y devoluciones** para el comprador y el fabricante. También hay una tarjeta «Reclamos y casos» en el expediente de cada orden, con el botón «Abrir caso».
- **Quién abre cada tipo:**

| Tipo | Lo abre | Cuándo |
|---|---|---|
| Reclamo | Comprador, fabricante o JCB | Antes de la entrega y hasta N horas después (el plazo que quedó fijo en la orden) |
| Devolución | Comprador | Desde el despacho (hito 4); si ya se entregó, dentro del mismo plazo |
| Cancelación | Comprador | Antes del despacho, y sin otra cancelación en curso |

- **Datos de cada caso:**
  - código RC-0001;
  - área responsable: Comercial por defecto, Almacén en las devoluciones;
  - plazo de respuesta en días hábiles;
  - conversación con evidencias, que son archivos privados.
- **Filtro de contacto:** el motivo y los mensajes pasan por el mismo filtro que el chat.
- **Estados:** Abierto → En análisis → Resuelto o Rechazado.
  - JCB analiza, cambia el área y responde con nivel Editar.
  - Las cancelaciones se aprueban o rechazan con nivel Aprobar.
- **Privacidad:**
  - El reclamo que abre el fabricante (por ejemplo, por un pago) es entre él y JCB: el comprador no lo ve.
  - El fabricante no ve el anticipo del comprador (E7).
- **Paso de las incidencias a casos:** las incidencias de la Fase 1 pasaron a casos de tipo Reclamo y la respuesta del fabricante quedó como mensaje. La tabla `incidencias` se conserva como respaldo.
- **Dónde se ven los casos en curso:**
  - el riesgo de la orden muestra «Reclamo en curso»;
  - el filtro y el indicador de Órdenes dicen «Con reclamo»;
  - el Centro de control los muestra como alertas, con su plazo; las vencidas y las cancelaciones salen como alerta alta;
  - Reportes cuenta los reclamos en curso.

### Cancelación de órdenes (P-58)
- **Antes de «Producción iniciada»:** JCB aprueba y se reembolsa el anticipo completo.
- **Con la producción iniciada:**
  - el fabricante debe aceptar primero;
  - al reembolso se le descuenta lo que JCB ya pagó al taller (Pagos al fabricante).
- **Desde el despacho:** no se cancela; corresponde una devolución.
- **Antes de aprobar:** el caso muestra el anticipo, lo pagado al taller y el reembolso que resultaría hoy.
- **Al aprobar:**
  - la orden queda **Cancelada** (`ordenes.cancelada_at`);
  - el anticipo pasa a **Reembolsado** con el monto devuelto (`anticipos.monto_reembolsado`);
  - se avisa a las partes;
  - ADVANCE CONTROL recibe el aviso de devolver el dinero.
- **Una orden cancelada:**
  - no avanza hitos, no admite evidencias ni términos, no se vincula a anticipos y no entra en embalaje;
  - no cuenta en valor en curso, valor transado, volumen, carga de los fabricantes ni planificación;
  - en el estado de cuenta aparece sin cargo.

### Días hábiles y feriados (P-60)
- Los plazos se cuentan de lunes a viernes, sin los feriados registrados.
- En **Configuración**:
  - una tarjeta **Feriados**, por año, para agregar o quitar fechas; lo quitado va a la Papelera;
  - un grupo **Plazos de reclamos, devoluciones y cancelaciones**, con 5, 7 y 3 días hábiles.
- Se cargaron los feriados nacionales de 2026 y 2027. JCB debe revisarlos cada año.

## 2. Diferencias con el prototipo y motivo

| Prototipo | Construido | Motivo |
|---|---|---|
| Matriz de 8 «módulos» agrupados | Niveles sobre los módulos reales del menú | P-47 |
| Reclamos y casos aparte de las incidencias | Un solo módulo de casos; las incidencias pasaron a casos | P-57 |
| Estados Abierto, En análisis y Resuelto | Se agrega «Rechazado» | P-57 |
| Plazos fijos (5, 7 y 3 días hábiles) | Configurables, con feriados | P-60 |
| La cancelación solo se registra | Reglas por etapa, aceptación del fabricante y cálculo del reembolso | P-58 |

## 3. Verificación
- **Pruebas:** 96 de 96, de las cuales 5 son nuevas (`ControlInternoPostventaTest`): niveles y matriz, días hábiles y feriados, cancelación antes y con la producción iniciada, y reglas por tipo y privacidad.
  - Se adaptaron 2 pruebas: el reclamo en `OrdenesTest` y una pregunta frecuente más en `PanelesRedTest`.
- **Frontend:** el build compila y oxlint no suma avisos nuevos.
- **SQL (sección 18):** validada sobre una copia de la base anterior a F2-1. Se aplicó dos veces, se revirtió y se aplicó de nuevo. En la copia, una incidencia de prueba pasó a RC-0001 con su mensaje.
- **Navegador:** se usaron usuarios temporales, que se borraron al terminar.
  - El comprador pidió la cancelación de OC-2612-003. El plazo quedó al 14/12, porque se saltó el feriado del 09/12.
  - JCB la vio en la lista y la aprobó.
  - La orden quedó «Cancelada» y el anticipo «Reembolsado» por US$ 1,612.80.
  - También se revisaron la matriz de niveles y los feriados.
  - No hubo errores en la consola.
- **No revisado en el navegador** (cubierto por las pruebas):
  - la aceptación del fabricante;
  - un usuario con nivel Ver;
  - el cambio de una celda de la matriz desde la pantalla.

## 4. Datos de prueba creados en la base local
- **OC-2612-003:** se creó al aceptar CT-0003 en modalidad B. Tiene el anticipo AN-0004 por US$ 1,612.80, ya verificado, confirmado y vinculado.
- **RC-0001:** con este caso se canceló la orden. Queda como ejemplo de cancelación aprobada.

## 5. Base de datos
- Migraciones repetibles:
  - `2026_12_15_100000_crear_control_interno_postventa` (estructura);
  - `2026_12_15_100100_datos_iniciales_f2_1` (niveles, módulos, plazos, feriados, preferencias e incidencias).
- SQL: `docs/DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql`, sección 18. Después de aplicarlo en un servidor, ejecutar `php artisan cache:clear`, porque los permisos están en caché.

## 6. Pendiente de esta entrega
- **Pantallas existentes y nivel Ver:** muestran los botones de acción a un usuario con nivel Ver; el servidor rechaza la acción con un mensaje claro. Ocultar esos botones en las 26 pantallas internas queda para una entrega siguiente.
- **Términos aceptados:** el texto de las órdenes ya creadas sigue diciendo «incidencia». No se cambió porque es el texto que las partes aceptaron.

## 7. Capturas
`docs/capturas/f2-1/`:
1. `01_nuevo_caso_comprador.jpg`: tipos disponibles. La devolución explica por qué no aplica todavía.
2. `02_caso_cancelacion_comprador.jpg`: caso creado, con el plazo en días hábiles y el reembolso previsto.
3. `03_lista_casos_jcb.jpg`: lista de JCB con área y plazo.
4. `04_aprobar_cancelacion.jpg`: confirmación con el monto que se reembolsa.
5. `05_cancelacion_resuelta.jpg`: caso resuelto y orden cancelada.
6. `06_expediente_orden_cancelada.jpg`: aviso de cancelación, riesgo «Cancelada» y caso vinculado.
7. `07_matriz_niveles.jpg`: matriz con niveles Ver, Editar y Aprobar.
8. `08_feriados.jpg`: feriados del año en Configuración.
