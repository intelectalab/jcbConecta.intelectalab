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


doc = nuevo_documento('Aptos', 10.5)
estilo_titulos(doc, 'Aptos', AZUL_NOCHE, DORADO_FUERTE, 16, 12.5)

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
    ['Versión del documento', '1.0'],
    ['Fecha de elaboración', '10/12/2026'],
    ['Versión del sistema', 'Fase 1 completa (E0 a E6), revisión general (E7 a E35), diseño de marca, autoayuda y filtros '
     '(etapas 1 a 3) y Fase 2 hasta F2-2. Ramas main y fase-1 en el commit 497de6e; base de datos hasta la sección 20 '
     'del SQL documentado (migración 2026_12_17_100100).'],
    ['Plataforma', 'Aplicación web: API Laravel 13 + React 19 sobre MySQL 8'],
    ['Ambiente publicado', 'Servidor de desarrollo https://conecta-peru.intelectalab.com (rama main). No hay ambiente de '
     'producción todavía.'],
    ['Fuentes', 'Código de jcb-conecta-backend y jcb-conecta-frontend, docs/analisis, docs/cambios, docs/NOTAS_VERSION.md, '
     'docs/DESPLIEGUE.md y docs/DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql'],
], [1.8, 4.7])
parrafo(doc, 'Este documento resume la construcción del sistema tal como está en la versión indicada. El detalle de cada '
        'tabla y columna, con su verificación y su reversión, está en docs/DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql. El detalle '
        'de cada entrega está en docs/cambios/.', 9, col='595959')
doc.add_heading('Cambios de esta versión del documento', 2)
tabla(doc, ['Versión', 'Fecha', 'Sistema', 'Cambios'], [
    ['1.0', '10/12/2026', 'Fase 1, revisión general y Fase 2 hasta F2-2 (SQL sección 20)', 'Primera versión.'],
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
parrafo(doc, 'El alcance construido cubre la Fase 1 completa del prototipo (análisis aprobado el 06/12/2026 en '
        'docs/analisis/ANALISIS_PROTOTIPO.md) y las dos primeras entregas de la Fase 2 (docs/analisis/ANALISIS_FASE2.md, '
        'aprobado el 08/12/2026): F2-1 Control interno y postventa y F2-2 Pagos al fabricante y trading. Las entregas '
        'F2-3 a F2-6 están pendientes (sección 16).', alineacion='justificado')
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
     'vence; evaluación del fabricante con 6 documentos y 4 criterios; aprobación de compradores.'],
    ['Membresías', '3 planes de comprador (Starter, Business, Premium) y 3 de fabricante (Básico, Pro, Premium) con '
     'límites de cotizaciones, productos, video, nivel de recomendación y capacidad; la empresa solicita el cambio y JCB '
     'lo aplica con la referencia de pago.'],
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
    ['Logística', 'Recepción en JCB con ingreso al almacén, saldo por orden y movimientos, ficha de embalaje y de envío; '
     'la fecha de entrega del envío marca el hito «Entregado al comprador».'],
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
    ['Administración', 'Equipo y permisos (matriz editable por nivel), bitácora inmutable, configuración con reglas de '
     'operación y feriados, papelera con restauración y menú con grupos plegables.'],
], [1.5, 5.0])

# ------------------------------------------------------------------ 3
doc.add_heading('3. Arquitectura y stack', 1)
parrafo(doc, 'Aplicación de una sola página (React) que consume una API JSON (Laravel). En el servidor, Nginx sirve el '
        'frontend compilado y envía /api y /up a PHP-FPM, en el mismo dominio. CORS solo acepta el origen de FRONTEND_URL. '
        'Blade se usa solo para los documentos PDF.', alineacion='justificado')
tabla(doc, ['Capa', 'Responsabilidad', 'Ubicación'], [
    ['Rutas', '182 rutas de la API, todas con nombre y declaradas en la tabla de permisos.', 'routes/api.php'],
    ['Permisos', 'Módulos que permiten cada ruta (permisos_rutas.php) y rutas que piden nivel Aprobar (niveles_rutas.php).',
     'config/'],
    ['Middleware', 'ControlarSesion (vencimiento e inactividad) y VerificarPermisoRuta (módulo y nivel).', 'app/Http/Middleware'],
    ['Controladores', '39 controladores: validación con mensajes en español y respuesta JSON.', 'app/Http/Controllers/API'],
    ['Servicios', '41 servicios con las reglas del negocio y los indicadores.', 'app/Services'],
    ['Modelos', '56 modelos Eloquent, con constantes de estado y los rasgos BorradoLogicoEnCascada, EsEmpresa y '
     'RegistraAutor.', 'app/Models, app/Models/Concerns'],
    ['Comandos', 'cotizaciones:vencer y premios:vencer, programados en routes/console.php.', 'app/Console/Commands'],
    ['Vistas Blade', '8 documentos PDF sobre una plantilla base.', 'resources/views/pdf'],
    ['Idioma', 'Validación, autenticación, contraseñas y paginación en español; locale fijo en es.', 'lang/es, lang/es.json'],
    ['Frontend', '50 pantallas (src/views), 79 componentes, 38 hooks, 19 servicios de API, 3 contextos (sesión, marca y '
     'menú) y una sola instancia de axios.', 'jcb-conecta-frontend/src'],
    ['Autoayuda', 'Contenido de ayuda por pantalla en tres archivos (operación JCB, plataforma JCB y empresas).',
     'src/ayuda/contenido'],
    ['Pruebas', '16 archivos de pruebas Feature con PHPUnit.', 'tests/Feature'],
], [1.3, 3.5, 1.7])
parrafo(doc, 'Flujo de una petición: pantalla React → hook → servicio de src/services → axios (Authorization: Bearer) → '
        'Sanctum (habilidad «acceso») → ControlarSesion → VerificarPermisoRuta (módulo y nivel) → controlador → servicio → '
        'modelos Eloquent → MySQL → JSON → pantalla.', alineacion='justificado')
