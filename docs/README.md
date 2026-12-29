# Documentación de JCB CONECTA

Índice de la carpeta `docs`. Actualizado el 27/12/2026.

## 1. Entregables (`entregables/`)

Los documentos listos para enviar o subir. Se generan desde `fuentes/`; no se editan a mano.

| Documento | Archivo | Para quién |
|---|---|---|
| Informe del proyecto de desarrollo de software | `Informe_Proyecto_Desarrollo_Software_JCB_Conecta.docx` / `.pdf` | Cliente y dirección: problema, requisitos, diseño, módulos con capturas, pruebas, hallazgos y estado. |
| Cambios de la reunión del 22/12/2026 | `Cambios_JCB_Conecta_Reunion_22_12.docx` / `.pdf` | Cliente y dirección: qué se hizo de cada pedido, con capturas, y lo que falta de JCB. |
| Documentación técnica | `documentacion-tecnica.docx` / `.pdf` | Equipo técnico: arquitectura, código, modelo de datos, API, seguridad, flujos, configuración y operación. |
| Manual de uso | `MANUAL_DE_USO.pdf` | Usuarios de JCB, compradores y fabricantes, con capturas por pantalla. |
| Guía de instalación | `GUIA_DE_INSTALACION.pdf` | Quien instala o actualiza el sistema: local, servidor, actualización, respaldos y problemas frecuentes. |
| Script de base de datos para Workbench | `ACTUALIZACION_BD_WORKBENCH.sql` | Sistema anterior (MySQL). La base actual está en `jcb-conecta-api/base` y la API la aplica al arrancar. |
| Detalle de cambios de base de datos | `DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql` | Sistema anterior (MySQL): cada cambio de la base, por entrega. |

Los dos `.sql` de `entregables/` son copias. Los originales, que son los que se mantienen, están en la raíz de `docs/`.

## 2. Documentos vivos (raíz de `docs/`)

- `NOTAS_VERSION.md`: qué trae cada entrega y si ya está publicada.
- `DESPLIEGUE.md`: cómo está montado el servidor de desarrollo y cómo se actualiza.
- `DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql`: cada cambio de base de datos se documenta aquí al hacer la entrega.
- `ACTUALIZACION_BD_WORKBENCH.sql`: script repetible equivalente a todas las migraciones. Se regenera cuando cambian las migraciones (ver la sección 5).

## 3. Análisis (`analisis/`)

- `ANALISIS_PROTOTIPO.md`: análisis aprobado de la Fase 1 (preguntas P-01 a P-42, entregas E0 a E6).
- `ANALISIS_FASE2.md`: análisis aprobado de la Fase 2 (preguntas P-43 a P-62, entregas F2-1 a F2-6).
- `REVISION_GENERAL.md`: revisión general con los hallazgos E7 a E35.
- `ANALISIS_APP_MOVIL.md`: app en Google Play y App Store hecha en Flutter (preguntas P-63 a P-78, entregas APP-1 a APP-8). Versión 2 aprobada el 10/12/2026. Código en `jcb-conecta-app`.

## 4. Cambios por entrega (`cambios/`) y capturas (`capturas/`)

Un documento por entrega, con lo construido, las diferencias con el prototipo, la verificación y las capturas. Las capturas de cada entrega están en `capturas/<entrega>/`.

