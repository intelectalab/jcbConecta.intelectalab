# Filtros, tarjetas dinámicas y autoayuda · Etapa 1

Fecha: 08/12/2026. Verificado en local y publicado en el servidor de desarrollo.

## Regla
Toda pantalla del sistema debe tener:
- filtros desplegables;
- tarjetas dinámicas;
- apoyos para el cliente;
- una autoayuda propia.

Se decidió así:
- **Tarjetas dinámicas:** al pulsar una tarjeta, la lista muestra solo esos registros; sus números se recalculan con los filtros elegidos.
- **Autoayuda:** un panel lateral por pantalla con:
  - para qué sirve la pantalla;
  - los pasos de sus tareas principales;
  - sus preguntas frecuentes;
  - un contacto con soporte.
- **Construcción por etapas:**
  1. componentes comunes y autoayuda en todas las pantallas (esta entrega);
  2. filtros y tarjetas en las pantallas de JCB;
  3. filtros y tarjetas en las de comprador y fabricante.

## Estado al empezar
Revisión de las 44 pantallas internas:
- ninguna tenía autoayuda propia;
- 30 no tenían tarjetas de indicadores;
- 31 no tenían filtros desplegables.

## Qué se construyó

### Autoayuda en todas las pantallas
- **Botón «Ayuda»:** está en la barra superior, en todas las pantallas. En celular se ve solo el ícono.
- **Panel lateral de la pantalla actual:**
  - **Para qué sirve.**
  - **Cómo hacerlo:** las tareas principales, con sus pasos numerados.
  - **Preguntas frecuentes.**
  - **¿Necesitas más apoyo?:**
    - Compradores y fabricantes: «Escribir a soporte» crea un ticket con el asunto «Ayuda con «pantalla»» sin salir de la pantalla, y queda en Ayuda y soporte.
    - Usuarios de JCB: se indica consultar al administrador.
- **Las 46 pantallas tienen ayuda.**
  - Las que usan varios tipos de usuario muestran la versión de cada uno: Inicio, Mis órdenes, Reclamos y devoluciones, Muestras, Chat, Recomienda y gana, Mi membresía, Mi cuenta y Ayuda.
  - Los textos se escribieron a partir de cada pantalla y de las reglas del servidor.
  - Los plazos que se pueden cambiar en Configuración se describen como «el plazo configurado».
- **Contenido:**
  - `src/ayuda/contenido/jcbOperacion.js` (11 pantallas);
  - `jcbPlataforma.js` (13);
  - `empresas.js` (22).
- **Uso del panel:** se cierra con Escape, con la X o haciendo clic fuera. Al abrirse entra desde la derecha; sin animación si el sistema tiene activado «reducir movimiento».

### Componentes para filtros y tarjetas (se aplican en las etapas 2 y 3)
- **`useFiltrosLista`:**
  - búsqueda sin distinguir tildes ni mayúsculas;
  - filtros desplegables, con opciones fijas o armadas con los valores de la lista;
  - tarjetas que filtran;
  - los conteos de las tarjetas se calculan sobre la lista ya filtrada.
- **`BarraFiltros`:** búsqueda, desplegables, «Limpiar filtros» y el total («3 de 12»). Los desplegables con un filtro elegido se resaltan.
- **`TarjetaIndicador`:** con `alSeleccionar` se vuelve una tarjeta dinámica.
  - Se pulsa para filtrar y otra vez para quitar el filtro.
  - La tarjeta activa se marca con borde dorado.
  - Sin `alSeleccionar` se ve igual que antes.

### Corrección encontrada al escribir la ayuda
- En Configuración, «Vigencia de una invitación al equipo (días)» en realidad define cuánto dura el enlace que se envía a un **fabricante invitado**. Ahora se llama «Vigencia de la invitación a un fabricante (días)».
- Migración: `2026_12_16_100000_etiqueta_invitacion_fabricante`. SQL: sección 19.

