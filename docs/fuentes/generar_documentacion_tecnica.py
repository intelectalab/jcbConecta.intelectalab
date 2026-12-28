"""Genera docs/entregables/documentacion-tecnica.docx de JCB CONECTA.

Sigue la estructura de la documentación técnica de IntelectaLab, con los colores de la marca JCB.
Para el PDF se abre el .docx con Word y se guarda como PDF (formato 17).
"""
import os
import sys

from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Pt, RGBColor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comun_docx import (campo_pagina, estilo_titulos, nuevo_documento, parrafo, tabla as tabla_base,  # noqa: E402
                        vinetas)

DORADO = 'B88F51'         # acento del logo
DORADO_FUERTE = '916F3B'  # dorado legible sobre blanco
AZUL_NOCHE = '1B2430'     # base de la marca
GRIS = '404040'
CEBRA = 'F3F4F6'

CARPETA_DOCS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SALIDA = os.path.join(CARPETA_DOCS, 'entregables', 'documentacion-tecnica.docx')


def tabla(doc, encabezado, filas, anchos):
    return tabla_base(doc, encabezado, filas, anchos, fondo_encabezado=AZUL_NOCHE, cebra=CEBRA)


doc = nuevo_documento('Calibri', 10.5)
estilo_titulos(doc, 'Calibri', AZUL_NOCHE, DORADO_FUERTE, 16, 12.5)

sec = doc.sections[0]
cab = sec.header.paragraphs[0]
r = cab.add_run('JCB CONECTA · Documentación técnica')
r.font.size = Pt(9)
r.font.color.rgb = RGBColor.from_string('7F7F7F')
pie = sec.footer.paragraphs[0]
pie.alignment = WD_ALIGN_PARAGRAPH.RIGHT
campo_pagina(pie)

# ------------------------------------------------------------------ portada
parrafo(doc, 'DOCUMENTACIÓN TÉCNICA', 22, True, AZUL_NOCHE, despues=2)
parrafo(doc, 'JCB CONECTA', 16, True, DORADO_FUERTE, despues=2)
parrafo(doc, 'Plataforma B2B que conecta compradores del exterior con fabricantes textiles de Gamarra: catálogo, '
        'cotizaciones, órdenes con hitos, anticipos, pagos al fabricante, logística y postventa', 12, col=GRIS, despues=10)
tabla(doc, ['Campo', 'Valor'], [
    ['Proyecto', 'JCB CONECTA'],
    ['Tipo de documento', 'Documentación técnica'],
    ['Versión del documento', '2.0'],
    ['Fecha de elaboración', '28/12/2026'],
    ['Versión del sistema', 'Fase 1 y Fase 2 completas, pedidos de la reunión del 22/12/2026, cambio de tecnología y diseño general. Rama main. Estructura de la base hasta 0005_diseno_general.sql.'],
    ['Plataforma', 'API en Node 22 con TypeScript y Fastify, web en Next.js 16 y React 19, PostgreSQL 17 y Redis 7. App Android en Flutter.'],
    ['Ambiente publicado', 'Servidor de desarrollo https://conecta-peru.intelectalab.com (rama main). No hay ambiente de '
     'producción todavía.'],
    ['Fuentes', 'Código de jcb-conecta-api, jcb-conecta-web y jcb-conecta-app, infra/, docs/analisis, docs/cambios, docs/NOTAS_VERSION.md y docs/DESPLIEGUE.md.'],
], [1.8, 4.7])
parrafo(doc, 'Este documento resume la construcción del sistema tal como está en la versión indicada. La estructura de la base '
        'está en jcb-conecta-api/base y el detalle de cada entrega, en docs/cambios/.', 9, col='595959')
doc.add_heading('Cambios de esta versión del documento', 2)
tabla(doc, ['Versión', 'Fecha', 'Sistema', 'Cambios'], [
    ['1.0', '10/12/2026', 'Fase 1, revisión general y Fase 2 hasta F2-2 (SQL sección 20)', 'Primera versión.'],
    ['2.0', '27/12/2026', 'Fase 2 completa, en Node, Next.js y PostgreSQL', 'Nueva arquitectura, base, API, instalación y operación. Se agregan '
     'almacén con Kardex, exportación, cobros, publicidad, asistente, WhatsApp, app Android y diseño general.'],
], [0.7, 0.9, 1.9, 3.0])

doc.add_heading('Contenido', 1)
vinetas(doc, ['Propósito y alcance', 'Resumen funcional', 'Arquitectura y stack', 'Estructura del código fuente',
              'Modelo de datos', 'API REST', 'Acceso y seguridad', 'Flujos principales', 'Estados del negocio',
              'Integraciones', 'Configuración (.env)', 'Instalación local y despliegue', 'Operación y mantenimiento',
              'Calidad y pruebas', 'Checklist de validación', 'Pendientes conocidos'], numerada=True)

# ------------------------------------------------------------------ 1
doc.add_heading('1. Propósito y alcance', 1)
parrafo(doc, 'JCB CONECTA es la plataforma con la que JCB intermedia la compra de prendas entre compradores del exterior '
        '(principalmente Venezuela) y fabricantes verificados de Gamarra (Lima). El comprador cotiza sobre el catálogo, '
        'acepta la cotización en una de dos modalidades comerciales y la orden avanza por seis hitos de seguimiento '
        '(TRADE PROTECT) hasta la entrega. JCB controla el anticipo del comprador (ADVANCE CONTROL), paga al fabricante, '
        'recibe la mercadería en su almacén, la embala y la envía.', alineacion='justificado')
parrafo(doc, 'Hay dos modalidades. En la A (Intermediación) el comprador paga el valor de la mercadería más una comisión. '
        'En la B (Trading) JCB compra y revende: el comprador paga el valor por (1 + margen). En ambas JCB paga al '
        'fabricante el valor completo, y el porcentaje queda congelado en la orden al aceptar (P-02, P-03, P-51).',
        alineacion='justificado')
parrafo(doc, 'El alcance construido cubre la Fase 1 del prototipo (docs/analisis/ANALISIS_PROTOTIPO.md) y las seis entregas de la '
        'Fase 2 (docs/analisis/ANALISIS_FASE2.md): control interno y postventa, pagos y trading, almacén, exportación, '
        'membresías y publicidad, y atención. Lo que falta depende de datos o cuentas de JCB (sección 16).', alineacion='justificado')
