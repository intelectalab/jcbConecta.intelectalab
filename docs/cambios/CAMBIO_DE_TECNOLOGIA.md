# Cambio de tecnología: PostgreSQL, Node y Next.js

Fecha: 25/12/2026. Primera parte. **Sin publicar:** el servidor de desarrollo sigue con Laravel, MySQL y la web anterior.

## 1. Cómo queda
```
Navegador -> Web (Next.js, 3010) -> API (Node, 4000) -> PostgreSQL y Redis
                                        |
                                        +-> Laravel (8000): rutas sin migrar -> PostgreSQL
```
Las rutas, las respuestas y los permisos son los mismos. Decisiones D-40 y D-41.

## 2. Estado por módulo

| Módulo | Web | API |
|---|---|---|
| Acceso, dos pasos, contraseña, ver como otro usuario | Next.js | Node |
| Menú, avisos y Mi cuenta | Next.js | Node (eliminar la cuenta sigue en Laravel) |
| Registro, empresas y catálogo | Next.js | Laravel, siguiente |
| Cotizaciones, órdenes y casos | Next.js | Laravel |
| Anticipos, pagos, membresías y trading | Next.js | Laravel |
| Almacén, envíos y exportación | Next.js | Laravel |
| Chat, WhatsApp y asistente | Next.js | Laravel |
| Paneles, reportes, equipo, configuración y papelera | Next.js | Laravel |

Van 28 de 263 rutas en Node. Al terminar se retiran Laravel, MySQL y la web anterior.

## 3. Arrancar en local
1. `infra`: copiar `.env.example` a `.env`, poner una clave y ejecutar `docker compose up -d`.
2. `jcb-conecta-backend`: migrar en PostgreSQL y copiar los datos con `php artisan base:copiar-a-postgres` (con las variables de `infra/.env` cargadas). MySQL solo se lee.
3. Laravel con `DB_CONNECTION=pgsql` hacia el puerto 5442: `php artisan serve`.
4. `jcb-conecta-api`: copiar `.env.example` a `.env` (misma `APP_KEY` que Laravel), `npm install` y `npm run dev`.
5. `jcb-conecta-web`: copiar `.env.example` a `.env`, `npm install` y `npm run dev`. Abrir `http://localhost:3010`.

La API y la web también corren en contenedores: `docker compose --profile app up -d --build` en `infra`.

## 4. Pasar una ruta a Node
1. Si cambió el contrato: `php artisan api:exportar-contrato`.
2. Escribirla en `src/rutas` con su prueba en `pruebas/`.
3. `npm run preparar-pruebas` (la primera vez) y `npm test`.
4. `npm run comparar -- <Laravel> <Node>` con sesiones de cada rol: no debe quedar ninguna diferencia.

## 5. Errores corregidos
- **E62 (grave, en la web publicada):** Fabricantes, Evaluación de fabricantes y Compradores no abrían, porque la entrega anterior quitó sus llamadas a la API. Los datos no se afectaron. `npm run lint` ahora detecta este tipo de error.
- **E63:** un enlace de pago incompleto mostraba un mensaje en inglés.

## 6. Pruebas
- **Laravel:** 170 de 170 en PostgreSQL y 170 de 170 en MySQL.
- **Copia de datos:** todas las filas iguales, comparadas una por una.
- **MySQL frente a PostgreSQL:** 608 consultas iguales.
- **API en Node:** 27 de 27 pruebas. Laravel frente a Node con cuatro roles: 642 de 644 consultas iguales; las otras dos son el registro de actividad y un contador de visitas, que la propia comparación movía.
- **Web:** las 80 pantallas de los cuatro roles muestran lo mismo que en la web anterior, sin errores; las de administrador, comprador y fabricante también caben en 360 px. Se probó el ingreso, el detalle de una orden, volver, salir y ver como otro usuario, también en contenedores.

**Sin probar:** guardar datos en cada módulo desde la web nueva, el envío real de correos desde Node y la carga con muchos usuarios.

## 7. Límites
- La web conserva sus pantallas en JavaScript; solo lo nuevo está en TypeScript.
- Las fechas se guardan en hora de Lima, como en Laravel. Pasarán a hora universal cuando se retire.
- Laravel no tiene contenedor propio, porque se va a retirar.

Capturas de la web nueva: `docs/capturas/cambio-tecnologia`.
