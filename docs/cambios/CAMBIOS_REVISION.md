# Correcciones de la revisión general (E7 a E35)

Fecha: 07/12/2026. Sin desplegar y sin commits.

Este documento recoge cómo se corrigieron los hallazgos de `docs/analisis/REVISION_GENERAL.md`. Se respetó el orden propuesto en cinco lotes.

## Resultado
- **Pruebas:** 91 de 91 (eran 77; se agregan 14 para las reglas nuevas, y luego se ampliaron con los ajustes posteriores).
- **Build del frontend:** correcto.
- **Navegador:** se revisaron con datos reales las 56 pantallas del menú (26 de JCB, 16 del comprador y 14 del fabricante). Todas cargan y la consola no muestra errores.
- **SQL:** se agregó la sección 17 al SQL documentado. Se validó sobre una copia de la base: reversión, cambio aplicado dos veces y verificación.

## Lote 1 · Fugas de datos y operaciones duplicadas
| Código | Corrección |
|---|---|
| E7 | El expediente ya no envía el anticipo del comprador al fabricante. |
| E8 | **Q4**, propuesta aplicada por defecto: en la modalidad B el comprador ve solo su total. Las escalas no se muestran. Si la orden ya existe, el comprador ve su precio unitario de reventa. |
| E9 | `Boton` respeta `disabled` aunque el componente reciba otras propiedades. |

## Lote 2 · Ingreso y segundo factor
| Código | Corrección |
|---|---|
| E10 | Tres límites de ingreso: correo con IP (5 intentos), correo desde cualquier IP (10 intentos y bloqueo de 15 minutos) e IP con cualquier correo (20 por minuto). Cuando se bloquea la cuenta, el usuario recibe un aviso por correo y el bloqueo queda en la bitácora. El tiempo de respuesta es el mismo exista o no el correo. |
| E11 | El segundo paso admite 5 códigos errados. Después se bloquea por 15 minutos y se revoca el token temporal. Un código ya usado no se acepta otra vez (`users.two_factor_ultimo_paso`). |

## Lote 3 · Reglas de negocio y funciones rotas
| Código | Corrección |
|---|---|
| E12 | Un anticipo solo se vincula si cubre lo que pide la condición de pago. La ventana "Vincular" deshabilita las órdenes que el anticipo no cubre. |
| E13 | El filtro de contacto se aplica al nombre y la descripción de los productos y a la guía de la muestra. |
| E14 | La carga de la red en el Centro de control usa la misma regla que Planificación. |
| E15 | Los errores 405, 413, 419, 429, 503 y 5xx, y los enlaces de archivo vencidos, responden en español. |
| E16 | Si el envío falla, el chat conserva el texto y muestra el aviso. Si no cargan las conversaciones, se muestra el error con "Reintentar". |
| E17 | El buscador global encuentra órdenes y cotizaciones. El comprador abre la ficha desde el buscador. |
| E18 | "Solicitar mis datos" abre un ticket de soporte. |
| E19 | Los formularios con archivo envían los campos vacíos, de modo que se puede borrar un dato. |
| E20 | Los enlaces de Membresía y Plan actual aparecen solo si el rol tiene el módulo. Tras ingresar, la primera pantalla es la de Inicio del menú. |

## Lote 4 · Reglas obligatorias
| Código | Corrección |
|---|---|
| E21 | Las evaluaciones del fabricante tienen borrado lógico y se borran y restauran en cascada con el fabricante. |
| E22 | Nueve umbrales pasan a **Configuración > Reglas de operación**: días de atraso, plazo de incidencias, documentos y puntaje para aprobar, validez de la cotización, vigencia de la invitación, umbrales de capacidad y descuento sugerido en contraofertas. Los textos con el plazo de incidencias (términos, preguntas frecuentes y ventana de incidencia) toman el valor configurado. La API entrega el nivel de capacidad (`alto`, `medio` o `normal`) y la pantalla solo lo colorea. |
| E23 | Catálogo único de estados. El backend usa las constantes de los modelos y se agregaron las que faltaban: hitos Completado / En curso / Pendiente, saldo Pagado / Por cobrar / Programado y recepción. El frontend compara con `utils/estados.js`. Al cambiar el estado de una empresa, su evento `updated` habilita o bloquea a sus usuarios. "Pedir información" a un fabricante que ya está En revisión también habilita a quien aún no tenía acceso. |
| E24 | El fabricante indica si sus precios incluyen impuesto. Ese indicador se guarda en la cotización y en cada escala. La contraoferta siempre es sin impuesto. Los totales, las órdenes y lo que se muestra se calculan sin impuesto con la tasa configurada, igual que en los productos. |
| E25 | Formato único de montos en avisos, bitácora y mensajes: `US$ 12,500.00`. La capacidad de la ficha sale como `10,000 u.` |