## Verificación
- **Cobertura:** un script comprobó que los 46 módulos activos tienen ayuda, sin claves duplicadas ni sobrantes.
- **Navegador local:**
  - Como comprador, en Mis órdenes: el panel, las tareas y las preguntas. «Escribir a soporte» creó un ticket de prueba. Se borró al terminar, pero el siguiente ticket será TK-0003.
  - Como JCB, en ADVANCE CONTROL y en celular: panel a pantalla completa y mensaje de consultar al administrador.
- **Frontend:** el build compila y oxlint sigue en 14 avisos, los mismos de antes.
- **Usuarios:** se usaron usuarios temporales, que se borraron al terminar.

## Pendiente
- **Etapa 2:** filtros desplegables y tarjetas dinámicas en las pantallas de JCB.
- **Etapa 3:** lo mismo en las pantallas de comprador y fabricante.
- **Mantener la ayuda al día:** cuando cambie una pantalla, hay que actualizar su texto en `src/ayuda/contenido/`.

## Capturas
`docs/capturas/autoayuda/`:
1. `01_ayuda_mis_ordenes.jpg`: panel de ayuda de Mis órdenes (comprador).
2. `02_ticket_desde_ayuda.jpg`: ticket creado desde el panel.
3. `03_ayuda_celular_jcb.jpg`: ayuda de ADVANCE CONTROL en celular.


# Etapa 2 · Filtros y tarjetas dinámicas en las pantallas de JCB

Fecha: 08/12/2026. Verificado en local y publicado en el servidor de desarrollo.

## Qué cambia en todas
- **Tarjetas dinámicas:**
  - Al pulsar una tarjeta, la lista muestra solo esos registros; se vuelve a pulsar para quitar el filtro.
  - Los números se recalculan con los filtros y la búsqueda.
  - Los montos (ADVANCE CONTROL, Pagos, Órdenes, Almacén) se suman con las mismas reglas que usaba el servidor.
- **Filtros:** cada lista tiene filtros desplegables, búsqueda sin distinguir tildes, «Limpiar filtros» y el conteo («3 de 12»).
  - Las pestañas de estado que recargaban desde el servidor se reemplazaron por las tarjetas y el desplegable de estado.
  - Excepción, Papelera: sus pestañas son secciones distintas, no filtros, y se mantienen.
- **Exportar a Excel** exporta lo filtrado.

## Por pantalla

| Pantalla | Tarjetas | Desplegables |
|---|---|---|
| Centro de control | Alertas críticas (filtra «Requiere atención») | Severidad, Área; «Ver las N alertas» |
| Cotizaciones | Por responder, Por aceptar, Aceptadas, Rechazadas o vencidas | Estado, Comprador, Fabricante |
| Órdenes (también Mis órdenes) | Valor en curso, Atrasadas, Entregadas, Con reclamo | Etapa, Comprador, Fabricante, Modalidad, Riesgo |
| Reclamos y casos (también de empresas) | En curso (elegida al abrir), Plazo vencido, Resueltos, Rechazados | Estado, Tipo, Área, Comprador, Fabricante |
| Planificación | Activas, Atrasadas, En riesgo, Entregan en 7 días | Fabricante, Comprador, Etapa, Riesgo, Mes de entrega |
| ADVANCE CONTROL | Por verificar, Disponibles, Comprometidos, Aplicados (en US$) | Estado, Comprador, Orden, Mes de pago |
| Pagos y registro económico | Saldo por pagar, Pagado, Órdenes B, Órdenes A | Fabricante, Modalidad, Situación del pago, Etapa |
| Muestras (los tres tipos de usuario) | Solicitadas, Enviadas, Recibidas, Aprobadas | Estado, Comprador y Fabricante, según quién mira |
| Recepción y logística | Por recibir, En almacén, Entregadas, Con observaciones | Estado logístico, Recepción, Fabricante, Comprador |
| Almacén | Unidades en almacén, Sin ficha de envío, Sin ingreso, Despachadas | Ubicación, Ficha de envío; los movimientos tienen sus propios filtros |
| Embalaje y envío | Sin ficha, Por despachar, En tránsito, Entregadas | Estado, Etapa, Vía, Comprador |
| Chat · revisión | Por revisar, Con apelación, Aprobados, Bloqueados | Estado, Motivo, Emisor, Empresa; filtros propios para apelaciones y conversaciones |
| Fabricantes | En revisión, Invitados, Aprobados, Suspendidos o rechazados | Estado, Rubro, Plan |
| Evaluación de fabricantes | Por evaluar, Faltan documentos, Sin puntaje, Aprobados | Estado, Rubro |
| Compradores | Por aprobar, Activos, Suspendidos, Altas del mes | Estado, Plan, Ciudad, País |
| Membresías (solicitudes) | Por resolver, Aplicadas, Rechazadas | Estado, Tipo, Plan solicitado |
| Catálogo y videos | En revisión, Publicados, Rechazados, Pausados | Estado, Fabricante, Categoría |
| Programa de referidos | Por evaluar, Invitadas, Calificadas, Puntos entregados | Avance, Tipo, Recomendada por, Empresa |
| Equipo y permisos | Activos, Suspendidos, Sin dos pasos, Nunca ingresaron | Rol, Estado; «Buscar módulo» en la matriz |
| Comunicados | Este mes, A toda la red, A compradores, A fabricantes | Audiencia, Mes, Enviado por |
| Bitácora | (sin tarjetas) | Módulo, Usuario; la búsqueda recorre toda la bitácora |
| Papelera | (sin tarjetas) | Fecha de borrado |
| Configuración | (sin tarjetas: es un formulario) | Buscar parámetro, Grupo; aviso de cambios sin guardar |