| Entrega | Documento | Capturas |
|---|---|---|
| E0 Base | `cambios/CAMBIOS_E0.md` | `capturas/e0` |
| E1 Empresas | `cambios/CAMBIOS_E1.md` | `capturas/e1` |
| E2 Catálogo | `cambios/CAMBIOS_E2.md` | `capturas/e2` |
| E3 Motor comercial | `cambios/CAMBIOS_E3.md` | `capturas/e3` |
| E4 Operación | `cambios/CAMBIOS_E4.md` | `capturas/e4` |
| E5 Logística y finanzas | `cambios/CAMBIOS_E5.md` | `capturas/e5` |
| E6 Paneles y red | `cambios/CAMBIOS_E6.md` | `capturas/e6` |
| Revisión general (E7 a E35) | `cambios/CAMBIOS_REVISION.md` | `capturas/revision` |
| Diseño de marca | `cambios/CAMBIOS_DISENO.md` | `capturas/diseno` |
| F2-1 Control interno y postventa | `cambios/CAMBIOS_F2_1.md` | `capturas/f2-1` |
| Autoayuda, filtros y tarjetas (etapas 1 a 3) | `cambios/CAMBIOS_AUTOAYUDA.md` | `capturas/autoayuda` |
| F2-2 Pagos al fabricante y trading | `cambios/CAMBIOS_F2_2.md` | `capturas/f2-2` |
| Menú lateral con grupos plegables | `cambios/CAMBIOS_MENU.md` | `capturas/menu` |
| App móvil APP-1 Base (Flutter) | `cambios/CAMBIOS_APP_1.md` | `capturas/app-1` |
| App móvil APP-2 Comercial del comprador | `cambios/CAMBIOS_APP_2.md` | `capturas/app-2` |
| App móvil APP-3 Comercial del fabricante | `cambios/CAMBIOS_APP_3.md` | `capturas/app-3` |
| App móvil APP-4 Operación | `cambios/CAMBIOS_APP_4.md` | `capturas/app-4` |
| App móvil APP-5 Cuenta y red | `cambios/CAMBIOS_APP_5.md` | `capturas/app-5` |
| App móvil APP-6 Requisitos de tiendas | `cambios/CAMBIOS_APP_6.md` | `capturas/app-6` |
| App móvil APP-7 Notificaciones push | `cambios/CAMBIOS_APP_7.md` | `capturas/app-7` |
| App móvil APP-9 Aspecto de aplicación nativa | `cambios/CAMBIOS_APP_9.md` | `capturas/app-9` |
| F2-3 Almacén: inspección, Kardex, ajustes y reversos | `cambios/CAMBIOS_F2_3.md` | `capturas/f2-3` |
| F2-4 Exportación: consolidados, documentos y seguimiento | `cambios/CAMBIOS_F2_4.md` | `capturas/f2-4` |
| F2-5 Membresías y publicidad: cobros con voucher, cupones y espacios | `cambios/CAMBIOS_F2_5.md` | `capturas/f2-5` |
| F2-6 Atención y comunicación: asistente, WhatsApp e indicadores | `cambios/CAMBIOS_F2_6.md` | `capturas/f2-6` |
| Actualización web (E44 a E50): acciones y PDF de cotizaciones, botones, ventanas, ficha del producto y visor | `cambios/CAMBIOS_ACTUALIZACION_WEB.md` | `capturas/actualizacion-web` |
| Pedidos de la reunión del 22/12 (V1 a V4): registro, ficha del producto, reclamos, tickets e historial | `cambios/CAMBIOS_REUNION_22_12.md` | `capturas/reunion-22-12` |
| Pedidos de la reunión del 22/12 (V5, V6 y V8): ver como otro usuario, menú del usuario y tarjetas con enlaces | `cambios/CAMBIOS_REUNION_22_12_V5_V8.md` | `capturas/reunion-22-12-v5-v8` |
| Diseño para todos y configuración simple o avanzada | `NOTAS_VERSION.md` (D-52 y D-53) | `capturas/configuracion-y-diseno` |
| Plantillas e indicaciones para los documentos de las empresas | `cambios/CAMBIOS_PLANTILLAS_DOCUMENTOS.md` | `capturas/plantillas-documentos` |
| Registro de empresas y pagos seguros (E52 a E61) | `cambios/CAMBIOS_REGISTRO_Y_PAGOS.md` | `capturas/registro-y-pagos` |
| Pendientes de la reunión del 22/12 (V7, V9 y V10): carrito, impuestos, enlace de pago y doble control del saldo | `cambios/CAMBIOS_PENDIENTES_REUNION.md` | `capturas/pendientes-reunion` |
| Interfaz viva: la demostración en la plataforma | `cambios/CAMBIOS_INTERFAZ_VIVA.md` | `capturas/interfaz-viva` |
| Cambio de tecnología (PostgreSQL, Node y Next.js) | `cambios/CAMBIO_DE_TECNOLOGIA.md` | `capturas/cambio-tecnologia` |

## 5. Fuentes y cómo regenerar (`fuentes/`)

Requisitos: Python con `python-docx` y `markdown`, Microsoft Word (para pasar los `.docx` a PDF) y Microsoft Edge (para pasar el HTML a PDF).

| Entregable | Fuente | Cómo se regenera |
|---|---|---|
| Cambios de la reunión del 22/12/2026 | `generar_cambios_reunion_22_12.py` | `python generar_cambios_reunion_22_12.py`, luego Word → PDF. |
| Documentación técnica | `generar_documentacion_tecnica.py` | `python generar_documentacion_tecnica.py`, luego Word → PDF. |
| Informe del proyecto | `generar_informe_proyecto.py` | `python generar_informe_proyecto.py`, luego Word → PDF. |
| Manual de uso | `MANUAL_DE_USO.md` | `python md_a_html.py MANUAL_DE_USO.md MANUAL_DE_USO.html`, luego Edge → PDF. |
| Guía de instalación | `GUIA_DE_INSTALACION.html` | Edge → PDF. |
| Script Workbench | `bd/generar.php` y `bd/*.sh` | Se migra una base de prueba con Laravel, `generar.php` lee su esquema final y escribe el script; `comparar.sh` y `prueba_par.sh` comprueban que el resultado coincide con `php artisan migrate`. |

Las funciones auxiliares para los documentos Word están en `comun_docx.py`.

Word → PDF (PowerShell):

```powershell
$w = New-Object -ComObject Word.Application; $d = $w.Documents.Open("<ruta.docx>", $false, $true); $d.SaveAs([ref]"<ruta.pdf>", [ref]17); $d.Close([ref]0); $w.Quit()
```

Edge → PDF:

```powershell
& "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --headless --disable-gpu --no-pdf-header-footer --print-to-pdf="<ruta.pdf>" "file:///<ruta.html>"
```

Ningún documento lleva contraseñas, claves ni valores del `.env`: las variables se nombran sin su valor.
