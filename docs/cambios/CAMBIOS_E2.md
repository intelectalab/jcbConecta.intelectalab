# E2 · Documento de cambios

Fecha: 07/12/2026. Verificado en local (MySQL 8.0.46 en Docker, PHP embebido con límites de subida ampliados, `npm run dev`).

## 1. Revisión de pantallas contra el prototipo

| Pantalla | Igual al prototipo | Diferencias y motivo |
|---|---|---|
| Mis productos | Columnas Producto, Precio, MOQ, Video, Estado; Editar, Pausar/Reactivar, Eliminar (con confirmación); "Subir producto". | Se muestra el uso del plan (productos usados / límite, video máximo) y el motivo de rechazo. |
| Subir / Editar producto | Nombre, categoría (lista del prototipo incluida Accesorios), precio por unidad, pedido mínimo (60 por defecto), tallas, hasta 4 fotos, video con el límite del plan. Aviso de precio publicado al editar. | Video y fotos reales (no simulados). Se agregan indicador de impuesto, variantes (color x talla con stock) y especificaciones, aprobados en P-21. Precio obligatorio y mayor a cero (P-09). Cambiar fotos o video de un producto publicado lo devuelve a revisión; editar un rechazado lo reenvía a revisión. |
| Catálogo y videos | Pendientes de moderación (Publicar / Rechazar) y tabla de todos los productos (Producto, Fabricante, Precio, MOQ, Video, Estado). | Rechazar pide un motivo opcional que ve el fabricante. Ficha con las mismas acciones. |
| Catálogo (comprador) | Búsqueda, Más recomendados / Menor / Mayor precio, Cualquier precio / Hasta US$ 5, 10, 15, Todos los fabricantes, Favoritos, chips de categoría; tarjeta con foto, duración del video, favorito, nombre, fabricante, precio por unidad, puntaje y pedido mínimo. | Sin diferencias. |
| Ficha de producto | Galería, video, duración máxima del plan, categoría, Guardar/En favoritos, precio por unidad, pedido mínimo, tallas, colores, fabricante (plan, rubro, contacto protegido, Ver perfil), variantes y disponibilidad (Agotado), precios por volumen, especificaciones, productos similares. | Los **botones "Consultar por chat" y "Solicitar cotización" y el formulario de cotización llegan en E3** (chat y cotizaciones). La calificación y los pedidos del fabricante llegan en E4. Las escalas usan parámetros editables en Configuración (el prototipo tenía 3x/8x y 4 %/8 % fijos). |
| Mis favoritos / Recomendados para mí | Textos y estados vacíos del prototipo. | Sin diferencias. |
| Fabricantes verificados | Tarjetas con nombre, plan, rubro, productos publicados, Ver perfil. | Sin calificación ni pedidos (E4) ni botón Chat (E3). |
| Perfil del fabricante (público) | Rubro, "Gamarra, Lima · miembro desde", plan, Verificado por JCB, productos publicados. | Las opiniones de compradores llegan en E4 (el prototipo mostraba reseñas fijas de 5 estrellas). |
| Recomendaciones | Cuatro pesos con deslizador, nota de niveles por plan, vista previa por comprador (top 6 con puntaje). | Botón Guardar (el prototipo guardaba al soltar el deslizador). |
| Búsqueda global (Ctrl+K) | Productos, fabricantes y compradores. | Órdenes y cotizaciones se agregan en E3/E4. Solo muestra lo que cada rol puede ver (el prototipo mostraba productos no publicados al comprador, P-35). |
| Fabricantes (JCB) | Columna Productos. | Calificación sigue pendiente (E4). |
| Configuración | Grupo nuevo "Precios por volumen". | Los pesos de recomendación se editan solo en Recomendaciones. |

## 2. Capturas (datos reales)

