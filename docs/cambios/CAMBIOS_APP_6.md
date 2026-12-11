# APP-6 · Requisitos de tiendas

Fecha: 11/12/2026. Análisis: `docs/analisis/ANALISIS_APP_MOVIL.md` (P-79 a P-81). Código: `jcb-conecta-backend`, `jcb-conecta-frontend` y `jcb-conecta-app`. Entrega anterior: `docs/cambios/CAMBIOS_APP_5.md`.

## 1. Qué se construyó

### Eliminar la cuenta (P-79)

Lo exigen Google Play y App Store. Funciona igual en la app y en la web: Mi cuenta, pestaña **Seguridad**, tarjeta **Eliminar mi cuenta**.

- **Si la empresa tiene trabajo pendiente**, la tarjeta dice qué falta cerrar y el botón queda desactivado. Cuenta como pendiente:
  - órdenes en curso: no canceladas y sin entregar; para el comprador, también las entregadas con saldo por pagar;
  - reclamos, devoluciones o cancelaciones abiertos o en análisis;
  - para el comprador: anticipos sin aplicar ni devolver (pendiente, en verificación, confirmado o comprometido);
  - para el fabricante: pagos por cobrar (solicitados o aprobados).
- **Sin pendientes**, se confirma con la contraseña y escribiendo ELIMINAR. Entonces:
  - la empresa y sus usuarios quedan con **borrado lógico**: ya no pueden ingresar y sus productos dejan de verse en el catálogo;
  - se cierran todas sus sesiones, en la web y en la app;
  - **se conserva todo lo de los trabajos anteriores**: órdenes, pagos, expedientes, conversaciones y calificaciones;
  - queda en la bitácora: «Eliminó su cuenta (Fabricante …)».
- El personal de JCB no puede eliminar su cuenta desde aquí: la da de baja el administrador.
- Recuperar una cuenta eliminada por error todavía no se puede desde las pantallas: la Papelera incluye usuarios, pero no empresas (ver Pendiente).

### Política de privacidad pública (P-68 y P-80)

- Borrador completo en `jcb-conecta-backend/config/privacidad.php`, según la Ley 29733 y lo que la app recoge de verdad.
  - Secciones: quién trata los datos, qué datos, para qué, permisos de la app, con quién se comparten, chat, conservación, cómo eliminar la cuenta, derechos ARCO, seguridad, menores y cambios.
  - Lleva la marca «Borrador en revisión por JCB». Faltan el RUC, la dirección y el correo de privacidad (marcados con corchetes).
- **Web:** página pública `/privacidad`.
- **App:** pantalla «Política de privacidad», que se abre con o sin sesión.
- Enlaces a la política en:
  - el pie de Ingresar y Crear cuenta;
  - la casilla de aceptación de Crear cuenta;
  - la tarjeta de privacidad de Mi cuenta («Leer la política completa»).

### Página pública para eliminar la cuenta (P-81)

`/eliminar-cuenta` en la web: los pasos para eliminarla, qué se elimina, qué se conserva y enlaces a ingresar y a la política. Es la dirección que pide Google Play para quien ya no tiene la app.

### Permisos y formularios de las tiendas

- Textos de permisos del iPhone (`ios/Runner/Info.plist`):
  - la cámara y las fotos explican que solo se usan cuando el usuario elige adjuntar;
  - se quitó el permiso de micrófono, porque la app no graba video.
- En Android no hay permisos nuevos.
- Borrador de los formularios «Seguridad de los datos» (Google Play) y «Privacidad de la app» (App Store) en `docs/analisis/FORMULARIOS_TIENDAS.md`.

### Cambios en el backend

| Archivo | Cambio |
|---|---|
| `app/Services/EliminarCuentaService.php` | Nuevo: pendientes y eliminación con borrado lógico. |
| `app/Http/Controllers/API/CuentaController.php` | `estadoEliminacion`, `eliminar` y `privacidadPublica`. |
| `routes/api.php` y `config/permisos_rutas.php` | `GET /api/cuenta/eliminar` y `DELETE /api/cuenta` (módulo «cuenta»); `GET /api/publico/privacidad` (pública). |
| `config/privacidad.php` | Nuevo: texto de la política. |

No hay cambios en la base de datos: se usa el borrado lógico (`deleted_at`) que ya tienen empresas y usuarios.

## 2. Diferencias con la web y motivo

| Tema | Web | App | Motivo |
|---|---|---|---|
| Confirmar eliminación | Ventana con los dos campos | Diálogo con los dos campos | Mismo flujo. |
| Mensaje final | Aviso arriba a la derecha y vuelve a Ingresar | Aviso en la pantalla de Ingresar | En el teléfono los avisos breves desaparecen al cambiar de pantalla. |
| Página `/eliminar-cuenta` | Sí | No | Es para quien ya no tiene la app instalada. |