tabla(doc, ['Perfil', 'Quién', 'Qué hace'], [
    ['Administrador', 'Personal de JCB con acceso total', 'Todos los módulos internos con nivel Aprobar; su columna de '
     'la matriz de permisos no se edita.'],
    ['Gerencia, Comercial, Finanzas, Compras, Almacén, Exportaciones', 'Personal interno por área (6 roles)',
     'Los módulos que la matriz les asigna, cada uno con nivel Ver, Editar o Aprobar (P-47).'],
    ['Comprador', 'Empresa compradora (con RIF)', 'Catálogo, cotizaciones, órdenes, anticipos, estado de cuenta, '
     'proveedores, muestras, chat, reclamos, referidos y membresía.'],
    ['Fabricante', 'Taller de Gamarra (con RUC)', 'Productos, solicitudes de cotización, hitos de producción, '
     'planificación, clientes, Mis pagos y saldos, chat, reclamos, verificación y membresía.'],
    ['Público', 'Visitantes sin sesión', 'Ingreso, recuperación de contraseña, creación de cuenta y registro por '
     'invitación.'],
], [1.8, 1.8, 2.9])
parrafo(doc, 'Son 9 roles: 7 internos más Comprador y Fabricante. Los usuarios internos tienen verificación en dos pasos '
        'obligatoria. Cada empresa ve solo sus datos: las rutas de empresa usan siempre la empresa del usuario con sesión, '
        'nunca un identificador enviado por el frontend.', alineacion='justificado')

# ------------------------------------------------------------------ 2
doc.add_heading('2. Resumen funcional', 1)
tabla(doc, ['Área', 'Capacidad'], [
    ['Acceso', 'Ingreso con correo y contraseña, «Mantener sesión», dos pasos con app autenticadora (obligatoria para el '
     'personal de JCB), recuperación de contraseña por correo, creación de contraseña desde un enlace y aceptación de '
     'la política de privacidad.'],
    ['Registro de empresas', 'Crear cuenta en 4 pasos con documentos reales; invitación de fabricantes con enlace que '
     'vence; evaluación del fabricante con sus documentos y 4 criterios; aprobación de compradores.'],
    ['Membresías', '3 planes de comprador y 3 de fabricante con límites de cotizaciones, productos, video, recomendación y capacidad. La empresa paga por transferencia con voucher, en dólares o soles, con cupón si tiene; JCB verifica el pago y el plan se activa. Enlace para que pague otra persona sin ingresar.'],
    ['Catálogo', 'Productos con hasta 4 fotos, video con la duración del plan, variantes color por talla, especificaciones '
     'y precio con indicador de impuesto; moderación por JCB; catálogo, favoritos, recomendados, fabricantes verificados, '
     'recomendaciones con pesos y búsqueda global (Ctrl+K).'],
    ['Motor comercial', 'Cotización simple o por tallas y colores, respuesta con escalas de volumen, una contraoferta, '
     'aceptación con modalidad A o B, rechazo y vencimiento automático; muestras con courier y guía.'],
    ['Chat protegido', 'Conversación comprador-fabricante que retiene teléfonos, correos, canales externos y enlaces; '
     'revisión por JCB (aprobar ocultando o bloquear), apelaciones y supervisión registrada en la bitácora.'],
    ['Órdenes', 'Órdenes OC-AAMM-NNN con tabla y tablero, expediente 360° (Resumen, Costeo, Producción, Documentos, Pagos, '
     'Términos, Auditoría), seis hitos con fecha plan y real, términos aceptados por ambas partes, evidencias de '
     'producción, calificación del fabricante y documentos PDF.'],
    ['ADVANCE CONTROL', 'Anticipos del comprador: verificar, confirmar, vincular a la orden (solo si cubre la condición de '
     'pago), reembolsar (nivel Aprobar) y cerrar; «Aplicado» es automático al entregar.'],
    ['Logística', 'Recepción con inspección por puntos de control, Kardex por talla, color y lote, ajustes y reversos con aprobación, y fichas de embalaje y envío. La mercadería no sale con saldo pendiente del comprador.'],
    ['Exportación', 'Consolidados de varias órdenes al mismo destino, documentos de exportación, packing list y tracking por tramos que ve cada comprador.'],
    ['Publicidad', 'El fabricante contrata banner, destacado de categoría o primeros resultados; JCB aprueba el pago y fija precio, cupos y orden.'],
    ['Atención', 'Asistente por palabras clave con base de respuestas propia, tickets y avisos por WhatsApp (en modo de prueba).'],
    ['Pagos al fabricante', 'Solicitud (SP-), aprobación por otra persona con nivel Aprobar y registro del pago con '
     'comprobante; ajustes al saldo (AJ-) con aprobación; pagos parciales.'],
    ['Compras y trading', 'Cadena de 5 pasos para la modalidad B, desde la orden de compra nacional (ON-) hasta la '
     'factura de exportación; costo, venta, margen y dueño de la mercadería.'],
    ['Postventa', 'Casos RC- de tipo Reclamo, Devolución o Cancelación, con área responsable, plazo en días hábiles, '
     'conversación con evidencias y cancelación de órdenes con reembolso según la etapa.'],
    ['Finanzas del comprador', 'Mis anticipos, estado de cuenta (cargos, abonos, saldo por pagar y a favor) con Excel y '
     'PDF, Mis proveedores con «Recomprar».'],
    ['Paneles', 'Centro de control y Reportes (JCB) con exportación a Excel; Inicio del comprador y del fabricante; '
     'planificación y capacidad.'],
    ['Red y soporte', 'Recomienda y gana (código, puntos, premios y canje), programa de referidos (JCB), comunicados, '
     'preguntas frecuentes, primeros pasos y tickets TK-.'],
    ['Autoayuda', 'Botón «Ayuda» en todas las pantallas: para qué sirve, pasos, preguntas frecuentes y «Escribir a soporte», '
     'que crea un ticket. Filtros desplegables y tarjetas que filtran en todas las pantallas con listas.'],
    ['Administración', 'Equipo y permisos (matriz editable por nivel), «ver como» otro usuario en solo consulta, bitácora inmutable, papelera y configuración en vista simple o avanzada. El administrador publica el logo y los colores para todos.'],
    ['App Android', 'Todos los módulos de comprador y fabricante, sobre la misma API.'],
], [1.5, 5.0])

