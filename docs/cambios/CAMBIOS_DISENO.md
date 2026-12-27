# Diseño con la marca JCB

Fecha: 08/12/2026. Publicado en el servidor de desarrollo (https://conecta-peru.intelectalab.com), rama `fase-1`.

## Paleta
Los tokens de `src/index.css` dejan de ser provisionales. Ahora salen del logo:

| Token | Valor | Uso |
|---|---|---|
| `acento` | `#b88f51` (dorado del logo) | Elemento activo del menú, pestañas, foco, detalles |
| `acento-fuerte` | `#916f3b` | Dorado para texto sobre blanco (contraste 4.6:1) |
| `primario` / `lateral` | `#1b2430` (azul noche) | Botones principales, menú lateral, panel de marca |
| `fondo`, `superficie-alt`, `borde` | tonos cálidos muy claros | Fondo de la página, tablas, bordes |

El contraste de los textos cumple AA: texto 14.8:1, texto suave 5.5:1, menú 10.1:1.

`utils/marca.js` arma la paleta completa a partir de dos colores (acento y base) con `paletaDesde()`. Los valores de `index.css` son el resultado de esa función para la paleta JCB.

## Logo
- `src/assets/marca/logo-jcb.png`: el logo recibido, sin el fondo gris y con transparencia.
- `procesarLogo()` arma dos versiones:
  - **sobre fondo oscuro:** blancos, grises y negros en blanco;
  - **sobre fondo claro:** esos mismos tonos en el color base.
  - El dorado (y cualquier color de marca) no cambia.
- `components/common/Logo.jsx` muestra la versión adecuada: `<Logo sobre="oscuro" />` o `<Logo sobre="claro" />`.
- Dónde aparece:
  - el menú lateral;
  - el panel de marca de ingreso y registro;
  - la cabecera del formulario en celular.
- **Favicon:** la "J" con el triángulo dorado sobre azul noche (`public/favicon.png`).

## Panel temporal "Diseño"
**Reemplazado el 26/12/2026:** el panel ya no es temporal ni depende de una variable. Es solo para administradores y publica el diseño para todos (D-52, `src/components/diseno/PanelDiseno.jsx`). Lo que sigue describe la versión anterior.

Solo aparece si el build tiene `VITE_CONTROLES_DISENO=true`. Está activo en el servidor de desarrollo y en el equipo local. Si la variable no está, el panel no entra en el build.

Qué permite:
1. **Subir otro logo** (PNG, JPG, WEBP o SVG, hasta 2 MB).
   - Si el logo tiene un fondo de un solo color, se quita. La casilla "Quitar el fondo" lo desactiva.
   - Se detectan los colores del logo: el más vivo pasa a ser el acento. La base es el color oscuro del logo o, si no tiene, una sugerida (azul noche para acentos cálidos).
2. **Ajustar los colores a mano:**
   - con el selector de acento y el de base;
   - con un clic en un color del logo (acento) o Mayús + clic (base).
3. **Combinaciones listas:**
   - JCB (dorado y azul noche);
   - dorado y grafito;
   - dorado y verde petróleo;
   - dorado y vino;
   - cobre y azul acero.
4. **Volver al diseño JCB.**

La prueba se guarda solo en el navegador de quien la hace (localStorage). Los demás usuarios siguen viendo el diseño JCB.

**Para quitarlo:**
- borrar `src/desarrollo/`;
- borrar la línea de `ControlesDiseno` en `App.jsx`;
- quitar `VITE_CONTROLES_DISENO` de `.env.production` en el servidor;
- compilar de nuevo.

## Verificación
- `npx vite build` correcto. oxlint no suma avisos nuevos, salvo el mismo aviso de "fast refresh" que ya tiene `AuthContext` por exportar su hook.
- **Navegador local:**
  - ingreso en computadora y celular;
  - el panel abre;
  - la combinación "dorado y verde petróleo" cambia toda la paleta y el logo, y se mantiene al recargar;
  - "Volver al diseño JCB" la deshace.
- **Detección de colores:** con un logo de prueba (círculo #1565c0 y texto negro sobre blanco), detecta el acento exacto #1565c0 y el negro. Con el logo JCB detecta #b88f51.
- **Servidor:** la pantalla de ingreso muestra el diseño nuevo.
- **No revisado en el navegador:** el menú lateral dentro de la aplicación. El dominio es de producción y no se ingresó con contraseña.

## Capturas
`docs/capturas/diseno/`:
1. `01_ingreso_jcb.jpg`: ingreso con el panel de marca.
2. `02_panel_temporal.jpg`: panel de diseño con la combinación dorado y verde petróleo.
3. `03_ingreso_celular.jpg`: ingreso en celular con el logo para fondo claro.

## Pantallas de acceso: la costura (08/12/2026)
Rediseño de ingreso, registro y creación de contraseña. Mantiene la marca JCB (dorado y azul noche) y el logo.

- **Panel de marca (computadora):**
  - El titular dice «De Gamarra a Venezuela, cada orden a la vista.».
  - Debajo, una costura dorada une las seis etapas reales de una orden, de «Anticipo confirmado» a «Entregado al comprador».
  - Al cargar, la costura se cose de arriba abajo y cada etapa aparece cuando la puntada la alcanza. Es la única animación de la pantalla. Con «reducir movimiento» activado en el sistema, se muestra quieta.
- **Celular:** franja oscura con el logo y el titular, cerrada por una puntada dorada. El formulario va debajo.
- **Formulario:** sin tarjeta ni sombra, alineado a la izquierda y con las pestañas Ingresar y Crear cuenta subrayadas en dorado.
- **Tipografía:** Archivo, una sola familia, incluida en el proyecto (`@fontsource-variable/archivo`) y sin pedidos a servicios externos.
  - Los títulos usan su versión expandida (`font-stretch: 125%`).
  - Por ahora solo se usa en las pantallas de acceso (`font-marca`). El resto de la aplicación sigue con la fuente del sistema.
- **Colores:** la costura y los títulos usan los mismos tokens de color, así que el panel temporal de diseño también los cambia.
- **Archivos:**
  - `src/layouts/AuthLayout.jsx`;
  - `src/index.css` (estilos `titular-marca` y `costura`);
  - títulos de `Ingresar.jsx`, `Registro.jsx` y `Restablecer.jsx`.

**Verificación:**
- El build compila y oxlint sigue en 14 avisos, los mismos de antes.
- Se revisaron en el navegador local: el ingreso en computadora (1366×800) y en celular (375×812), y el registro en celular.
- No se revisó la pantalla de verificación en dos pasos, porque solo aparece después de ingresar con contraseña. Usa la misma estructura.

**Capturas:**
- `04_ingreso_costura.jpg`: ingreso en computadora con la costura de etapas.
- `05_ingreso_costura_celular.jpg`: ingreso en celular.

## Estructura de la aplicación (08/12/2026)
Sigue el estilo de las pantallas de acceso en todas las pantallas internas. Mantiene la marca JCB.

- **Tipografía:** Archivo en toda la aplicación (antes era la fuente del sistema).
  - Los títulos de cada pantalla usan la versión expandida (`titular-pagina`).
  - Las cifras de los indicadores usan una versión un poco expandida y de ancho fijo para los números (`cifra`), para que las columnas de montos queden alineadas.
- **Colores de fondo:** el fondo, los bordes y las superficies secundarias toman el tono del azul noche en vez del dorado.
  - Antes eran crema; ahora son grises fríos (#f4f6f8, #edeff3 y #d9dde3) y el dorado queda solo para marcar.
  - `paletaDesde()` usa la misma regla, así que las combinaciones del panel temporal de diseño también tienen fondos en el tono de su base.
- **Menú lateral:**
  - Los nombres de las secciones ya no van en mayúsculas.
  - La pantalla activa se marca con la misma puntada dorada de la costura del ingreso.
  - Barra de desplazamiento fina y franja del logo más alta (64 px), alineada con la barra superior.
- **Barra superior:**
  - Muestra la sección y la pantalla (por ejemplo, «Mis compras / Mis órdenes») en lugar de repetir el nombre de la aplicación.
  - Al lado del nombre del usuario hay un círculo con sus iniciales.
- **Tablas y listas:** los encabezados de las columnas ya no van en mayúsculas. Esto incluye las tablas, el tablero de órdenes, el buscador, la evaluación de fabricantes y el Centro de control.

**Verificación:**
- Se revisaron en el navegador local, con usuarios temporales que se borraron al terminar:
  - como comprador, Inicio y Mis órdenes en computadora, y el menú en celular;
  - como administrador, la verificación en dos pasos y el Centro de control.
- El build compila y oxlint sigue en 14 avisos, los mismos de antes.

**Capturas:**
- `06_estructura_centro_control.jpg`: Centro de control (JCB).
- `07_estructura_mis_ordenes.jpg`: Mis órdenes (comprador).
- `08_menu_celular.png`: menú abierto en celular, con la puntada en la pantalla activa.

## Revisión general del diseño (08/12/2026)
Se revisaron todas las pantallas, primero en el código y luego en el navegador.
- **Código:** en las 48 vistas, todas usan los colores de la marca (no hay colores fijos) y todas menos una usan el encabezado común.
- **Navegador:** se recorrieron las pantallas principales de los tres tipos de usuario (comprador, fabricante y JCB).

**Correcciones:**
- **Barra de avance de hitos:** lo que falta se dibuja como costura y lo avanzado como línea continua, con el mismo motivo del ingreso y del menú. Aparece en Órdenes, en Mis órdenes y en el expediente.
- **Títulos:** el expediente de la orden y el detalle del caso tenían su título armado a mano, con otro tamaño. Ahora usan el mismo estilo que el resto de las pantallas.
- **Gráficos de montos** (Inicio y Centro de control): usaban el color de aviso, que está reservado para alertas; ahora usan el azul noche.
- **Selectores:** los 25 desplegables tienen el mismo foco que los campos de texto (borde y halo azul noche).
- **ADVANCE CONTROL:** «Cerrar» un anticipo ya aplicado o reembolsado deja de mostrarse como acción principal: pasa a botón secundario, como «Reembolsar».
- **Panel temporal de diseño:** en computadora, el botón pasa a la esquina inferior derecha y ya no tapa «Cerrar sesión».

**Revisado sin cambios:**
- Insignias de estado: un único catálogo de tonos.
- Radios de borde: solo los dos del sistema más los círculos.
- Tarjetas e indicadores.

**Pendiente, sin cambiar:**
- Las tablas anchas, como Órdenes, parten en varias líneas los nombres de las empresas en pantallas de 1280 px. Resolverlo implica decidir qué columnas se ocultan o se abrevian en cada tabla.
- Los textos de datos usan «·» como separador (por ejemplo, «Polos · tallas S-XL»). Se mantienen porque aparecen en muchas pantallas y son legibles.

**Verificación:**
- Se revisó en el navegador local con usuarios temporales, que se borraron al terminar.
- El build compila y oxlint sigue en 14 avisos, los mismos de antes.

**Capturas:**
- `09_ordenes_avance_costura.jpg`: Órdenes con la barra de avance nueva. La orden cancelada muestra la costura pendiente.
- `10_inicio_fabricante.jpg`: Inicio del fabricante con el gráfico en azul noche.