## 3. Verificación

**Pruebas automáticas:**
- Backend:
  - `EliminarCuentaTest`: 5 pruebas nuevas.
    - Política pública.
    - Contraseña y palabra ELIMINAR.
    - Con orden en curso y anticipo no se elimina y dice qué falta; una orden cancelada deja de contar.
    - Eliminación con borrado lógico: conserva la orden, registra en la bitácora, cierra sesiones, ya no ingresa y sus productos desaparecen del catálogo.
    - El personal de JCB no se elimina desde aquí.
  - Suite completa: 106 de 106.
- App (`flutter test`): 61 de 61, con 3 nuevas.
  - Con pendientes, lista lo que falta y el botón queda desactivado.
  - Pide contraseña y ELIMINAR, envía el pedido y vuelve al ingreso con el aviso, sin llamar a «cerrar sesión».
  - La política se abre sin sesión desde el ingreso y el botón atrás vuelve.
- `flutter analyze`: sin observaciones.
- Web: `vite build` correcto; `oxlint` sin avisos nuevos.

**En la web (navegador), contra el backend local:**
- `/privacidad` muestra la política con la marca de borrador.
- Con un comprador desechable («Prueba baja APP-6»):
  - contraseña equivocada: «La contraseña no es correcta.»;
  - con la correcta: «Tu cuenta fue eliminada…» y vuelve a Ingresar;
  - en la base, usuario y empresa quedaron con `deleted_at`.
- Comprador y fabricante de prueba de la empresa 1: la API devuelve sus pendientes reales (órdenes, reclamo y anticipo).

**En el emulador de Android** (capturas en `docs/capturas/app-6`):

| Captura | Qué muestra |
|---|---|
| `01-ingresar.png` | Ingresar, con el enlace «Política de privacidad» al pie. |
| `02-politica.png` | La política sin sesión. |
| `03-eliminar-tarjeta.png` | Tarjeta «Eliminar mi cuenta» del fabricante desechable, sin pendientes. |
| `04-eliminar-confirmar.png` | Confirmación con contraseña y ELIMINAR. |
| `05-cuenta-eliminada.png` | Vuelve al ingreso con «Tu cuenta fue eliminada. Se cerraron todas tus sesiones.» |
| `06-ingreso-cuenta-eliminada.png` | Esa cuenta ya no puede ingresar. |
| `07-eliminar-con-pendientes.png` | Fabricante de la empresa 1: «1 orden en curso» y «1 reclamo, devolución o cancelación abierto»; el botón está desactivado. |

**Corregido durante las pruebas:**
- **Web:** después de eliminar salía también «Tu sesión no es válida o venció», porque se intentaba cerrar en el servidor una sesión que ya no existía. Ahora solo se limpia la sesión del navegador.
- **App:** una consulta que llegaba justo después de eliminar recibía un 401 y cambiaba el aviso del ingreso. Ahora la sesión se cierra en el teléfono al momento y los 401 sin sesión se ignoran.
- **Textos:** se corrigieron el singular y el plural («1 orden en curso»).

**Datos de prueba:** las empresas desechables y los usuarios temporales se borraron al terminar. No queda nada nuevo en la base local.

**No se pudo comprobar:**
- Eliminar con un comprador desde la app: se probó en la web y con las pruebas automáticas.
- El iPhone: los textos de permisos se revisarán en APP-8.
- Las páginas públicas en el servidor: falta publicar el backend y la web.

## 4. Pendiente

- **Tipografía embebida.** La app descarga la fuente Archivo de Google la primera vez. Para embeberla hacen falta los archivos TTF de Archivo:
  - descargarlos de Google Fonts (licencia OFL); o
  - convertir los que ya trae la web (`@fontsource-variable/archivo`) con la herramienta `fonttools`.

  En esta entrega no se instaló esa herramienta. Mientras tanto, el formulario de datos no cambia: Google Fonts no recibe datos del usuario.
- **Revisión legal** de la política y datos de JCB (RUC, dirección, correo de privacidad).
- **Publicar** el backend y la web, para que existan `/privacidad` y `/eliminar-cuenta`.
- **Restaurar una cuenta eliminada:** la Papelera (`config/papelera.php`) incluye usuarios, pero no compradores ni fabricantes. Restaurar solo el usuario no devuelve la empresa. Propuesta: agregar «Compradores» y «Fabricantes» a la Papelera (la restauración en cascada ya devuelve usuarios y documentos).
- **Correo ya usado:** si alguien elimina su cuenta y quiere volver con el mismo correo, el registro lo rechaza porque el correo sigue registrado. Se resuelve con el punto anterior.