# ------------------------------------------------------------------ 3
doc.add_heading('3. Arquitectura y stack', 1)
parrafo(doc, 'Nginx recibe todo por HTTPS en un solo dominio: envía /api a la API (puerto 4000) y lo demás a la web (3010). La API usa '
        'PostgreSQL para los datos y Redis para límites y caché. Cada servicio corre en su contenedor. La web y la app Android '
        'consumen la misma API. CORS solo acepta el origen de FRONTEND_URL.', alineacion='justificado')
tabla(doc, ['Capa', 'Responsabilidad', 'Ubicación'], [
    ['Contrato', '266 rutas con su nombre, método, permiso y nivel. La API no arranca si falta implementar alguna.', 'src/contrato.json'],
    ['Entrada', 'Servidor Fastify, sesión, permisos, límites de uso y formato de errores.', 'src/app.ts, ruta.ts, sesion.ts, permisos.ts, limites.ts'],
    ['Rutas', 'Validación con mensajes en español y respuesta JSON, por área.', 'src/rutas'],
    ['Reglas del negocio', 'Un archivo por tema: ordenes, cotizaciones, anticipos, pagos, almacen, exportacion, cobros, casos, referidos y otros.', 'src/*.ts'],
    ['Datos', 'Consultas SQL con parámetros sobre pg. Las acciones usan una sola conexión por transacción (D-50).', 'src/base.ts'],
    ['Listas por páginas', 'Búsqueda, filtros, orden, tarjetas y conteos en el servidor (D-51).', 'src/paginas.ts'],
    ['Documentos', 'PDF con pdfmake.', 'src/documentos.ts, formatos.ts, pdf.ts'],
    ['Tareas', 'Vencimientos programados dentro de la API.', 'src/tareas.ts'],
    ['Estructura', 'Archivos SQL numerados que la API aplica al arrancar.', 'jcb-conecta-api/base'],
    ['Web', '60 archivos de pantallas, 110 componentes, 46 hooks y 25 servicios sobre una sola instancia de axios.', 'jcb-conecta-web/src'],
    ['Autoayuda', 'Contenido de ayuda por pantalla.', 'src/ayuda/contenido'],
], [1.3, 3.4, 1.8])
parrafo(doc, 'Flujo de una petición: pantalla → hook → servicio → axios (Authorization: Bearer) → nginx → Fastify → sesión → permiso y '
        'nivel → ruta → reglas del negocio → PostgreSQL → JSON → pantalla.', alineacion='justificado')
doc.add_heading('3.1 Decisiones de diseño', 2)
vinetas(doc, [
    'Los permisos se declaran en el contrato, no en cada ruta: consultar pide Ver, guardar pide Editar y lo indicado pide Aprobar.',
    'El menú se arma desde GET /api/menu según los módulos del rol. Ninguna pantalla llama a la API directamente: pasa por hooks.',
    'Borrado lógico en cascada; la Papelera restaura lo borrado. Bitácora de solo inserción.',
    'Montos calculados en centavos, sin decimales binarios. El precio sin impuesto, la comisión y los plazos quedan congelados en la orden.',
    'Umbrales del negocio en Configuración. La vista simple muestra los de uso frecuente y la avanzada, todos (D-53).',
    'Códigos visibles sin huecos (tabla secuencias): CT, OC, AN, MU, MV, LT, C, TK, RC, SP, AJ y ON, entre otros.',
    'Dinero dentro de transacciones con bloqueo de fila. Nadie aprueba lo que solicitó y un número de operación sirve para un solo pago (D-49).',
    'Dentro de una transacción se usa una sola conexión, para que muchas personas a la vez no congelen la plataforma (D-50). Toda relación lleva su índice. Las pruebas exigen ambas cosas.',
    'El diseño general (logo, colores, forma) se guarda en la base y lo publica solo el administrador; la web corrige los colores que no dejarían leer (D-52).',
    'Archivos en una carpeta privada: fotos, videos y evidencias con enlace firmado; documentos por la API con permiso.',
    'Sin colas ni procesos aparte: los avisos salen después de responder y las tareas corren en la API.',
])
doc.add_heading('3.2 Stack tecnológico', 2)
tabla(doc, ['Componente', 'Versión / valor'], [
    ['API', 'Node 22, TypeScript, Fastify 5, pg 8, ioredis 6, bcrypt 6, pdfmake 0.3, nodemailer'],
    ['Base de datos', 'PostgreSQL 17'],
    ['Caché y límites', 'Redis 7, sin guardar en disco'],
    ['Web', 'Next.js 16, React 19, Tailwind CSS 4, axios, lucide-react, recharts, exceljs (Excel en el navegador), oxlint'],
    ['App Android', 'Flutter 3.41, Riverpod 3 y go_router 17'],
    ['Tipografía', 'Archivo, incluida en el build, sin servicios externos'],
    ['Servidor', 'Ubuntu 24.04, Docker con Compose, nginx y certbot'],
], [1.8, 4.7])

# ------------------------------------------------------------------ 4
doc.add_heading('4. Estructura del código fuente', 1)
vinetas(doc, [
    ('jcb-conecta-api/', ' – API: src (reglas y contrato), src/rutas, base (estructura SQL), pruebas y herramientas.'),
    ('jcb-conecta-web/', ' – Web: src/app (direcciones), src/views (pantallas por área), src/components, src/hooks, src/services, src/context, src/ayuda y src/utils.'),
    ('jcb-conecta-app/', ' – App Android: lib/datos, lib/estado, lib/pantallas y test.'),
    ('infra/', ' – Contenedores, configuración de nginx y respaldo diario.'),
    ('docs/', ' – Análisis, cambios por entrega con capturas, notas de versión, despliegue y entregables.'),
    ('jcb-conecta-backend/ y jcb-conecta-frontend/', ' – Sistema anterior (Laravel y React con Vite), detenido desde el 26/12/2026. Su carpeta storage/app/private sigue guardando los archivos subidos.'),
])
tabla(doc, ['Bloque', 'API (src/rutas y reglas)', 'Web (views)'], [
    ['Acceso y cuenta', 'acceso, cuenta, inicio / sesion, dosPasos, totp, usuario, eliminarCuenta', 'auth, cuenta'],
    ['Administración', 'sistema / equipo, ajustes, diseno, feriados, papelera, bitacora', 'equipo, bitacora, configuracion, papelera'],
    ['Empresas', 'registro, empresas / empresas, registro', 'fabricantes, compradores, evaluacion, miempresa'],
    ['Catálogo', 'catalogo, productos / catalogo, productos, archivos, video', 'catalogo, productos'],
    ['Motor comercial y chat', 'cotizaciones, comunicacion / cotizaciones, chat, filtro', 'cotizaciones, chat, carrito'],
    ['Órdenes', 'ordenes / ordenes, expediente, anticipos, casos, tributos', 'ordenes, anticipos, planificacion, casos'],
    ['Logística y exportación', 'logistica / almacen, exportacion', 'recepcion, almacen, envios, exportacion'],
    ['Finanzas', 'pagos, membresias / pagos, trading, cobros, membresias, publicidad', 'pagos, trading, membresias, publicidad'],
    ['Paneles, red y soporte', 'paneles, comunicacion / paneles, referidos, soporte, avisos, correo, externos', 'panel, referidos, soporte'],
], [1.5, 3.0, 2.0])