doc.add_heading('3.1 Decisiones de diseño', 2)
vinetas(doc, [
    'Toda ruta de la API tiene nombre y está en config/permisos_rutas.php; la prueba RutasDeclaradasTest falla si falta '
    'alguna. Las consultas piden nivel Ver, las acciones Editar y las rutas listadas en config/niveles_rutas.php, Aprobar.',
    'El menú y las rutas del frontend se arman desde GET /api/menu, según los módulos del rol. Ninguna pantalla llama a la '
    'API directamente: la lógica pasa por hooks (E35).',
    'Borrado lógico con cascada por fecha (BorradoLogicoEnCascada): al restaurar el padre vuelven solo los hijos borrados '
    'con él. La Papelera restaura usuarios, productos, fotos, variantes, documentos de empresas y feriados.',
    'Bitácora inmutable (solo inserción) con usuario, acción, módulo, entidad e IP.',
    'Estados en un catálogo único: constantes en los modelos y utils/estados.js en el frontend (E23). Las dependencias se '
    'recalculan en el evento updated del modelo (por ejemplo, el anticipo pasa a Aplicado al entregar la orden).',
    'Umbrales del negocio en Configuración, no en el código: comisión, margen, impuesto, costeo, reglas de operación, '
    'plazos de casos, referidos y recomendaciones (E22).',
    'Montos en US$ con dos decimales, siempre mostrados sin impuesto y con el indicador «incluye impuesto» guardado como lo '
    'ingresó el fabricante. El precio sin impuesto y el plazo de incidencias quedan congelados en la orden.',
    'Códigos visibles generados por el servidor sin huecos (tabla secuencias): CT, OC, AN, MU, MV, TK, RC, SP, AJ y ON.',
    'Acciones sobre dinero dentro de transacciones con bloqueo de fila; nadie aprueba lo que solicitó (P-47).',
    'Sin colas: ninguna notificación ni trabajo va a la cola, así que no hace falta un worker.',
    'Archivos en el disco privado; fotos, videos y evidencias se sirven con URL firmada de 60 minutos y los documentos por '
    'la API con permiso.',
    'Una sola aplicación web adaptable al celular, con pestañas inferiores para comprador y fabricante (P-61).',
])
doc.add_heading('3.2 Stack tecnológico', 2)
tabla(doc, ['Componente', 'Versión / valor'], [
    ['Backend', 'PHP 8.4 (composer pide ^8.3), Laravel 13.45, Sanctum 4.5 (sesión por token)'],
    ['Base de datos', 'MySQL 8.0; en local, contenedor Docker jcb-conecta-mysql en el puerto 3307; utf8mb4_unicode_ci'],
    ['Frontend', 'React 19.3, Vite 8.4, Tailwind CSS 4.3, React Router 7.18, axios 1.22, lucide-react, react-hot-toast, '
     'react-select, recharts 3.11'],
    ['Tipografía', 'Archivo (@fontsource-variable/archivo), incluida en el build, sin servicios externos'],
    ['Documentos', 'barryvdh/laravel-dompdf 3.1 (PDF), exceljs 4.4 en el frontend (Excel), james-heinrich/getid3 1.9 '
     '(duración del video)'],
    ['Seguridad', 'pragmarx/google2fa 9.1 (verificación en dos pasos), bcrypt'],
    ['Calidad', 'PHPUnit 12 (backend), oxlint (frontend), Laravel Pint'],
    ['Servidor', 'Ubuntu 24.04, nginx, PHP-FPM 8.4 con pool propio, MySQL 8.0, Node 20, Composer 2.9, certbot'],
    ['Desarrollo', 'Windows, PHP 8.4 embebido (php -S, con subida de 110 MB), MySQL 8 en Docker, npm run dev'],
], [1.8, 4.7])
parrafo(doc, 'composer.json también declara maatwebsite/excel, pero el código de app/ no lo usa: las exportaciones a Excel '
        'se arman en el navegador con exceljs.', 9, col='595959')

