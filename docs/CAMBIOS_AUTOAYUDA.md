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