# ------------------------------------------------------------------ 5
doc.add_heading('5. Modelo de datos', 1)
parrafo(doc, 'Una instalación nueva tiene 86 tablas en PostgreSQL. La estructura está en jcb-conecta-api/base, en archivos numerados: la API '
        'aplica al arrancar los que falten y los anota en la tabla estructura. Un cambio va siempre en un archivo nuevo. En el servidor '
        'de desarrollo quedan además siete tablas del sistema anterior que ya no se usan (cache, cache_locks, jobs, job_batches, failed_jobs, sessions '
        'y migrations).', alineacion='justificado')
tabla(doc, ['Grupo', 'Tablas'], [
    ['Seguridad y organización', 'users, roles, modulos, rol_modulo, personal_access_tokens, bitacora, configuracion, diseno, notificaciones, preferencias_notificacion, consentimientos, dispositivos, feriados, estructura, tareas_hechas'],
    ['Empresas', 'compradores, fabricantes, invitaciones, tipos_documento, empresa_documentos, evaluacion_criterios, fabricante_evaluaciones, direcciones_entrega'],
    ['Catálogo', 'categorias, productos, producto_imagenes, producto_variantes, producto_vistas, favoritos, carrito_items'],
    ['Motor comercial y chat', 'secuencias, cotizaciones, cotizacion_variantes, cotizacion_escalas, contraofertas, muestras, chat_hilos, chat_mensajes, chat_apelaciones'],
    ['Órdenes', 'ordenes, orden_hitos, orden_terminos, orden_evidencias, anticipos, calificaciones, casos, caso_mensajes, tributos'],
    ['Almacén y exportación', 'recepciones, puntos_control, inspecciones, inspeccion_puntos, ubicaciones, almacen_movimientos, envios, consolidados, consolidado_orden, consolidado_tramos, tramos_exportacion, documentos_exportacion'],
    ['Finanzas', 'pagos_fabricante, solicitudes_pago_fabricante, ajustes_fabricante, ordenes_compra_nacionales'],
    ['Membresías y publicidad', 'planes, solicitudes_plan, cobros, cupones, tipos_cambio, enlaces_pago, espacios_publicidad, contrataciones_publicidad'],
    ['Red y soporte', 'referidos, premios, canjes, tickets, ticket_mensajes, comunicados, primeros_pasos, conocimiento, consultas_asistente, plantillas_whatsapp, mensajes_whatsapp'],
], [1.7, 4.8])
tabla(doc, ['Archivo de estructura', 'Contenido'], [
    ['0001_inicial.sql', 'Todas las tablas, roles, módulos, permisos y datos iniciales. Se omite si la base viene del sistema anterior.'],
    ['0002_tareas_hechas.sql', 'Turnos de las tareas programadas.'],
    ['0003_operaciones_unicas.sql', 'Control de números de operación repetidos.'],
    ['0004_indices_de_relaciones.sql', '133 índices de relaciones.'],
    ['0005_diseno_general.sql', 'Diseño general y parámetros de la vista simple.'],
    ['0006_registro_comprador_sin_documentos.sql', 'El comprador se registra y se aprueba sin documentos.'],
], [2.4, 4.1])

# ------------------------------------------------------------------ 6
doc.add_heading('6. API REST', 1)
parrafo(doc, 'La API expone 266 rutas bajo /api: 112 GET, 113 POST, 16 PUT, 15 PATCH y 10 DELETE. 19 son públicas. Convenciones:')
tabla(doc, ['Tema', 'Convención'], [
    ['Autenticación', 'Token en Authorization: Bearer. Con dos pasos, el ingreso entrega primero un token temporal que solo sirve para escribir el código.'],
    ['Permisos', 'Módulo y nivel de cada ruta en src/contrato.json. Sin permiso responde 403, exista o no el registro.'],
    ['Empresa', 'Las rutas de empresa usan siempre la empresa de la persona con sesión, nunca un identificador enviado por la pantalla.'],
    ['Listas por páginas', 'Con ?pagina=N responde una página y «lista» con totales, tarjetas y opciones de filtros: por_pagina, buscar, filtro_<clave>, tarjeta, orden, dir y exportar=1. Sin pagina responde completo, como lo usa la app 1.0.4.'],
    ['Respuesta de error', '{ message, errors }: message en español con el motivo; errors con el mensaje de cada campo.'],
    ['Límites de uso', 'Ingreso, rutas públicas, asistente e invitaciones tienen un máximo por persona o por dirección. También hay topes de archivos por orden y por caso, de documentos por hora y de mensajes por minuto. Al pasarlo responde 429 o 422.'],
], [1.5, 5.0])
tabla(doc, ['HTTP', 'Cuándo'], [
    ['401', 'Sin sesión o sesión vencida.'],
    ['403', 'Sin módulo, nivel insuficiente o enlace de archivo vencido, con el motivo.'],
    ['404 / 405 / 413', 'No existe, método no disponible o archivo muy grande.'],
    ['422', 'Datos inválidos, regla de negocio o duplicado, con el mensaje del campo o del motivo.'],
    ['429', 'Demasiadas solicitudes.'],
    ['5xx', 'Error inesperado: mensaje en español, sin detalles internos.'],
], [1.3, 5.2])