# ------------------------------------------------------------------ 4
doc.add_heading('4. Estructura del código fuente', 1)
vinetas(doc, [
    ('jcb-conecta-backend/', ' – API Laravel: app/Http (controladores y middleware), app/Models (y Concerns), app/Services, '
     'app/Notifications (aviso, enlace de contraseña e invitación), app/Console/Commands, config (jcb, permisos_rutas, '
     'niveles_rutas, notificaciones, papelera), database (26 migraciones y el seeder del administrador inicial), '
     'resources/views/pdf, lang/es, routes (api.php y console.php) y tests/Feature.'),
    ('jcb-conecta-frontend/', ' – React: src/views (una carpeta por área), src/components (comunes y por módulo), '
     'src/hooks, src/services, src/api/axios.js, src/context, src/layouts, src/ayuda, src/utils y src/desarrollo (panel '
     'temporal de diseño).'),
    ('docs/', ' – Análisis aprobados (analisis/), documentos de cambios por entrega con capturas (cambios/, capturas/), '
     'notas de versión, despliegue, SQL documentado y entregables.'),
])
parrafo(doc, 'En la columna del backend, antes de la barra van los controladores y después los servicios.', 9, col='595959')
tabla(doc, ['Bloque', 'Backend (controladores / servicios)', 'Frontend (views)'], [
    ['Acceso y cuenta', 'Auth, Cuenta, Menu, Notificacion / Acceso, DosPasos, Sesion, Menu, Notificacion',
     'auth (Ingresar, Registro, Restablecer), cuenta'],
    ['Administración', 'Equipo, Bitacora, Configuracion, Feriado, Papelera / Equipo, Bitacora, Configuracion, Papelera',
     'equipo, bitacora, configuracion, papelera'],
    ['Empresas y membresías', 'Registro, Fabricante, Comprador, Evaluacion, Membresia, MiEmpresa, Archivo / Registro, '
     'Empresa, Membresia, Documento', 'fabricantes, compradores, evaluacion, membresias, miempresa'],
    ['Catálogo', 'CatalogoAdmin, Catalogo, MisProductos, Media, Recomendaciones, Busqueda / Catalogo, Producto, Media, '
     'DuracionVideo, Recomendacion, Busqueda', 'catalogo, productos'],
    ['Motor comercial y chat', 'Cotizacion, Muestra, Chat, ChatRevision / Cotizacion, Muestra, Chat, FiltroContacto, '
     'Secuencia', 'cotizaciones, chat'],
    ['Órdenes', 'Orden, Anticipo, Planificacion / Orden, Expediente, Anticipo, Riesgo, Calificacion, DocumentoOrden',
     'ordenes, anticipos, planificacion'],
    ['Logística', 'Recepcion, Almacen, Envio / Almacen, Envio', 'recepcion, almacen, envios'],
    ['Finanzas', 'PagoFabricante, Trading, CuentaComercial / PagoFabricante, Trading, EstadoCuenta',
     'pagos, trading, portal (estado de cuenta, proveedores, clientes)'],
    ['Postventa', 'Caso / Caso', 'casos'],
    ['Paneles, red y soporte', 'Panel, Referido, Soporte / Panel, Indicadores, Contadores, Referido, Soporte',
     'panel, referidos, soporte'],
], [1.4, 3.0, 2.1])

# ------------------------------------------------------------------ 5
doc.add_heading('5. Modelo de datos', 1)
parrafo(doc, 'La base tiene 68 tablas: 58 propias, documentadas en 20 secciones del SQL, y 10 que crea Laravel (users, '
        'password_reset_tokens, sessions, cache, cache_locks, jobs, job_batches, failed_jobs, personal_access_tokens y '
        'migrations). Las crean 26 migraciones repetibles. La tabla users se amplía con rol, empresa, estado y dos pasos. '
        'Grupos principales:', alineacion='justificado')
tabla(doc, ['Grupo', 'Tablas'], [
    ['Seguridad y organización', 'roles, modulos, rol_modulo (con nivel), users, personal_access_tokens, bitacora, '
     'configuracion, notificaciones, preferencias_notificacion, consentimientos'],
    ['Empresas y membresías', 'planes, solicitudes_plan, compradores, fabricantes, invitaciones, tipos_documento, '
     'empresa_documentos, evaluacion_criterios, fabricante_evaluaciones, direcciones_entrega'],
    ['Catálogo', 'categorias, productos, producto_imagenes, producto_variantes, producto_vistas, favoritos'],
    ['Motor comercial y chat', 'secuencias, cotizaciones, cotizacion_variantes, cotizacion_escalas, contraofertas, muestras, '
     'chat_hilos, chat_mensajes, chat_apelaciones'],
    ['Órdenes', 'ordenes, orden_hitos, orden_terminos, orden_evidencias, anticipos, calificaciones, incidencias (respaldo)'],
    ['Logística', 'recepciones, ubicaciones, almacen_movimientos, envios'],
    ['Finanzas', 'pagos_fabricante, solicitudes_pago_fabricante, ajustes_fabricante, ordenes_compra_nacionales'],
    ['Postventa', 'casos, caso_mensajes, feriados'],
    ['Red y soporte', 'referidos, premios, canjes, tickets, ticket_mensajes, comunicados, primeros_pasos'],
], [1.7, 4.8])
tabla(doc, ['Sección del SQL', 'Entrega', 'Contenido'], [
    ['1 a 4', 'E0', 'Roles, módulos y permisos; usuarios y tokens; bitácora, configuración, notificaciones y '
     'consentimientos; 9 roles y parámetros iniciales.'],
    ['5 y 6', 'E1', 'Planes, empresas, invitaciones, documentos, evaluación y direcciones; 6 planes, 9 tipos de documento y '
     '4 criterios.'],
    ['7 y 8', 'E2', 'Catálogo; 9 categorías y parámetros de recomendación y escalas.'],
    ['9 y 10', 'E3', 'Secuencias, cotizaciones, muestras y chat protegido.'],
    ['11 y 12', 'E4', 'Anticipos, plan de hitos, términos, evidencias, incidencias y calificaciones; parámetros de costeo.'],
    ['13 y 14', 'E5', 'Ubicaciones y movimientos de almacén, envíos y pagos al fabricante; 6 ubicaciones.'],
    ['15 y 16', 'E6', 'Referidos, premios, canjes, tickets, comunicados y primeros pasos; 5 premios.'],
    ['17', 'Revisión E7-E35', 'Último paso de dos pasos usado, impuesto en escalas y contraofertas, plazo de incidencias '
     'en la orden y 9 reglas de operación.'],
    ['18', 'F2-1', 'Nivel en rol_modulo, casos, mensajes de casos y feriados; cancelación en ordenes y reembolso en '
     'anticipos; plazos y feriados 2026-2027; paso de incidencias a casos.'],
    ['19', 'Etiqueta', 'Nombre de la vigencia de la invitación a fabricantes.'],
    ['20', 'F2-2', 'Solicitudes de pago, ajustes y órdenes de compra nacionales; módulos trading y mis_pagos; Finanzas con '
     'Aprobar en Pagos.'],
], [1.1, 1.2, 4.2])
parrafo(doc, 'Cada sección tiene cambio, verificación con el resultado esperado y reversión comentada. El sistema registra '
        '48 módulos (28 en el menú del Administrador). La fuente que se ejecuta en los entornos es php artisan migrate; '
        'el SQL sirve para revisar o aplicar a mano.', alineacion='justificado')

