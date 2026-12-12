# F2-5 · Membresías y publicidad

Fecha: 11/12/2026. Verificado en local (MySQL 8.0 en Docker, PHP embebido, `npm run dev` y la app Android en el emulador).

Decisiones aplicadas de `docs/analisis/ANALISIS_FASE2.md`:
- **P-43 Pasarela:** todavía no hay proveedor. Se paga por transferencia con voucher. La tarjeta y la renovación automática se agregan cuando JCB contrate la pasarela.
- **P-44 Moneda:** precios en US$. Si se paga en soles, se usa el tipo de cambio que registra Finanzas y queda guardado en el cobro.
- **P-46 Cupones:** vigencia, usos máximos, a quién aplica y una vez por empresa, salvo «todos los cobros».
- **P-48 Publicidad:** precio por día por espacio, JCB aprueba, vence sola, JCB fija el orden o rotan, siempre con la etiqueta «Publicidad».
- El cliente autorizó decidir los detalles. Quedaron como **D-6 a D-14** en el análisis («Diseño de F2-5»).

## 1. Qué se construyó

### Mi membresía (comprador y fabricante, web y app Android)
- **Pagar un plan:**
  - Cada plan con precio tiene «Pagar el plan …». El plan que ya pagas tiene «Renovar».
  - En el formulario eliges:
    - los meses (1, 3, 6 o 12);
    - la moneda (dólares, o soles si Finanzas registró un tipo de cambio);
    - un cupón, si tienes.
  - El total lo calcula el sistema y se muestra antes de pagar.
  - Transfieres a la cuenta de JCB y registras la referencia, la fecha y el voucher (PDF o imagen).
  - El cobro queda «Por verificar» y JCB activa el plan al aprobarlo.
- **Renovar el mismo plan:** los meses se suman desde la fecha en que vence. Pagar otro plan lo cambia el día en que JCB aprueba.
- **Vencimiento:**
  - La pantalla muestra hasta cuándo rige tu plan.
  - Se avisa 7 días antes y 1 día antes (campana, correo y push).
  - Al vencer, la empresa vuelve al plan gratis sin perder sus datos.
  - Un plan que JCB asignó a mano (desde Compradores o Fabricantes) no vence.
- **Premio de referidos vigente:**
  - Si pagas un plan igual o menor que el del premio, el premio sigue y el plan pagado queda como tu plan base.
  - Si pagas uno mayor, el premio termina.
- **Historial «Mis pagos de membresía»:**
  - Tarjetas que filtran: Aprobados, Por verificar y Rechazados (con el motivo). También hay filtros y búsqueda.
  - Cada pago muestra el periodo que cubrió, el monto en su moneda, el cupón y el voucher.
  - Un pago por verificar se puede anular, y su cupón queda libre.
- **Un pago por verificar a la vez.** El plan gratis no se paga: es al que se vuelve al vencer.

### Membresías (JCB)
La pantalla pasa a tener cuatro pestañas:
- **Cobros:**
  - Tarjetas que filtran: Por verificar, Aprobados, Con cupón y Rechazados. Además, «Vencen en 7 días», que es informativa.
  - Filtros por estado, tipo, plan y moneda.
  - Se ve el voucher. «Aprobar» aplica el plan con su vigencia; «Rechazar» pide el motivo, que la empresa ve.
  - Aprobar o rechazar pide el nivel «Aprobar». Lo tienen Administración, Gerencia y Finanzas: Finanzas pasa de «Editar» a «Aprobar», como dice el flujo 3.1.
- **Planes:** la edición de precios y límites de siempre.
- **Cupones:**
  - Crear y editar con código, descuento, descripción, vigencia, usos máximos (empresas distintas), a quién aplica, «todos los cobros» y activo.
  - Un cupón usado no cambia su código ni su descuento, y no se borra: se desactiva. Uno sin usos se elimina y vuelve desde la Papelera.
- **Tipo de cambio:** Finanzas registra cuántos soles vale 1 US$. Los pagos en soles usan el último.
- Las solicitudes de cambio de plan de la Fase 1 pasaron a ser cobros (CB-0001…).

### Publicidad (JCB)
Módulo nuevo en Plataforma. Administración y Gerencia tienen «Aprobar», Comercial «Editar» y Finanzas «Ver».
- **Espacios:**
  - Banner del catálogo: 3 marcas a la vez.
  - Destacado por categoría: 1 marca por categoría.
  - Primeros resultados de búsqueda: hasta 5 marcas.
  - Cada espacio tiene precio por día, cupos, descripción y activo, y muestra su ocupación de hoy.
  - **Los precios cargados (US$ 10, 8 y 5 por día) son de referencia: JCB debe fijarlos antes de usarlo.**