# ------------------------------------------------------------------ 7
doc.add_heading('7. Acceso y seguridad', 1)
tabla(doc, ['Control', 'Implementación'], [
    ['Contraseñas', 'Hash bcrypt, comprobado en hilos aparte para no frenar a los demás; el usuario nuevo crea su contraseña desde un enlace por correo, con medidor de fortaleza. '
     'La recuperación y el enlace de contraseña responden igual exista o no el correo.'],
    ['Acciones delicadas', 'Cambiar la cuenta bancaria, activar los dos pasos y cambiar la contraseña piden la contraseña actual, con 5 fallos cada 15 minutos por cuenta. '
     'El cambio de cuenta bancaria avisa por correo a la empresa.'],
    ['Dos pasos', 'TOTP con app autenticadora, obligatoria para el personal de JCB. 5 códigos errados bloquean 15 minutos '
     'y revocan el token temporal; un código ya usado no se acepta otra vez (E11).'],
    ['Sesiones', 'Tokens con vencimiento (720 minutos por defecto) y cierre por inactividad (30 minutos) en la API y en el '
     'navegador; sesiones activas visibles y cerrables en Mi cuenta. Desactivar un usuario o suspender su empresa cierra '
     'sus sesiones.'],
    ['Intentos de ingreso', 'Tres límites (E10); al bloquear la cuenta se avisa por correo y queda en la bitácora.'],
    ['Permisos por nivel', 'Ver, Editar o Aprobar por módulo y rol interno (P-47). Aprobar se exige para aprobar o '
     'rechazar cancelaciones, reembolsar anticipos y aprobar o rechazar pagos y ajustes al fabricante, y para dar un plan sin cobro, con motivo y vencimiento. '
     'Nadie aprueba lo que solicitó. Solo un Administrador cambia el equipo y los permisos.'],
    ['Empresas', 'Solo los compradores Activos y los fabricantes Aprobados o En revisión ingresan; el fabricante en revisión '
     'solo ve Mi verificación y Mi cuenta.'],
    ['Privacidad comercial', 'El fabricante no ve el total del comprador ni su anticipo (E7); en modalidad B el comprador '
     've solo su total (Q4); la comisión solo la ve el comprador en modalidad A (P-34); cada PDF solo lo descarga la parte '
     'que corresponde.'],
    ['Datos de contacto', 'El filtro (src/filtro.ts) retiene teléfonos, correos, canales externos y enlaces en el chat, y los '
     'rechaza en productos, colores y tallas, indicaciones, especificaciones, contraofertas, guías de muestras, incidencias y casos.'],
    ['Datos personales', 'Aceptación de términos y política de privacidad con versión, fecha e IP (consentimientos); '
     '«Solicitar mis datos» abre un ticket. La lectura de conversaciones por JCB queda en la bitácora (E30).'],
    ['Archivos', 'Carpeta privada (ARCHIVOS_RUTA); tipos y tamaños validados en el servidor (imágenes 5 MB, PDF 10 MB, '
     'video 100 MB); extensión según el contenido real; nombres de descarga con tildes (E28, E29).'],
    ['CORS y servidor', 'CORS limitado a FRONTEND_URL; HTTPS con redirección desde HTTP; /.env responde 403; la web envía una política de contenido (CSP); el registro de visitas no guarda las claves de los enlaces; la base, Redis, la API y la web solo escuchan dentro del servidor.'],
    ['Trazabilidad', 'Bitácora inmutable con IP; created_by y updated_by en las tablas; papelera con restauración.'],
], [1.5, 5.0])

# ------------------------------------------------------------------ 8
doc.add_heading('8. Flujos principales', 1)
doc.add_heading('8.1 Registro y verificación de empresas', 2)
vinetas(doc, [
    'La empresa crea su cuenta en 4 pasos: tipo, datos personales, datos de la empresa y aceptación de términos. Solo el fabricante adjunta documentos (D-54). El comprador '
    'queda Pendiente y el fabricante En revisión; su usuario queda sin acceso hasta la aprobación.',
    'El fabricante se registra por su cuenta (D-55). JCB también puede invitarlo: queda Invitado y recibe un enlace que precarga sus datos y vence según la '
    'configuración (14 días por defecto).',
    'Evaluación del fabricante: JCB verifica los documentos y puntúa 4 criterios de 1 a 5. Aprobar exige los obligatorios, el mínimo de '
    'documentos verificados y el puntaje promedio configurados (4 y 3,0 por defecto); también puede pedir más información '
    'o rechazar.',
    'Al aprobar, se activa el usuario y se le envía el enlace para crear su contraseña. Al suspender o rechazar, se bloquea '
    'y se cierran sus sesiones.',
], numerada=True)
doc.add_heading('8.2 Catálogo', 2)
parrafo(doc, 'El fabricante sube el producto dentro del límite de su plan y queda En revisión. JCB lo publica o lo rechaza '
        'con motivo. El fabricante puede pausarlo; un producto con cotizaciones en curso u órdenes no se elimina. El '
        'comprador solo ve productos publicados de fabricantes aprobados, ordenados por el mismo cálculo de '
        'recomendaciones que JCB ajusta con pesos.', alineacion='justificado')
