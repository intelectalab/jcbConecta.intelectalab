# Pedidos de la reunión del 22/12/2026 · V5, V6 y V8

Fecha: 23/12/2026. Continúa `CAMBIOS_REUNION_22_12.md` (V1 a V4).

## 1. Qué se cambió

| N.° | Pedido | Qué se hizo |
|---|---|---|
| V5 | Entrar como un comprador o fabricante para comprobar lo que dice que le pasa | «Ver como otro usuario»: el administrador elige a un usuario activo y ve su menú, sus pantallas y sus datos. Una franja dorada avisa a quién se está viendo y tiene el botón «Volver a mi cuenta». Es solo de consulta. |
| V6 | El nombre de arriba a la derecha no hacía nada | Al pulsarlo se abre un menú con los datos del usuario, «Mi cuenta y seguridad», «Ver como otro usuario» (solo administrador), soporte y «Cerrar sesión». Se cierra con Escape o al pulsar fuera. |
| V8 | Tarjetas e íconos con enlaces que abran el detalle | Las tarjetas del Centro de control, Reportes e Inicio abren la pantalla del detalle; varias, ya filtrada. También las etapas del embudo y los fabricantes de la red. Los íconos tienen color según lo que significan y cada pantalla muestra el ícono de su módulo junto al título. |

## 2. Cómo funciona «Ver como» (D-29)
- **Quién:** solo el rol Administrador. No se puede ver como otro administrador ni como un usuario desactivado.
- **Solo consulta:** el servidor rechaza todo cambio (guardar, aprobar, subir archivos, cambiar la contraseña). Los botones se ven igual que los ve el usuario, pero no hacen el cambio.
- **Privado:** no se abren el chat ni la lista de sesiones del usuario. El chat se revisa en «Chat · revisión».
- **Registro:** la bitácora guarda el inicio y el fin con el nombre del administrador. Lo que se registre mientras mira (por ejemplo, descargar un PDF) también queda a su nombre.
- **Duración:** 60 minutos como máximo. Termina antes si el administrador cierra su sesión, se desactiva o cambia de rol.
- **Sin rastro en la otra cuenta:** no cambia su último acceso, no marca sus avisos como leídos ni suma visitas a los productos.
- **Límite:** al ser de consulta, no sirve para repetir una subida. Si un fabricante no puede subir un video, se ve su plan, el límite de duración y sus productos; la subida la prueba el fabricante o JCB con una cuenta de prueba.

Dónde se abre: menú del usuario, y botón «Ver como» en Compradores y Fabricantes.

## 3. Colores de los íconos
Rojo: atender ya. Ámbar: pendiente. Verde: listo. Gris: cerrado, o en cero. Dorado: informativo. La flecha en la esquina indica que la tarjeta abre otra pantalla; sin flecha, filtra la lista o es solo un dato. Si el rol no tiene la pantalla de destino, la tarjeta queda fija.

## 4. Archivos
- **Backend:** migración `2026_12_27_100000_ver_como_otro_usuario_v5.php`, `VerComoService`, `VerComoController`, middleware `ModoVerComo`; `AuthController`, `BitacoraService`, `CatalogoService`, `routes/api.php`, `config/permisos_rutas.php`, `bootstrap/app.php`; prueba `VerComoTest`.
- **Web, V5 y V6:** `MenuUsuario.jsx`, `ModalVerComo.jsx`, `AvisoVerComo.jsx`, `useVerComo.js`, `almacenSesion.js`, `AuthContext.jsx`, `MainLayout.jsx`, `Sidebar.jsx`, `useNotificaciones.js`, `Compradores.jsx`, `Fabricantes.jsx`.
- **Web, V8:** `TarjetaIndicador.jsx`, `EncabezadoPagina.jsx`, `tonoIcono.js`, `iconos.js`, `useFiltrosLista.js`, `CentroControl.jsx`, `IndicadoresFase2.jsx`, `Reportes.jsx`, `Inicio.jsx`.
- **Autoayuda:** Centro de control, Compradores, Fabricantes y Equipo.
- **Base de datos:** SQL de Workbench, cambio 021; documentación de la base, sección 29.
- **App Android:** sin cambios.

## 5. Capturas (`docs/capturas/reunion-22-12-v5-v8`)
1. `01-menu-usuario.jpg`: menú del usuario.
2. `02-centro-control.jpg`: tarjetas con enlaces.
3. `03-cotizaciones-desde-embudo.jpg`: cotizaciones aceptadas, abiertas desde el embudo.
4. `04-ver-como-elegir.jpg`: elegir a quién ver.
5. `05-viendo-como-fabricante.jpg`: inicio del fabricante con la franja de aviso.
6. `06-menu-celular.jpg`: menú en el celular.

## 6. Pruebas
- **Backend:** 144 de 144 (3 nuevas en `VerComoTest`, con tokens reales).
- **Web:** `npm run build` correcto y `npm run lint` sin advertencias nuevas. En el navegador: menú del usuario, ver como fabricante y como comprador, cambios rechazados, chat y sesiones cerrados, volver a la cuenta, enlaces del Centro de control y del embudo, y ancho de celular.
- **Base de datos:** el script de Workbench, corrido dos veces sobre una base vacía, da lo mismo: 39 migraciones. La migración se deshace y se repite sin error.
- **Sin revisar:** el enlace de cada tarjeta de Reportes, uno por uno, y un celular real.

## 7. Pendiente de la misma reunión
V7 (carrito), V9 (impuestos) y V10 (pago fuera de la app): hechos después, en `CAMBIOS_PENDIENTES_REUNION.md`.
