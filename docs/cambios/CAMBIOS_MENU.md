# Menú lateral con grupos plegables

Fecha: 10/12/2026. Pedido del cliente: poder comprimir los grupos de módulos del menú lateral.

## 1. Qué cambió

- El título de cada grupo es un botón. Al pulsarlo, el grupo se pliega o se despliega; la flecha indica el estado.
- Los grupos plegados se guardan en el navegador (`localStorage`, clave `jcb_menu_plegados`). Al volver a entrar desde el mismo navegador, el menú queda igual. En otro navegador o equipo empieza todo desplegado.
- Un grupo plegado sigue mostrando la pantalla abierta, para no perder la ubicación.
- Si un grupo plegado tiene módulos con pendientes, su título muestra la suma.
- Con el menú contraído a solo iconos no hay títulos de grupo, así que se ven todos los módulos, como antes.
- Accesibilidad: el título usa `aria-expanded` y `aria-controls`, se maneja con el teclado y la flecha no se anima si el sistema pide reducir el movimiento.

Archivo: `jcb-conecta-frontend/src/components/Sidebar.jsx`. Sin cambios en la base de datos ni en la API.

## 2. Verificación

En local, con un usuario administrador temporal (borrado al terminar):
- plegar «Operación» deja visible solo «Pagos y registro económico», que era la pantalla abierta;
- plegar «Plataforma» la oculta entera;
- al recargar, los dos grupos siguen plegados;
- con el menú contraído se ven los 28 módulos y ningún título de grupo.

## 3. Capturas

- `docs/capturas/menu/01-grupos-plegados.jpg`: «Operación» y «Plataforma» plegados, «Control» desplegado.