# ------------------------------------------------------------------ 6
doc.add_heading('6. API REST', 1)
parrafo(doc, 'La API expone 182 rutas bajo /api (83 GET, 75 POST, 10 PUT, 10 PATCH y 4 DELETE). Convenciones:')
tabla(doc, ['Tema', 'Convención'], [
    ['Autenticación', 'Token de Sanctum en Authorization: Bearer con la habilidad «acceso». El ingreso de un usuario con '
     'dos pasos entrega primero un token temporal (10 minutos) que solo sirve para auth/dos-pasos.'],
    ['Permisos', 'Middleware permiso en todas las rutas: módulo según config/permisos_rutas.php (o «publica» / '
     '«autenticado») y nivel según el método o config/niveles_rutas.php.'],
    ['Empresa', 'Las rutas mi-empresa, mi-membresia, mis-* y las listas de comprador y fabricante filtran por la empresa '
     'del usuario; un id ajeno responde 404 o 403.'],
    ['Respuesta correcta', 'JSON; los listados paginados usan la paginación de Laravel.'],
    ['Respuesta de error', '{ message, errors }: message en español con el motivo; errors con el mensaje de cada campo.'],
    ['Duplicados', 'Una violación de índice único responde 422 con un mensaje en español, sin error 500.'],
    ['Límites de uso', 'Ingreso: 20 por minuto por IP, 5 intentos por correo e IP y 10 por correo desde cualquier IP con '
     'bloqueo de 15 minutos. Rutas públicas: 10 por minuto por IP. Recomendaciones de referidos: 20 por hora.'],
    ['Rutas públicas', 'auth/login, auth/recuperar, auth/restablecer, registro, registro/opciones y '
     'registro/invitacion/{token}. Con URL firmada: media/imagenes, media/videos y media/evidencias.'],
], [1.5, 5.0])
tabla(doc, ['Área', 'Prefijos de ruta'], [
    ['Acceso y comunes', 'auth, menu, notificaciones, cuenta, buscar, archivos, media'],
    ['Administración', 'equipo, bitacora, configuracion, feriados, papelera'],
    ['Empresas', 'registro, fabricantes, compradores, evaluacion, membresias, mi-empresa, mi-membresia'],
    ['Catálogo', 'catalogo, catalogo-admin, mis-productos, favoritos, recomendados, fabricantes-verificados, recomendaciones'],
    ['Comercial', 'cotizaciones, muestras, chat, chat-revision'],
    ['Operación', 'ordenes, anticipos, planificacion, recepcion, almacen, envios'],
    ['Finanzas', 'pagos-fabricante, trading, mis-pagos, estado-cuenta, mis-proveedores, mis-clientes'],
    ['Postventa', 'casos (y casos de una orden bajo ordenes)'],
    ['Paneles y red', 'inicio, centro-control, reportes, referidos, recomienda, ayuda, comunicados'],
], [1.5, 5.0])
tabla(doc, ['HTTP', 'Cuándo', 'Mensaje'], [
    ['401', 'Sin sesión o sesión vencida', 'Tu sesión no es válida o venció. Ingresa de nuevo.'],
    ['403', 'Sin módulo, nivel insuficiente o enlace de archivo vencido', 'Motivo concreto (por ejemplo, «Esta acción '
     'requiere el nivel «Aprobar» en este módulo.»).'],
    ['404', 'El registro no existe o no es visible', 'El registro no existe.'],
    ['405 / 413 / 419', 'Método no disponible, archivo grande, formulario vencido', 'Mensaje en español para cada caso.'],
    ['422', 'Datos inválidos, regla de negocio o duplicado', 'Mensaje del campo o del motivo.'],
    ['429', 'Demasiadas solicitudes', 'Demasiadas solicitudes. Espera un momento.'],
    ['503 / 5xx', 'Mantenimiento o error inesperado', 'Mensaje en español, sin trazas.'],
], [1.1, 2.5, 2.9])