doc.add_heading('8.3 Cotización y orden', 2)
vinetas(doc, [
    'El comprador solicita cotización (simple o por tallas y colores) desde la ficha, con el pedido mínimo y el límite '
    'mensual de su plan. Se crea CT-0001 Solicitada y, si pidió muestra, la muestra MU-.',
    'El fabricante responde con escalas de volumen, plazo, validez y condición de pago, indicando si el precio incluye '
    'impuesto. Queda Respondida.',
    'El comprador puede enviar una contraoferta (una por cotización); mientras está pendiente no se puede aceptar.',
    'El comprador acepta eligiendo la modalidad A o B. Se crea la orden OC-AAMM-NNN Pendiente de anticipo, con el '
    'porcentaje, el precio sin impuesto y el plazo de incidencias congelados. Si pasa la validez, la cotización vence sola.',
    'Comprador y fabricante aceptan los términos de la orden (fecha e IP); sin ambos, la producción no se inicia (P-19).',
], numerada=True)
doc.add_heading('8.4 Anticipos y pagos del comprador (ADVANCE CONTROL)', 2)
vinetas(doc, [
    'El comprador registra el anticipo (monto sugerido, número de operación, fecha y comprobante): queda Pendiente. El número no puede repetirse en otro pago a JCB.',
    'JCB lo verifica (En verificación) y lo confirma (Confirmado). Lo vincula a una orden del mismo comprador solo si cubre '
    'lo que pide la condición de pago: queda Comprometido y la orden pasa al hito 1.',
    'Al entregar la orden, el anticipo pasa solo a Aplicado (P-07); después JCB lo cierra. Un anticipo puede reembolsarse '
    'con nivel Aprobar.',
    'El saldo contra despacho se muestra como Programado, Por cobrar, Por confirmar o Pagado: una persona lo registra y otra lo confirma. Sin saldo confirmado, la mercadería no sale del almacén de JCB.',
], numerada=True)
doc.add_heading('8.5 Seguimiento TRADE PROTECT y logística', 2)
vinetas(doc, [
    'Hito 1 «Anticipo confirmado»: al vincular el anticipo.',
    'Hitos 2 a 4 «Producción iniciada», «Control de calidad» y «Despachado desde Gamarra»: los marca el fabricante (o JCB), '
    'con evidencias de producción.',
    'Hito 5 «Recibido en JCB»: al registrar la recepción con su inspección. Crea el lote y el ingreso por talla y color. Si faltan unidades o un punto no es conforme, abre un reclamo y, si faltan unidades, propone un ajuste al fabricante.',
    'Embalaje y envío: la salida exige la ficha, el saldo pagado y no superar lo que hay en el almacén. Un consolidado registra la salida y la entrega de todas sus órdenes a la vez.',
    'Hito 6 «Entregado al comprador»: lo marca la fecha de entrega del envío, que exige la salida y todo el saldo despachado '
    '(P-20). Después el comprador califica al fabricante una vez.',
], numerada=True)
doc.add_heading('8.6 Pagos al fabricante con aprobación y ajustes', 2)
vinetas(doc, [
    'Saldo del fabricante = valor de la mercadería ± ajustes aprobados − pagos, sin negativos; una orden cancelada no '
    'tiene saldo.',
    'Compras crea la solicitud SP- (Adelanto al taller o Saldo); no puede superar el saldo menos lo ya solicitado o '
    'aprobado sin pagar.',
    'Otra persona con nivel Aprobar en Pagos (Finanzas por defecto) la aprueba o la rechaza con motivo. Una aprobada '
    'todavía puede rechazarse para liberar el monto.',
    'Se registra el pago de una solicitud aprobada, por el monto aprobado, con fecha, operación y comprobante opcional. El '
    'fabricante recibe el aviso y lo ve en Mis pagos y saldos.',
    'Los ajustes AJ- (diferencia de cantidad, calidad, devolución, penalidad u otro) también se aprueban por otra persona '
    'y pueden vincularse a un reclamo de la misma orden.',
    'Pagar, aprobar y rechazar bloquean la orden y la solicitud y vuelven a comprobar el estado en la transacción, para '
    'que dos acciones simultáneas no paguen dos veces (corrección del 09/12/2026).',
], numerada=True)
doc.add_heading('8.7 Compras y trading (modalidad B)', 2)
tabla(doc, ['Paso', 'Cómo se cumple'], [
    ['1. Orden de compra nacional', 'Botón «Emitir»: genera ON-0001 por el valor de la mercadería.'],
    ['2. Pago al proveedor', 'Se cumple solo cuando el saldo del fabricante llega a cero por el flujo 8.6.'],
    ['3. Propiedad de JCB', 'Exige el pago completo y la factura del fabricante a JCB (número y archivo).'],
    ['4. Ingreso a inventario', 'Exige que la orden esté «Recibido en JCB».'],
    ['5. Factura de exportación', 'Número y PDF de la factura que JCB emite en su facturador, sin integración con SUNAT (P-52).'],
], [2.0, 4.5])
doc.add_heading('8.8 Casos, reclamos y cancelación de órdenes', 2)
vinetas(doc, [
    'Reclamo: lo abre el comprador, el fabricante o JCB, hasta el plazo de la orden después de la entrega. El reclamo del '
    'fabricante es solo entre él y JCB.',
    'Devolución: la abre el comprador desde el despacho. Cancelación: la abre el comprador antes del despacho.',
    'Cada caso RC- tiene área responsable (Comercial, o Almacén en devoluciones), plazo en días hábiles (5, 7 y 3 por '
    'defecto, sin fines de semana ni feriados) y conversación con evidencias privadas.',
    'Cancelación antes de «Producción iniciada»: JCB aprueba con nivel Aprobar y se reembolsa todo el anticipo. Con la '
    'producción iniciada: además acepta el fabricante y se descuenta lo pagado al taller. Desde el despacho: devolución.',
    'Al aprobar, la orden queda Cancelada, el anticipo Reembolsado con el monto devuelto y las solicitudes y ajustes '
    'pendientes se rechazan solos. La orden cancelada no avanza ni suma en indicadores.',
], numerada=True)
doc.add_heading('8.9 Chat moderado', 2)
parrafo(doc, 'Comprador y fabricante conversan en un hilo general o ligado a una cotización. Si el mensaje tiene datos de '
        'contacto, queda Pendiente y no llega; el autor ve el aviso y puede apelar. JCB, en Chat · revisión, lo aprueba '
        'ocultando los datos o lo bloquea, resuelve las apelaciones y supervisa conversaciones en solo lectura, con '
        'registro en la bitácora.', alineacion='justificado')
doc.add_heading('8.10 Membresías y referidos', 2)
parrafo(doc, 'La empresa elige plan, meses y moneda en Mi membresía, transfiere y sube el voucher. JCB aprueba el cobro y el plan se activa; '
        'al vencer, vuelve al plan gratis. En Recomienda y gana cada empresa tiene código y enlace; un referido Calificado suma puntos '
        'configurables, que se canjean por un plan superior o por beneficios. El plan base vuelve solo al vencer el premio.', alineacion='justificado')
doc.add_heading('8.11 Autoayuda y soporte', 2)
parrafo(doc, 'Cada pantalla tiene un panel «Ayuda» con su propósito, pasos y preguntas frecuentes. El asistente busca por palabras clave en '
        'una base de respuestas que mantiene JCB, sin servicios externos; «Hablar con un asesor» crea un ticket TK-. El contenido de las '
        'pantallas está en src/ayuda/contenido y debe actualizarse cuando cambia una pantalla.', alineacion='justificado')
