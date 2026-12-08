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