| Captura | Qué muestra |
|---|---|
| ![](../capturas/e2/01-subir-producto.jpg) | Formulario Subir producto con el límite de video del plan Básico. |
| ![](../capturas/e2/02-mis-productos-en-revision.jpg) | Producto enviado a revisión, con miniatura y duración del video. |
| ![](../capturas/e2/03-moderacion-ficha.jpg) | JCB revisa la ficha (fotos, video, datos) y puede Publicar o Rechazar. |
| ![](../capturas/e2/04-catalogo-videos-publicado.jpg) | Producto publicado; no quedan pendientes. |
| ![](../capturas/e2/05-recomendaciones.jpg) | Pesos y vista previa: 34 % = 40x0,35 + 30x(1/3) + 10x1. |
| ![](../capturas/e2/06-catalogo-comprador.jpg) | Catálogo del comprador con filtros y tarjeta. |
| ![](../capturas/e2/09-ficha-variantes-escalas.jpg) | Ficha: variantes con stock y Agotado, precios por volumen, especificaciones. |
| ![](../capturas/e2/07-perfil-fabricante.jpg) | Perfil público del fabricante con su producto en favoritos. |
| ![](../capturas/e2/08-busqueda-global.jpg) | Búsqueda global del comprador (solo productos publicados). |

## 3. Verificación
- **Pruebas automáticas**: 49 de 49 correctas. Las 14 nuevas cubren:
  - subida con fotos, variantes y aviso a JCB;
  - precio mayor a cero, límite de video del plan y límite de productos;
  - moderación y visibilidad para el comprador;
  - fabricante suspendido oculta sus productos;
  - filtros, orden y favoritos;
  - pausar, reactivar y edición (precio inmediato, foto nueva vuelve a revisión);
  - borrado lógico con fotos;
  - aislamiento entre fabricantes;
  - medios solo con URL firmada;
  - pesos de recomendación (cálculo exacto);
  - búsqueda por rol;
  - E3: registro con 6 documentos, menú y API limitados, pedir información habilita y avisa;
  - E4: punto de producción en registro y Mi cuenta.
- **En el navegador**:
  - el fabricante sube un producto con 2 fotos, video de 3 s, variantes y composición;
  - JCB lo ve, reproduce y publica;
  - recomendaciones con puntaje correcto;
  - el comprador ve el catálogo, marca favorito, abre la ficha (variantes, escalas, especificaciones) y Mis favoritos;
  - el comprador ve Fabricantes verificados, el perfil público y la búsqueda global.
- **SQL**: secciones 1 a 8 en una base temporal; la sección 8 dos veces sin duplicar; conteos iguales a la base de desarrollo.
- **Migraciones**: `migrate`, `migrate:rollback --step=2` y `migrate` sin errores.

## 4. Lo que no se pudo comprobar
- **Duración del video**: la mide el navegador del fabricante y el servidor confía en ese dato. Verificarla en el servidor necesita un paquete adicional (por ejemplo `james-heinrich/getid3`, sin dependencias externas); queda como propuesta **Q2**.
- **Subida real de un video de 100 MB**: se probó con un video de 3 s generado en el navegador.
- **Fotos y video**: se generaron y adjuntaron en el navegador de pruebas, sin usar el selector de archivos del sistema.
- **E3 en el navegador**: el menú limitado del fabricante en revisión quedó cubierto por pruebas automáticas, no se recorrió a mano.
- **Vista en celular**: no se revisó.

## 5. Hallazgos
- **E5 (corregido en el entorno local, sin cambio de código)**: el PHP local acepta archivos de hasta 2 MB, así que los documentos de E1 de entre 2 y 10 MB fallaban. Se ajustó el arranque local y se documentó el requisito para el servidor en las notas de versión.
- **Corregido durante la construcción**:
  - las variantes salían en orden alfabético (L, M, S) en lugar del orden de carga;
  - la insignia "Publicado" no tenía color;
  - dos pruebas de E1 se ajustaron al nuevo campo obligatorio.
- **Pendiente de E3**: la ficha aún no tiene "Solicitar cotización" ni "Consultar por chat", que pertenecen a la entrega E3.