- **Contrataciones:**
  - Tarjetas que filtran: Por aprobar, Activas, Programadas y Vencidas. También hay filtros y búsqueda.
  - Al aprobar se revisa el cupo de esas fechas. Si la fecha de inicio ya pasó, empieza ese día con los mismos días.
  - «Rechazar» pide el motivo.
- **Orden de exposición:** las marcas con número se muestran primero; las demás rotan al azar en cada carga.

### Mi publicidad (fabricante, web y app Android)
- **Contratar un espacio:** el fabricante elige la categoría (si el espacio es por categoría), la fecha de inicio (hasta 60 días adelante) y 7, 15 o 30 días, y paga con voucher, igual que la membresía.
- **Requisitos:** empresa aprobada y al menos un producto publicado (en esa categoría, si aplica). Además, que el espacio tenga cupo en esas fechas y que no tenga ya ese espacio en fechas que se cruzan.
- **Mis contrataciones:** tarjetas Activas, Programadas, Por verificar y Terminadas. Una solicitud por verificar se puede cancelar (el pago queda anulado).
- **Avisos al fabricante:** cuando se aprueba, cuando empieza a mostrarse y cuando termina.

### Lo que ve el comprador (web y app Android)
- **Banner:** hasta 3 marcas arriba del catálogo, con la foto de un producto, rubro, ciudad y número de productos. Al tocarla se abre su perfil.
- **Categoría:** al filtrar por una categoría, arriba aparece su marca destacada.
- **Búsqueda:** al buscar un texto con el orden «Más recomendados», los productos de las marcas contratadas van primero.
- Todo lleva la etiqueta **«Publicidad»**. «Recomendados para mí» y las recomendaciones no cambian.

### Tarea diaria
`membresias:vencer` (00:20):
- devuelve al plan gratis los planes pagados vencidos;
- avisa 7 días y 1 día antes del vencimiento;
- guarda el estado de la publicidad (Activa o Vencida) y avisa al fabricante.

En el servidor la ejecuta el cron `schedule:run`, que ya existe.

## 2. Archivos

### Backend
| Archivo | Cambio |
|---|---|
| `database/migrations/2026_12_21_100000_crear_membresias_publicidad_f2_5.php` | Tablas `tipos_cambio`, `cupones`, `cobros`, `espacios_publicidad` y `contrataciones_publicidad`, y `plan_hasta` en compradores y fabricantes. |
| `database/migrations/2026_12_21_100100_datos_iniciales_f2_5.php` | Espacios, módulos «Publicidad» y «Mi publicidad», permisos, Finanzas «Aprobar» en Membresías (una vez) y copia de las solicitudes de plan a cobros. |
| `app/Models/Cobro.php`, `Cupon.php`, `TipoCambio.php`, `EspacioPublicidad.php`, `ContratacionPublicidad.php` | Modelos nuevos. Cobros y contrataciones no se borran (se anulan, cancelan o rechazan). |
| `app/Services/CobroService.php` | Validación del cupón, cálculo de montos y soles, registro del cobro con voucher, anulación y permiso para ver el voucher. |
| `app/Services/MembresiaService.php` | Pago, aprobación con vigencia, rechazo, periodo de renovación, premio vigente y vencimiento diario. |
| `app/Services/PublicidadService.php` | Contratación con validación de cupo, aprobación, rechazo, cancelación, orden, vencimiento y exposición en el catálogo. |
| `app/Services/CatalogoService.php`, `CatalogoController.php` | El catálogo devuelve la publicidad (banner y categoría) y marca los productos de «Primeros resultados». |
| `MembresiaController`, `MiEmpresaController`, `PublicidadController`, `MiPublicidadController`, `CobroController` | Rutas nuevas (ver `routes/api.php`), declaradas en `config/permisos_rutas.php`. Aprobar y rechazar en `config/niveles_rutas.php`. |
| `app/Console/Commands/VencerMembresias.php`, `routes/console.php` | Tarea diaria `membresias:vencer`. |
| `config/membresias.php`, `.env.example` | `PAGO_INSTRUCCIONES`: datos de la cuenta de JCB para la transferencia. |
| `config/notificaciones.php` | Aviso nuevo «Membresía y publicidad: pagos y vencimientos». |
| `config/papelera.php` | Cupones en la Papelera. |
| `tests/Feature/MembresiasPublicidadTest.php` | 7 pruebas nuevas. `EmpresasTest` pasa al pago con voucher. |