# ------------------------------------------------------------------ 7
doc.add_heading('7. Acceso y seguridad', 1)
tabla(doc, ['Control', 'Implementación'], [
    ['Contraseñas', 'Hash bcrypt; el usuario nuevo crea su contraseña desde un enlace por correo, con medidor de fortaleza. '
     'La recuperación responde igual exista o no el correo.'],
    ['Dos pasos', 'TOTP con app autenticadora, obligatoria para el personal de JCB. 5 códigos errados bloquean 15 minutos '
     'y revocan el token temporal; un código ya usado no se acepta otra vez (E11).'],
    ['Sesiones', 'Tokens con vencimiento (720 minutos por defecto) y cierre por inactividad (30 minutos) en la API y en el '
     'navegador; sesiones activas visibles y cerrables en Mi cuenta. Desactivar un usuario o suspender su empresa cierra '
     'sus sesiones.'],
    ['Intentos de ingreso', 'Tres límites (E10); al bloquear la cuenta se avisa por correo y queda en la bitácora.'],
    ['Permisos por nivel', 'Ver, Editar o Aprobar por módulo y rol interno (P-47). Aprobar se exige para aprobar o '
     'rechazar cancelaciones, reembolsar anticipos y aprobar o rechazar pagos y ajustes al fabricante. Nadie aprueba lo '
     'que solicitó.'],
    ['Empresas', 'Solo los compradores Activos y los fabricantes Aprobados o En revisión ingresan; el fabricante en revisión '
     'solo ve Mi verificación y Mi cuenta.'],
    ['Privacidad comercial', 'El fabricante no ve el total del comprador ni su anticipo (E7); en modalidad B el comprador '
     've solo su total (Q4); la comisión solo la ve el comprador en modalidad A (P-34); cada PDF solo lo descarga la parte '
     'que corresponde.'],
    ['Datos de contacto', 'FiltroContactoService retiene teléfonos, correos, canales externos y enlaces en el chat, y los '
     'rechaza en productos, indicaciones, especificaciones, contraofertas, guías de muestras, incidencias y casos.'],
    ['Datos personales', 'Aceptación de términos y política de privacidad con versión, fecha e IP (consentimientos); '
     '«Solicitar mis datos» abre un ticket. La lectura de conversaciones por JCB queda en la bitácora (E30).'],
    ['Archivos', 'Disco privado (storage/app/private); tipos y tamaños validados en el servidor (imágenes 5 MB, PDF 10 MB, '
     'video 100 MB); extensión según el contenido real; nombres de descarga con tildes (E28, E29).'],
    ['CORS y servidor', 'CORS limitado a FRONTEND_URL; HTTPS con redirección desde HTTP; /.env responde 403; APP_DEBUG '
     'desactivado en el servidor.'],
    ['Trazabilidad', 'Bitácora inmutable con IP; created_by y updated_by en las tablas; papelera con restauración.'],
], [1.5, 5.0])