**Pantallas sin cambios:**
- **Reportes:** ya tenía filtro por fechas y sus tarjetas resumen datos agregados, no una lista.
- **Recomendaciones:** es el formulario de los pesos del algoritmo.

## Límites conocidos
- **Bitácora y Papelera:** el servidor las entrega por páginas, sin totales.
  - Sus desplegables filtran solo la página que se ve, y la pantalla lo indica.
  - Para tener tarjetas, la API tendría que enviar conteos y aceptar esos filtros.
  - «Limpiar filtros» también borra la búsqueda del servidor.
- **Topes de la API:** las tarjetas cuentan solo lo que llega.
  - Reclamos y casos: hasta 300.
  - Membresías: hasta 100 solicitudes.
  - Chat · revisión: hasta 100 por lista.
  - Movimientos de almacén: los últimos 50.
- **«Atrasadas» en Órdenes:** el detalle dice «más de 3 días», pero el margen real se configura. La API de esa pantalla no lo envía.

## Corrección encontrada al revisar Pagos
- **Error que dejó F2-1:** una orden **cancelada** seguía apareciendo con saldo por pagar al fabricante y admitía pagos nuevos.
- **Ahora:**
  - su saldo es cero;
  - registrar un pago responde «La orden está cancelada.».
- **Cambios:** `Orden::saldoFabricante` y `PagoFabricanteService::registrar`, con una prueba nueva en `ControlInternoPostventaTest`.

## Archivos comunes
- **`useFiltrosLista`:** ahora también suma montos (`suma`) y deja una tarjeta elegida al abrir (`tarjetaInicial`).
- **`BarraFiltros`:** acepta `busquedaServidor`.
- **`utils/estados.js`:** suma ANTICIPO, ENVIO, COMPRADOR y AUDIENCIA, que antes estaban repetidos en cada pantalla.

## Verificación
- **Navegador local:** se recorrieron las 23 pantallas de JCB como administrador, más Mis órdenes y Reclamos y devoluciones como comprador. No hubo errores en la consola.
  - En Cotizaciones se probó pulsar una tarjeta: muestra el mensaje de lista vacía y «Limpiar filtros».
  - En Configuración se probó la búsqueda.
- **Frontend:** el build compila y oxlint sigue en 14 avisos, los mismos de antes.
- **Backend:** 96 de 96 pruebas.
- **Usuarios:** se usaron usuarios temporales, que se borraron al terminar.

## Capturas
`docs/capturas/autoayuda/`:
- `04_cotizaciones_tarjeta_activa.png`
- `05_advance_control_filtros.jpg`
- `06_almacen_filtros.jpg`
- `07_configuracion_busqueda.jpg`
- `08_casos_comprador_en_curso.jpg`