### Web
| Archivo | Cambio |
|---|---|
| `views/membresias/Membresias.jsx` | Pestañas Cobros, Planes, Cupones y Tipo de cambio. |
| `views/miempresa/MiMembresia.jsx`, `components/membresias/ModalPagarPlan.jsx` | Pago, renovación, vencimiento e historial. |
| `views/publicidad/Publicidad.jsx`, `views/publicidad/MiPublicidad.jsx` | Módulos nuevos. |
| `components/cobros/FormularioPago.jsx` | Moneda, resumen y datos de la transferencia, comunes a ambos pagos. |
| `components/catalogo/BannerPublicidad.jsx`, `TarjetaProducto.jsx`, `views/catalogo/Catalogo.jsx` | Banner y etiqueta «Publicidad». |
| `hooks/useMembresias.js`, `hooks/usePublicidad.js`, `services/membresias.js`, `services/publicidad.js` | Llamadas a la API. |
| `ayuda/contenido/*.js` | Ayuda de Membresías, Mi membresía, Publicidad, Mi publicidad y Catálogo. |

### App Android
| Archivo | Cambio |
|---|---|
| `lib/pantallas/cuenta/pagos.dart` | Pago del plan, historial de pagos, Mi publicidad y formulario de contratación. |
| `lib/pantallas/cuenta/red.dart` | Mi membresía con vencimiento, «Pagar» o «Renovar» e historial. |
| `lib/datos/cuenta.dart`, `lib/datos/comercial.dart`, `lib/estado/cuenta.dart` | Datos y llamadas de cobros y publicidad; publicidad en el catálogo. |
| `lib/widgets/comercial.dart`, `lib/pantallas/catalogo/productos.dart` | Banner de marcas y etiqueta «Publicidad». |
| `lib/core/tema.dart`, `lib/widgets/marco.dart` | Los formularios usan el título chico, para que entre completo (por ejemplo «Contratar banner del catálogo»). |
| `test/app_test.dart`, `test/api_simulada.dart` | 3 pruebas nuevas; la de membresía pasa al pago con voucher. |

### Base de datos
5 tablas, 2 columnas, 3 espacios, 2 módulos y 5 permisos. Están en:
- `docs/DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql`, sección 24;
- `docs/ACTUALIZACION_BD_WORKBENCH.sql`, cambio 016.

## 3. Capturas (`docs/capturas/f2-5`)
| Captura | Qué muestra |
|---|---|
| `01-membresias-cobros.jpg` | Cobros por verificar, con cupón y en soles. |
| `02-aprobar-cobro.jpg` y `03-cobro-aprobado.jpg` | Aprobación y vigencia aplicada (hasta el 10 mar 2027). |
| `04-publicidad-por-aprobar.jpg` y `05-publicidad-activa.jpg` | Espacios con precio y ocupación, contrataciones antes y después de aprobar. |
| `06-catalogo-con-publicidad.jpg` | Banner y producto con la etiqueta «Publicidad» al buscar «Polo». |
| `07-mi-membresia.jpg` y `08-pagar-plan.jpg` | Premio vigente con el plan pagado de base; renovación en soles con cupón ya usado. |
| `09-mi-publicidad.jpg` y `10-contratar-espacio.jpg` | Mi publicidad del fabricante y el formulario. |
| `11-cupones.jpg` y `12-tipo-de-cambio.jpg` | Cupones y tipo de cambio. |
| `app-01` a `app-07` | Lo mismo en la app Android: catálogo con banner, Mi membresía, historial, renovar, Mi publicidad y contratar. |

## 4. Pruebas
- **Backend:** `php artisan test`, 129 pruebas: las 7 nuevas de membresías y publicidad, y `EmpresasTest` ya en el pago con voucher.
- **App:** `flutter analyze` sin observaciones y `flutter test` 69 de 69.
- **Web:** `npm run build` correcto. `npm run lint` solo da advertencias del mismo tipo que el resto del código.
- **Script de Workbench:** se corrió dos veces sobre una base vacía. Dio 82 tablas, 33 migraciones, 52 módulos, 152 permisos (60 con «Aprobar») y 3 espacios, y el mismo esquema que dejan las migraciones (solo cambia el orden de tres índices).

## 5. Pendiente para usarlo de verdad
- **Datos de la cuenta de JCB** en `PAGO_INSTRUCCIONES` (servidor). Mientras no estén, la pantalla pide transferir «a la cuenta que te indicó tu asesor».
- **Precios de los espacios de publicidad:** los cargados son de referencia.
- **Pasarela de pago (P-43):** con ella llegan la tarjeta, la renovación automática y la tabla `suscripciones`.