# ------------------------------------------------------------------ 8
doc.add_heading('8. Flujos principales', 1)
doc.add_heading('8.1 Registro y verificación de empresas', 2)
vinetas(doc, [
    'La empresa crea su cuenta en 4 pasos: tipo, datos, documentos y confirmación con aceptación de términos. El comprador '
    'queda Pendiente y el fabricante En revisión; su usuario queda sin acceso hasta la aprobación.',
    'JCB también puede invitar a un fabricante: queda Invitado y recibe un enlace que precarga sus datos y vence según la '
    'configuración (14 días por defecto).',
    'Evaluación del fabricante: JCB verifica los 6 documentos y puntúa 4 criterios de 1 a 5. Aprobar exige el mínimo de '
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
    'El comprador registra el anticipo (monto sugerido según la condición de pago, referencia, fecha y comprobante): '
    'queda Pendiente.',
    'JCB lo verifica (En verificación) y lo confirma (Confirmado). Lo vincula a una orden del mismo comprador solo si cubre '
    'lo que pide la condición de pago: queda Comprometido y la orden pasa al hito 1.',
    'Al entregar la orden, el anticipo pasa solo a Aplicado (P-07); después JCB lo cierra. Un anticipo puede reembolsarse '
    'con nivel Aprobar.',
    'El saldo contra despacho se muestra como Programado, Por cobrar o Pagado, y JCB registra su pago. El comprador ve todo '
    'en su estado de cuenta.',
], numerada=True)
doc.add_heading('8.5 Seguimiento TRADE PROTECT y logística', 2)
vinetas(doc, [
    'Hito 1 «Anticipo confirmado»: al vincular el anticipo.',
    'Hitos 2 a 4 «Producción iniciada», «Control de calidad» y «Despachado desde Gamarra»: los marca el fabricante (o JCB), '
    'con evidencias de producción.',
    'Hito 5 «Recibido en JCB»: solo al registrar la recepción (fecha, bultos, peso, estado, unidades y ubicación), que crea '
    'el ingreso al almacén sin superar la cantidad de la orden.',
    'Embalaje y envío: ficha de embalaje desde Control de calidad y ficha de envío; la salida a despacho exige la ficha y no '
    'supera el saldo del almacén.',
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
parrafo(doc, 'La empresa ve los planes en Mi membresía y solicita el cambio; JCB lo aplica en Membresías con la referencia '
        'de pago o lo rechaza (no hay pago en línea todavía). En Recomienda y gana cada empresa tiene código y enlace; el '
        'registro con ese código deja el referido Registrado, y al quedar Calificado suma puntos configurables. Los puntos '
        'se canjean por 1, 3 o 12 meses del plan superior o por beneficios por días; la tarea premios:vencer devuelve el '
        'plan base al vencer.', alineacion='justificado')
doc.add_heading('8.11 Autoayuda y soporte', 2)
parrafo(doc, 'Cada pantalla tiene un panel «Ayuda» con su propósito, pasos y preguntas frecuentes, con versión por tipo de '
        'usuario donde corresponde. Para compradores y fabricantes, «Escribir a soporte» crea un ticket TK- con el nombre '
        'de la pantalla; JCB lo atiende en Soporte (tickets). El contenido está en src/ayuda/contenido y debe actualizarse '
        'cuando cambia una pantalla.', alineacion='justificado')

# ------------------------------------------------------------------ 9
doc.add_heading('9. Estados del negocio', 1)
tabla(doc, ['Entidad', 'Estados', 'Notas'], [
    ['Fabricante', 'Invitado, En revisión, Aprobado, Suspendido, Rechazado', 'Ingresan Aprobado y En revisión.'],
    ['Comprador', 'Pendiente, Activo, Suspendido', 'Solo Activo ingresa.'],
    ['Producto', 'En revisión, Publicado, Rechazado, Pausado', 'JCB modera.'],
    ['Cotización', 'Solicitada, Respondida, Aceptada, Rechazada, Vencida', 'Vencida por la tarea horaria.'],
    ['Contraoferta', 'Pendiente, Aceptada, Rechazada', 'Una por cotización.'],
    ['Muestra', 'Solicitada, Enviada, Recibida, Aprobada, Rechazada', ''],
    ['Orden (etapa)', 'Pendiente de anticipo, Anticipo confirmado, Producción iniciada, Control de calidad, Despachado '
     'desde Gamarra, Recibido en JCB, Entregado al comprador; Cancelada', 'Cancelada se marca con ordenes.cancelada_at.'],
    ['Anticipo', 'Pendiente, En verificación, Confirmado, Comprometido, Aplicado, Reembolsado, Cerrado', 'Aplicado es automático.'],
    ['Recepción', 'Conforme, Con observaciones', ''],
    ['Envío (calculado)', 'Sin datos, Embalada, En tránsito, Entregada', ''],
    ['Saldo de la orden (calculado)', 'Programado, Por cobrar, Pagado', ''],
    ['Solicitud de pago', 'Solicitado, Aprobado, Rechazado, Pagado', 'Conceptos: Adelanto al taller, Saldo.'],
    ['Ajuste al fabricante', 'Solicitado, Aprobado, Rechazado', 'Origen: Manual, Reclamo; Inspección reservado a F2-3.'],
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
    ['Correo', 'Notificaciones de Laravel (aviso, enlace de contraseña e invitación) enviadas sin cola. Sin servidor SMTP '
     'todavía: MAIL_MAILER=log, así que los correos quedan en storage/logs y no llegan.'],
    ['PDF', 'dompdf: proforma, orden de compra, acta de recepción, constancia de entrega, packing list, factura comercial '
     'informativa, guía de remisión y estado de cuenta. Cada descarga queda en la bitácora.'],
    ['Excel', 'exceljs en el navegador: Órdenes, Cotizaciones (JCB), Reportes y Estado de cuenta.'],
    ['Video', 'getid3 mide en el servidor la duración del video para aplicar el límite del plan.'],
    ['Dos pasos', 'pragmarx/google2fa con apps TOTP (Google Authenticator, Microsoft Authenticator u otras).'],
    ['WhatsApp', 'Solo un enlace para compartir el código de referido. La API de WhatsApp Business es F2-6 (P-50), sin '
     'cuenta de Meta todavía.'],
    ['Pasarela de pagos', 'No existe: las membresías se cambian con referencia de pago registrada por JCB. Queda para F2-5 '
     'cuando JCB contrate un proveedor (P-43).'],
    ['SUNAT', 'Sin integración: la factura de exportación se registra con número y PDF (P-52).'],
], [1.6, 4.9])

# ------------------------------------------------------------------ 11
doc.add_heading('11. Configuración (.env)', 1)
parrafo(doc, 'Plantilla: jcb-conecta-backend/.env.example. Los valores reales están solo en el .env de cada equipo y del '
        'servidor, que no se sube al repositorio. Variables clave:', alineacion='justificado')
tabla(doc, ['Variable', 'Uso'], [
    ['APP_KEY', 'Una por servidor y sin cambiarla.'],
    ['APP_ENV / APP_DEBUG', 'production y false en el servidor.'],
    ['APP_URL / FRONTEND_URL', 'Dominio del sistema; FRONTEND_URL define los enlaces de correo y el único origen de CORS.'],
    ['APP_LOCALE', 'es (el idioma también está fijo en la configuración).'],
    ['DB_*', 'MySQL 8 con un usuario propio limitado a la base (en local, el contenedor Docker en el puerto 3307).'],
    ['MAIL_*', 'Hoy MAIL_MAILER=log; al tener SMTP se completan servidor, puerto, usuario y remitente.'],
    ['TOKEN_VENCIMIENTO_MINUTOS', 'Vencimiento del token (720 por defecto).'],
    ['SESION_INACTIVIDAD_MINUTOS', 'Cierre por inactividad (30 por defecto).'],
    ['LOGIN_MAX_INTENTOS, LOGIN_MAX_POR_IP, LOGIN_MAX_POR_CORREO, LOGIN_BLOQUEO_CORREO_MINUTOS', 'Límites de ingreso '
     '(5, 20, 10 y 15 por defecto).'],
    ['JCB_RAZON_SOCIAL, JCB_RUC, JCB_DIRECCION, JCB_ALMACEN', 'Datos de JCB para los PDF. Pendientes (Q3): sin ellos los '
     'PDF salen como «JCB CONECTA», sin RUC ni dirección.'],
    ['LOG_STACK / LOG_LEVEL', 'daily y warning en el servidor.'],
    ['SESSION_ENCRYPT', 'true en el servidor.'],
    ['QUEUE_CONNECTION', 'No se usan colas.'],
    ['ADMIN_INICIAL_*', 'Nombre, correo y contraseña del administrador que crea php artisan db:seed.'],
], [2.4, 4.1])
parrafo(doc, 'El frontend usa VITE_API_URL (dirección de la API), VITE_APP_NAME y VITE_CONTROLES_DISENO (panel temporal de '
        'diseño; true solo en el servidor de desarrollo, false por defecto).', alineacion='justificado')

# ------------------------------------------------------------------ 12
doc.add_heading('12. Instalación local y despliegue', 1)
doc.add_heading('12.1 Local', 2)
vinetas(doc, [
    'Requisitos: PHP 8.4 con las extensiones de Laravel, gd y zip; Composer; Node.js; Docker con MySQL 8 '
    '(contenedor jcb-conecta-mysql, puerto 3307).',
    'En jcb-conecta-backend: composer install, copiar .env.example a .env y completar DB_* y ADMIN_INICIAL_*, '
    'php artisan key:generate, php artisan migrate y php artisan db:seed.',
    'Iniciar la API con PHP embebido y límites de subida de 110 MB (php -d upload_max_filesize=110M -d post_max_size=120M), porque '
    'el php.ini del equipo trae 2 MB y los videos llegan a 100 MB.',
    'En jcb-conecta-frontend: npm install, copiar .env.example a .env y npm run dev (VITE_API_URL apunta a la API local).',
    'El administrador inicial ingresa con los datos de ADMIN_INICIAL_* y configura su verificación en dos pasos.',
], numerada=True)
doc.add_heading('12.2 Servidor de desarrollo', 2)
vinetas(doc, [
    'Servidor Ubuntu 24.04 compartido con otros sitios. El sitio usa su propio usuario del sistema, dueño de '
    '/var/www/conecta, que ejecuta PHP-FPM y el cron.',
    'PHP-FPM con pool propio y subida de 110 MB; nginx redirige a HTTPS, envía /api y /up a Laravel y sirve el build de '
    'React con try_files hacia index.html; /assets/ con caché de un año (client_max_body_size 120m).',
    'Certificado de Let\'s Encrypt renovado por certbot (vigente hasta el 07/03/2027).',
    'Base jcb_conecta con un usuario propio limitado a esa base.',
    'Para actualizar: respaldar la base con mysqldump; git pull de main; composer install --no-dev; php artisan down, '
    'migrate --force, config:cache, route:cache, view:cache y up; npm ci y npm run build; recargar php8.4-fpm.',
], numerada=True)
parrafo(doc, 'El detalle está en docs/DESPLIEGUE.md. Las cuentas de prueba del servidor (administrador, Finanzas, comprador '
        'y fabricante) siguen activas porque es un servidor de pruebas que se eliminará. Hoy no hay un ambiente de '
        'producción.', alineacion='justificado')

# ------------------------------------------------------------------ 13
doc.add_heading('13. Operación y mantenimiento', 1)
tabla(doc, ['Tarea programada', 'Frecuencia'], [
    ['schedule:run (cron del usuario del sitio)', 'Cada minuto'],
    ['cotizaciones:vencer (cotizaciones pasadas su validez)', 'Cada hora'],
    ['premios:vencer (vuelta al plan base y vencimiento de premios)', 'Diario 00:10'],
], [4.5, 2.0])
tabla(doc, ['Tarea o pantalla', 'Para qué'], [
    ['Configuración', 'Modelo comercial (comisión A, margen B, impuesto), filtro del chat, costeo referencial, límites de '
     'video, reglas de operación, plazos de casos, feriados por año, referidos y recomendaciones.'],
    ['Feriados', 'Están cargados los de 2026 y 2027; JCB debe revisarlos y cargar los de cada año.'],
    ['Equipo y permisos', 'Usuarios internos, reenvío de acceso y matriz de niveles por rol y módulo.'],
    ['Bitácora de auditoría', 'Consulta de todas las acciones registradas.'],
    ['Papelera', 'Restaurar registros borrados; no restaura si choca con lo vigente.'],
    ['php artisan cache:clear', 'Después de aplicar SQL a mano, porque los permisos están en caché.'],
    ['Respaldo', 'mysqldump de jcb_conecta antes de cada migración (docs/DESPLIEGUE.md). No hay respaldo automático '
     'programado documentado.'],
    ['Registros', 'storage/logs (diario, nivel warning) y el log de nginx.'],
], [2.2, 4.3])

# ------------------------------------------------------------------ 14
doc.add_heading('14. Calidad y pruebas', 1)
tabla(doc, ['Prueba', 'Qué cubre', 'Cómo se ejecuta', 'Último resultado documentado'], [
    ['PHPUnit: 16 archivos en tests/Feature', 'Acceso y dos pasos, rutas declaradas, permisos y menú, equipo, '
     'configuración y bitácora, papelera, empresas, catálogo, motor comercial, chat, órdenes, logística y finanzas, '
     'paneles y red, revisión general, control interno y postventa, pagos y trading.',
     'php artisan test (en jcb-conecta-backend)', '100 de 100 pruebas, 1231 comprobaciones (09/12/2026)'],
    ['oxlint', 'Revisión estática del frontend.', 'npm run lint', '12 avisos (08/12/2026)'],
    ['Build', 'Compilación del frontend.', 'npm run build', 'Correcto'],
], [1.5, 2.6, 1.3, 1.1])
parrafo(doc, 'El frontend no tiene pruebas automatizadas. Las pruebas no se volvieron a ejecutar para este documento. '
        'Además, cada entrega se verificó así:', alineacion='justificado')
vinetas(doc, [
    'Recorridos en el navegador local con usuarios temporales de cada rol, borrados al terminar, revisando la consola '
    '(por ejemplo, las 56 pantallas del menú en la revisión general).',
    'Cada sección del SQL documentado se ejecutó sobre una copia de la base: aplicada dos veces, revertida y aplicada de '
    'nuevo, con su consulta de verificación.',
    'Migraciones probadas con migrate, migrate:rollback y migrate.',
    'Revisión general de seguridad, reglas y arquitectura con hallazgos numerados E7 a E35, todos corregidos '
    '(docs/analisis/REVISION_GENERAL.md y docs/cambios/CAMBIOS_REVISION.md).',
    'Tras el despliegue: /up responde 200, las rutas profundas cargan, /.env responde 403 y cada rol recibe su menú.',
])
parrafo(doc, 'No se pudo comprobar: envío real de correos (sin SMTP), subida de archivos desde la herramienta del '
        'navegador (cubierta por las pruebas del backend) y algunos casos de nivel Ver desde la pantalla.',
        alineacion='justificado')

# ------------------------------------------------------------------ 15
doc.add_heading('15. Checklist de validación', 1)
vinetas(doc, [
    'El .env del servidor tiene APP_ENV=production, APP_DEBUG=false y una APP_KEY propia guardada fuera del servidor.',
    'php artisan migrate --force no deja migraciones pendientes.',
    'https://DOMINIO/up responde 200 y https://DOMINIO/.env responde 403.',
    'Al recargar una ruta interna del frontend (por ejemplo /centro-control) no aparece el 404 de nginx.',
    'Ingreso con dos pasos de un usuario interno; ingreso de un comprador y de un fabricante con su propio menú.',
    'Un usuario con nivel Ver recibe «Tu nivel en este módulo es solo de consulta» al intentar una acción.',
    'Una cotización se responde, se acepta y crea la orden; el anticipo se vincula y la orden avanza de hito.',
    'Una solicitud de pago no la puede aprobar quien la creó.',
    'Un PDF del expediente se descarga y queda en la bitácora; una lista se exporta a Excel.',
    'Un mensaje con un teléfono queda retenido en Chat · revisión.',
    'schedule:list muestra cotizaciones:vencer y premios:vencer, y el cron del usuario del sitio está activo.',
    'storage/logs no tiene errores después de usar el sistema.',
])

# ------------------------------------------------------------------ 16
doc.add_heading('16. Pendientes conocidos', 1)
tabla(doc, ['Pendiente', 'Efecto hoy'], [
    ['Servidor SMTP', 'No llegan avisos, invitaciones, enlaces de contraseña ni la recuperación de contraseña.'],
    ['Datos legales de JCB (Q3)', 'Los PDF salen como «JCB CONECTA», sin RUC ni dirección.'],
    ['Pasarela de pagos (P-43)', 'Sin pago en línea; el cambio de plan se aplica a mano con la referencia de pago.'],
    ['F2-3 Almacén', 'Inspección con puntos de control y Kardex por variante y lote; hoy el ingreso a inventario de trading '
     'solo registra el paso.'],
    ['F2-4 Exportación', 'Consolidados, documentos de exportación y seguimiento por tramos.'],
    ['F2-5 Membresías y publicidad', 'Cobros, cupones y espacios de publicidad.'],
    ['F2-6 Atención y comunicación', 'Chatbot con base de conocimiento y WhatsApp en modo de prueba.'],
    ['Panel temporal de diseño', 'Activo en el servidor de desarrollo con VITE_CONTROLES_DISENO=true; se quita al elegir '
     'el diseño final.'],
    ['Botones con nivel Ver', 'Las pantallas internas muestran botones de acción a un usuario con nivel Ver; el servidor '
     'rechaza la acción con un mensaje claro.'],
    ['Factura de exportación al comprador', 'El comprador todavía no la ve desde su orden.'],
    ['Menú con grupos plegables', 'Terminado en la rama de trabajo el 10/12/2026, sin publicar.'],
], [2.2, 4.3])

os.makedirs(os.path.dirname(SALIDA), exist_ok=True)
doc.save(SALIDA)
print('ok', SALIDA)