doc.add_heading('8.12 Diseño general', 2)
parrafo(doc, 'El administrador prueba logo, colores, esquinas y tamaño de letra en una vista previa que solo ve él. Al publicar, se guarda '
        'en la tabla diseno y todos lo reciben al abrir la web o en unos cinco minutos. La app, los correos y los PDF conservan el diseño de JCB.',
        alineacion='justificado')

# ------------------------------------------------------------------ 9
doc.add_heading('9. Estados del negocio', 1)
tabla(doc, ['Entidad', 'Estados', 'Notas'], [
    ['Fabricante', 'Invitado, En revisión, Aprobado, Suspendido, Rechazado', 'Ingresan Aprobado y En revisión.'],
    ['Comprador', 'Pendiente, Activo, Suspendido', 'Solo Activo ingresa.'],
    ['Producto', 'En revisión, Publicado, Rechazado, Pausado', 'JCB modera.'],
    ['Cotización', 'Solicitada, Respondida, Aceptada, Rechazada, Vencida, Anulada', 'Vencida por la tarea horaria; JCB anula con motivo.'],
    ['Contraoferta', 'Pendiente, Aceptada, Rechazada', 'Una por cotización.'],
    ['Muestra', 'Solicitada, Enviada, Recibida, Aprobada, Rechazada', ''],
    ['Orden (etapa)', 'Pendiente de anticipo, Anticipo confirmado, Producción iniciada, Control de calidad, Despachado '
     'desde Gamarra, Recibido en JCB, Entregado al comprador; Cancelada', 'Cancelada se marca con ordenes.cancelada_at.'],
    ['Anticipo', 'Pendiente, En verificación, Confirmado, Comprometido, Aplicado, Reembolsado, Cerrado', 'Aplicado es automático.'],
    ['Recepción', 'Conforme, Con observaciones', ''],
    ['Envío (calculado)', 'Sin datos, Embalada, En tránsito, Entregada', ''],
    ['Saldo de la orden (calculado)', 'Programado, Por cobrar, Por confirmar, Pagado', ''],
    ['Consolidado', 'En preparación, En tránsito, Entregado', 'El tracking solo avanza.'],
    ['Movimiento de almacén', 'Aplicado, Por aprobar, Rechazado', 'Nada se borra: un reverso crea el movimiento contrario.'],
    ['Cobro', 'Pendiente, Aprobado, Rechazado, Anulado', 'Membresía y publicidad.'],
    ['Publicidad', 'Solicitado, Aprobado, Activo, Vencido, Rechazado, Cancelado', 'Empieza y termina sola.'],
    ['Solicitud de pago', 'Solicitado, Aprobado, Rechazado, Pagado', 'Conceptos: Adelanto al taller, Saldo.'],
    ['Ajuste al fabricante', 'Solicitado, Aprobado, Rechazado', 'Origen: Manual, Reclamo o Inspección.'],
    ['Cadena de trading', 'Orden de compra nacional, Pago al proveedor, Propiedad de JCB, Ingreso a inventario, Factura de '
     'exportación', 'Solo modalidad B.'],
    ['Caso', 'Abierto, En análisis, Resuelto, Rechazado', 'Tipos: Reclamo, Devolución, Cancelación.'],
    ['Mensaje del chat', 'Publicado, Pendiente, Aprobado, Bloqueado', 'Apelación: Pendiente, Aceptada, Rechazada.'],
    ['Referido', 'Invitado, Registrado, En evaluación, Calificado, Rechazado', ''],
    ['Ticket', 'Abierto, Respondido, Cerrado', ''],
], [1.4, 3.2, 1.9])

# ------------------------------------------------------------------ 10
doc.add_heading('10. Integraciones', 1)
tabla(doc, ['Integración', 'Estado y funcionamiento'], [
    ['Correo', 'Listo para SMTP. Hoy CORREO_MODO=log: los correos quedan en el registro y no llegan.'],
    ['WhatsApp', 'Plantillas e historial listos para la API de Meta. Hoy en modo de prueba: los mensajes quedan «Simulado».'],
    ['Avisos en el celular', 'Listo para Firebase. Hoy FCM_MODO=log; falta el proyecto de JCB.'],
    ['Pasarela de pagos', 'No existe: los pagos son por transferencia con voucher.'],
    ['SUNAT', 'Sin integración: la factura de exportación se registra con número y PDF.'],
    ['PDF y Excel', 'PDF en la API con pdfmake. Excel en el navegador con exceljs.'],
    ['Dos pasos', 'Códigos TOTP, con cualquier app autenticadora.'],
], [1.6, 4.9])

# ------------------------------------------------------------------ 11
doc.add_heading('11. Configuración (.env)', 1)
parrafo(doc, 'Plantillas: infra/.env.example y jcb-conecta-api/.env.example. Los valores reales no se suben al repositorio.', alineacion='justificado')
tabla(doc, ['Variable', 'Uso'], [
    ['APP_KEY', 'Cifra los dos pasos y firma los enlaces. Una por servidor y sin cambiarla.'],
    ['FRONTEND_URL', 'Dirección de la web: enlaces de correo y único origen de CORS.'],
    ['PG_* / REDIS_URL', 'Conexión a PostgreSQL y Redis. La API puede usar conecta_app, sin superusuario (infra/usuario-postgres.sh).'],
    ['PROXY_CONFIABLE', 'Servidor web que va delante, para conocer la dirección real de cada persona.'],
    ['TAREAS', '«no» apaga las tareas programadas en ese servidor.'],
    ['CORREO_*', 'Modo, servidor, puerto, usuario, clave y remitente.'],
    ['WHATSAPP_* / FCM_*', 'Cuentas de Meta y de Firebase, cuando existan.'],
    ['ARCHIVOS_RUTA', 'Carpeta privada de documentos, fotos y videos.'],
    ['JCB_* / PAGO_INSTRUCCIONES', 'Datos legales de los PDF y cuenta para transferencias.'],
    ['ADMIN_INICIAL_*', 'Primer administrador (npm run crear-admin).'],
    ['ARCHIVOS_DUENO (infra)', 'Dueño de la carpeta de archivos en el servidor.'],
], [2.4, 4.1])
parrafo(doc, 'La web usa NEXT_PUBLIC_API_URL y NEXT_PUBLIC_APP_NAME, que quedan fijas al construir la imagen.', alineacion='justificado')