## Lote 5 · Robustez y detalles
| Código | Corrección |
|---|---|
| E26 | Un duplicado en la base responde 422 con un mensaje en español. Aceptar una cotización bloquea la fila. El límite mensual de cotizaciones se revisa con la fila del comprador bloqueada. |
| E27 | Se agregaron máximos a escalas, precio del filtro, límites y capacidad de los planes, capacidad del producto y duración del video. Un pedido no puede superar 10,000,000 u. y el total (con el mayor porcentaje de JCB) no puede superar US$ 9,999,999,999.99. Esto se revisa al cotizar y al contraofertar. |
| E28 | Las descargas de comprobantes y documentos arman la cabecera con `HeaderUtils::makeDisposition`, que admite tildes y caracteres especiales. |
| E29 | Los documentos se guardan con la extensión que corresponde a su contenido real. |
| E30 | Cada conversación que JCB lee en Chat · revisión queda en la bitácora. |
| E31 | La recomendación responde con un mensaje neutro y admite hasta 20 por hora. |
| E32 | Los ingresos al almacén no pueden superar la cantidad de la orden. |
| E33 | La Papelera suma **Fotos de productos**, **Variantes de productos** y **Documentos de empresas**. No se restaura si choca con lo vigente: producto borrado, ya hay 4 fotos, la variante está repetida o ya hay un documento vigente del mismo tipo. "Primeros pasos" se desmarca sin borrar la fila. |
| E34 | Chat y Mi cuenta muestran el error con "Reintentar". El premio vacío ya no se envía como 0. El texto de WhatsApp usa `VITE_APP_NAME`. Las vistas previas de fotos liberan memoria. Se corrigió el texto de Equipo y permisos (P-05). Los límites de archivo salen de `utils/limitesArchivo.js`, igual que en el backend: imágenes 5 MB, PDF 10 MB (también en comprobantes y evidencias) y video 100 MB. Los símbolos ⇄ y → se reemplazaron por iconos lucide (componente `Par`). |
| E35 | Ninguna pantalla ni componente llama a `services/`. Las llamadas pasan por hooks: `useLogistica`, `usePaneles`, `useReferidos`, `useSoporte`, `useCatalogoAdmin` y `useArchivos`, además de los hooks existentes ampliados. |

## Ajustes posteriores (revisión de código y limpieza)
- **Precio sin impuesto congelado en la orden.**
  - La orden de compra, la proforma y la factura comercial mostraban el precio con impuesto al lado de un importe sin impuesto.
  - Ahora todo usa `Orden::precioSinImpuesto()`, que sale del valor de la mercadería calculado al aceptar; el expediente también.
  - Ese precio no cambia si después se modifica la tasa de impuesto.
- **Plazo de incidencias congelado en la orden** (`ordenes.horas_incidencia`).
  - Se fija al crear la orden.
  - Los términos aceptados y el plazo para reportar ya no cambian si después se modifica la configuración.
  - Las órdenes anteriores quedaron con el plazo vigente (72 h).
- **El límite del total (E27)** se calcula con el precio sin impuesto.
- **Foto restaurada desde la Papelera:** si otra foto ocupa su posición, pasa al final y no quedan dos fotos principales.
- **Umbrales de capacidad:** Configuración no permite que el umbral medio quede igual o por encima del alto.
- **Limpieza:**
  - Los parámetros de configuración se leen una sola vez por petición.
  - Hay una sola fórmula de impuesto.
  - La Papelera, el listado de cotizaciones y el buscador cargan sus relaciones de una vez.
  - Se unificaron:
    - la descarga de archivos privados;
    - la regla de si un anticipo cubre la orden;
    - el límite de imágenes;
    - el estado de las muestras.
  - Se quitó el mensaje "5 MB" de los comprobantes, que contradecía el límite de PDF de 10 MB.

## Decisiones tomadas al corregir
- **E24.** Se siguió la misma pauta que los productos: se guarda el precio como lo ingresó el fabricante, junto con el indicador. Las órdenes guardan ese precio y ese indicador, pero sus montos se calculan sin impuesto.
- **E33.** Las escalas de precio **no** se agregaron a la Papelera. Restaurar una escala cambiaría una cotización ya enviada al comprador. Quedan guardadas con borrado lógico como historial.
- **E26.** Se eligió un tratamiento global del duplicado en lugar de uno por pantalla. Las cinco acciones señaladas (aceptar, contraoferta, calificar, recepción y vincular) ya están protegidas por un índice único.
- **E28.** Los PDF generados con dompdf ya armaban bien la cabecera, así que no se tocaron.

## Base de datos
- Migración `2026_12_14_100000_ajustes_revision_general`, repetible: `users.two_factor_ultimo_paso`, `fabricante_evaluaciones.deleted_at`, `precio_incluye_impuesto` en `cotizacion_escalas` y `contraofertas`, `primeros_pasos.completado_at` nulable, `ordenes.horas_incidencia` y los 9 parámetros de "Reglas de operación".
- SQL: `docs/DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql`, sección 17.

## Datos de prueba creados en la base local
Para verificar E24 en el navegador se creó la cotización **CT-0003**: la solicitó el comprador de prueba y el fabricante de prueba la respondió con 5.66 con impuesto. El comprador la ve a US$ 4.80 sin impuesto, con un total de US$ 2,880.00. Sigue en estado Respondida.

## Capturas
`docs/capturas/revision/`:
1. `01_configuracion_reglas.jpg`: grupo "Reglas de operación".
2. `02_papelera_entidades.jpg`: pestañas nuevas de la Papelera.
3. `03_chat_revision_icono.jpg`: icono lucide entre comprador y fabricante.
4. `04_responder_con_impuesto.jpg`: el fabricante indica que sus precios incluyen impuesto.
5. `05_comprador_ve_sin_impuesto.jpg`: el comprador ve precio, escalas y contraoferta sugerida sin impuesto.