# ------------------------------------------------------------------ 12
doc.add_heading('12. Instalación local y despliegue', 1)
doc.add_heading('12.1 Local', 2)
vinetas(doc, [
    'Requisitos: Docker Desktop y Node 22.',
    'infra: copiar .env.example a .env, escribir la clave y docker compose up -d.',
    'jcb-conecta-api: copiar .env.example a .env, npm install, npm run migrar, npm run crear-admin y npm run dev (puerto 4000).',
    'jcb-conecta-web: copiar .env.example a .env, npm install y npm run dev (puerto 3010).',
], numerada=True)
doc.add_heading('12.2 Servidor de desarrollo', 2)
vinetas(doc, [
    'Construir las imágenes en el equipo de desarrollo y enviarlas con docker save y docker load.',
    'Respaldar la base y los archivos, y etiquetar las imágenes en uso como «anterior».',
    'git pull en /var/www/conecta y docker compose up -d --no-build en infra. La API aplica los cambios de la base.',
    'Verificar /up y las pantallas.',
], numerada=True)
parrafo(doc, 'El paso a paso está en GUIA_DE_INSTALACION.pdf y el historial, en docs/DESPLIEGUE.md. Hoy no hay un ambiente de producción.', alineacion='justificado')

# ------------------------------------------------------------------ 13
doc.add_heading('13. Operación y mantenimiento', 1)
tabla(doc, ['Tarea programada (en la API, hora de Lima)', 'Frecuencia'], [
    ['Vencer cotizaciones pasadas de su validez', 'Cada hora'],
    ['Vencer premios de referidos', 'Diario 00:10'],
    ['Avisar y vencer planes pagados; activar y vencer publicidad', 'Diario 00:20'],
    ['Respaldo de la base y la configuración (cron del servidor)', 'Diario 03:05, hora del servidor'],
], [4.5, 2.0])
tabla(doc, ['Tarea o pantalla', 'Para qué'], [
    ['Configuración', 'Modelo comercial, filtro del chat, reglas, plazos, feriados, impuestos, inspección y tramos.'],
    ['Feriados', 'Cargados los de 2026 y 2027; JCB debe revisarlos cada año.'],
    ['Bitácora y Papelera', 'Consultar acciones y restaurar lo borrado.'],
    ['Respaldos', '/var/backups/conecta. Quedan en el mismo servidor: conviene copiarlos fuera.'],
    ['Registros', 'docker logs jcb-conecta-api y jcb-conecta-web, y los de nginx.'],
    ['Salud', '/up responde 200 solo si funcionan la API, la base y Redis.'],
], [2.2, 4.3])

# ------------------------------------------------------------------ 14
doc.add_heading('14. Calidad y pruebas', 1)
tabla(doc, ['Prueba', 'Qué cubre', 'Cómo se ejecuta', 'Último resultado'], [
    ['API', 'Acceso, empresas, catálogo, órdenes, pagos, logística, documentos, comunicación, listas por páginas, sistema y revisión de seguridad.', 'npm test (jcb-conecta-api)', '148 de 148 (28/12/2026)'],
    ['App Android', 'Pantallas y acciones con una API simulada.', 'flutter test (jcb-conecta-app)', '76 de 76 (28/12/2026)'],
    ['Tipos', 'API y web.', 'npm run tipos', 'Sin errores (28/12/2026)'],
    ['Web', 'Compilación completa y revisión estática.', 'npm run build y npm run lint', 'Correcta (28/12/2026)'],
], [1.0, 2.6, 1.6, 1.3])
vinetas(doc, [
    'La web no tiene pruebas automáticas propias: cada entrega se recorre en el navegador con una copia de la base y accesos temporales.',
    'Carga: con los datos actuales, 280 personas navegan a la vez sin problemas (docs/analisis/PRUEBA_DE_CARGA.md).',
    'Sin comprobar: correo, WhatsApp y avisos reales en el celular, porque faltan esas cuentas.',
])

# ------------------------------------------------------------------ 15
doc.add_heading('15. Checklist de validación', 1)
vinetas(doc, [
    'APP_KEY propia, con una copia fuera del servidor.',
    '/up responde 200 y /.env responde 403.',
    'docker ps muestra los cuatro contenedores arriba y docker logs jcb-conecta-api, sin errores.',
    'Ingreso con dos pasos de un usuario interno; ingreso de un comprador y de un fabricante con su propio menú.',
    'Un usuario con nivel Ver no puede guardar y quien solicita un pago no puede aprobarlo.',
    'Una cotización se responde, se acepta y crea la orden; el anticipo se vincula y la orden avanza.',
    'Un PDF se descarga y queda en la bitácora; una lista se exporta a Excel.',
    'Un mensaje con un teléfono queda retenido en Chat · revisión.',
    'El botón Diseño aparece solo al administrador.',
    'El respaldo de la noche anterior está en /var/backups/conecta.',
])

# ------------------------------------------------------------------ 16
doc.add_heading('16. Pendientes conocidos', 1)
tabla(doc, ['Pendiente', 'Efecto hoy'], [
    ['Servidor SMTP', 'No llegan avisos, invitaciones ni enlaces de contraseña.'],
    ['Datos legales de JCB', 'Los PDF salen como «JCB CONECTA», sin RUC ni dirección.'],
    ['Cuenta bancaria de JCB', 'La pantalla de pago no muestra a qué cuenta transferir.'],
    ['Tasas de impuestos', 'El comprador no ve el estimado hasta que se carguen y activen.'],
    ['Términos y condiciones de JCB', 'Se usa un texto preliminar.'],
    ['Usuario de Gerencia', 'Solo el Administrador puede confirmar saldos que registró Finanzas.'],
    ['Cuenta de Meta y proyecto de Firebase', 'WhatsApp en modo de prueba y sin avisos con la app cerrada.'],
    ['Pasarela de pagos', 'Sin pago con tarjeta.'],
    ['iPhone y tiendas', 'La app es solo Android y se instala desde un enlace.'],
    ['Retiro del sistema anterior', 'Laravel, MySQL y la web anterior siguen en el servidor, detenidos.'],
], [2.2, 4.3])

os.makedirs(os.path.dirname(SALIDA), exist_ok=True)
doc.save(SALIDA)
print('ok', SALIDA)
