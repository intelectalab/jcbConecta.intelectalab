"""Genera el Informe del proyecto de desarrollo de software de JCB CONECTA (Word) con las capturas del sistema.

Sigue la estructura del informe del Sistema de Revisión de Proyectos (revisiondeproyectos) y usa las funciones
comunes de comun_docx.py. Fuentes: docs/analisis, docs/cambios, docs/NOTAS_VERSION.md, docs/DESPLIEGUE.md,
el historial de git y las pruebas de jcb-conecta-backend/tests/Feature.

Uso: python docs/fuentes/generar_informe_proyecto.py
Salida: docs/entregables/Informe_Proyecto_Desarrollo_Software_JCB_Conecta.docx (el PDF se exporta con Word).
"""
import os
import sys
import tempfile

from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.shared import Inches, Pt
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from comun_docx import (bordes_tabla, campo_pagina, color, imagen, nuevo_documento, parrafo,  # noqa: E402
                        parrafo_mixto, salto_pagina, sombrear, tabla, vinetas)

DOCS = os.path.dirname(AQUI)
RAIZ = os.path.dirname(DOCS)
CAPTURAS = os.path.join(DOCS, 'capturas')
LOGO = os.path.join(RAIZ, 'jcb-conecta-frontend', 'src', 'assets', 'marca', 'logo-jcb.png')
SALIDA = os.path.join(DOCS, 'entregables', 'Informe_Proyecto_Desarrollo_Software_JCB_Conecta.docx')

# Colores de la marca JCB
DORADO = 'B88F51'
DORADO_TEXTO = '916F3B'   # dorado con contraste suficiente para texto sobre blanco
NOCHE = '1B2430'
TEXTO = '334155'
CLARO = 'F7F1E8'

doc = nuevo_documento('Calibri', 10)
pie = doc.sections[0].footer.paragraphs[0]
pie.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = pie.add_run('IntelectaLab · Informe de Proyecto de Desarrollo: JCB CONECTA · ')
r.font.size = Pt(8.5)
r.font.color.rgb = color(NOCHE)
campo_pagina(pie, prefijo='')


def titulo(t):
    parrafo(doc, t, 15, True, NOCHE, 'centro', antes=6, despues=8).paragraph_format.keep_with_next = True


def subtitulo(t):
    parrafo(doc, t, 11.5, True, DORADO_TEXTO, antes=8, despues=4).paragraph_format.keep_with_next = True


def texto(t):
    parrafo(doc, t, col=TEXTO, alineacion='justificado')


def t_tabla(enc, filas, anchos):
    tabla(doc, enc, filas, anchos, fondo_encabezado=NOCHE, texto_encabezado='FFFFFF', tamano=9, cebra='FAF6EF')


def recuadro_jcb(titulo_r, lineas):
    """Igual que comun_docx.recuadro, con los colores de la marca JCB."""
    t = doc.add_table(rows=1, cols=1)
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    bordes_tabla(t, DORADO)
    c = t.rows[0].cells[0]
    c.width = Inches(6.5)
    sombrear(c, CLARO)
    t.rows[0]._tr.get_or_add_trPr().append(OxmlElement('w:cantSplit'))
    p = c.paragraphs[0]
    rr = p.add_run(titulo_r)
    rr.bold = True
    rr.font.size = Pt(10)
    rr.font.color.rgb = color(NOCHE)
    for etiqueta, contenido in lineas:
        p = c.add_paragraph()
        p.paragraph_format.space_after = Pt(2)
        rr = p.add_run(etiqueta + ' ')
        rr.bold = True
        rr.font.size = Pt(9.5)
        rr = p.add_run(contenido)
        rr.font.size = Pt(9.5)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)


FIG = [0]
N = [0]
USADAS = []


def ancho_de(ruta, alto_max=4.9, ancho_max=6.2):
    w, h = Image.open(ruta).size
    return round(min(ancho_max, w / 120, alto_max * w / h), 2)


def figura(captura, pie_fig):
    ruta = os.path.join(CAPTURAS, captura)
    FIG[0] += 1
    USADAS.append(captura)
    imagen(doc, ruta, f'Figura {FIG[0]}: {pie_fig}', ancho=ancho_de(ruta), col_pie='475569')


def modulo(nombre, funcional, tecnica, captura=None, pie_fig=None):
    N[0] += 1
    juntos = captura is not None
    parrafo(doc, f'{N[0]}. {nombre}', 11.5, True, NOCHE, antes=10, despues=3).paragraph_format.keep_with_next = True
    parrafo_mixto(doc, [('Descripción funcional: ', True), (funcional, False)], col=TEXTO,
                  alineacion='justificado').paragraph_format.keep_with_next = True
    parrafo_mixto(doc, [('Arquitectura técnica: ', True), (tecnica, False)], col=TEXTO,
                  alineacion='justificado').paragraph_format.keep_with_next = juntos
    if captura:
        figura(captura, pie_fig)


def logo_para_fondo_claro():
    """El logo trae los blancos para fondo oscuro; se pasan al azul noche, como hace procesarLogo() en el frontend."""
    if not os.path.exists(LOGO):
        return None
    im = Image.open(LOGO).convert('RGBA')
    datos = []
    for (rr, gg, bb, a) in im.getdata():
        if a and max(rr, gg, bb) - min(rr, gg, bb) < 40:   # blancos, grises y negros
            datos.append((0x1B, 0x24, 0x30, a))
        else:
            datos.append((rr, gg, bb, a))
    im.putdata(datos)
    ruta = os.path.join(tempfile.gettempdir(), 'jcb_logo_claro_informe.png')
    im.save(ruta)
    return ruta


# ------------------------------------------------------------------ portada
for _ in range(3):
    parrafo(doc)
logo = logo_para_fondo_claro()
if logo:
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.add_run().add_picture(logo, width=Inches(2.2))
    parrafo(doc, despues=18)
parrafo(doc, 'Informe de Proyecto de Desarrollo de Software:', 22, True, NOCHE, 'centro', despues=0)
parrafo(doc, 'JCB CONECTA', 26, True, DORADO_TEXTO, 'centro', despues=2)
parrafo(doc, 'Plataforma B2B entre compradores de Venezuela y fabricantes de Gamarra (Perú)', 13, False, NOCHE,
        'centro', despues=30)
parrafo(doc, 'Nombre: Max Jeremy La chira Palomino', 14, True, NOCHE, 'centro', despues=4)
parrafo(doc, 'Empresa: IntelectaLab', 13, True, NOCHE, 'centro', despues=4)
parrafo(doc, 'Cliente: JCB', 12, False, TEXTO, 'centro', despues=4)
parrafo(doc, 'Fecha: 10/12/2026 · Versión del sistema: Fase 1 (E0 a E6, revisión E7–E35) y Fase 2 (F2-1 y F2-2)',
        11, False, TEXTO, 'centro')
salto_pagina(doc)

# ------------------------------------------------------------------ contenido
parrafo(doc, 'Tabla de contenido', 16, True, NOCHE, 'centro', despues=8)
t_tabla(['N.°', 'Contenido'], [
    ['1', 'Resumen'], ['2', 'Introducción'], ['3', 'Análisis del problema'], ['4', 'Requisitos del sistema'],
    ['5', 'Diseño del sistema'], ['6', 'Tecnologías utilizadas'], ['7', 'Desarrollo e implementación'],
    ['8', 'Pruebas y validación'], ['9', 'Hallazgos y errores encontrados (y su resolución)'],
    ['10', 'Resultados y conclusiones'],
], [0.8, 5.7])
salto_pagina(doc)

# ------------------------------------------------------------------ resumen
titulo('RESUMEN')
texto('El presente informe documenta el desarrollo de JCB CONECTA, una plataforma web B2B operada por JCB que conecta a '
      'empresas compradoras de Venezuela con fabricantes textiles de Gamarra (Lima, Perú). La plataforma reúne en un solo '
      'lugar el catálogo de los fabricantes verificados, la cotización con escalas de precio, el chat protegido, la orden '
      'con sus hitos de producción (TRADE PROTECT), el control de los anticipos (ADVANCE CONTROL), la logística en Lima, '
      'los pagos al fabricante y los paneles de indicadores para JCB, el comprador y el fabricante.')
texto('Se describen el problema que atiende, los requisitos implementados, el diseño de la arquitectura (API Laravel 13 '
      'con PHP 8.4 y frontend React 19 sobre MySQL 8), las tecnologías usadas y el detalle de los módulos construidos, con '
      'capturas tomadas del sistema durante la verificación de cada entrega, con datos de prueba de la base local.')
texto('El trabajo partió del análisis del prototipo aprobado el 06/12/2026. Entre el 07/12/2026 y el 10/12/2026 se '
      'construyó la Fase 1 completa (entregas E0 a E6), se corrigieron los 29 hallazgos de la revisión general (E7 a E35), '
      'se aplicó el diseño con la marca JCB, se agregó autoayuda, filtros y tarjetas dinámicas en todas las pantallas, y se '
      'entregaron las dos primeras entregas de la Fase 2: F2-1 (control interno y postventa) y F2-2 (pagos al fabricante y '
      'trading). El sistema está publicado en el servidor de desarrollo https://conecta-peru.intelectalab.com.')
texto('Finalmente se expone cómo se verificó cada entrega (16 archivos de pruebas automatizadas con 100 pruebas y 1231 '
      'comprobaciones, recorridos en el navegador con usuarios de cada rol y validación del SQL documentado), los errores '
      'encontrados con su solución y el estado del proyecto, incluidos los puntos que siguen pendientes.')

titulo('INTRODUCCIÓN')
texto('Este documento presenta el trabajo realizado en JCB CONECTA desde su inicio (06/12/2026) hasta el 10/12/2026. Se '
      'elaboró a partir del código del repositorio, del historial de git, de los documentos de análisis y de cambios de '
      'cada entrega (docs/analisis y docs/cambios), de las notas de versión y de la guía de despliegue.')
texto('El objetivo general fue construir una plataforma que permita a JCB intermediar o comercializar (trading) la '
      'compra de confecciones entre Venezuela y Perú con control y evidencia: quién cotizó qué, con qué precio, qué se '
      'pagó, en qué etapa está cada orden y qué datos ve cada parte.')
texto('Los objetivos específicos fueron: registrar y verificar a compradores y fabricantes con sus documentos; publicar '
      'un catálogo moderado; cotizar con escalas, contraoferta y muestras; proteger la conversación entre las partes; '
      'llevar la orden por sus seis hitos con anticipo, términos aceptados, recepción, almacén y envío; pagar al fabricante '
      'con aprobación; atender reclamos, devoluciones y cancelaciones; medir la operación con indicadores; y controlar el '
      'acceso con roles, permisos por nivel, verificación en dos pasos y bitácora.')

titulo('ANÁLISIS DEL PROBLEMA')
subtitulo('Contexto y problemática')
texto('Un comprador venezolano que quiere producir en Gamarra no conoce a los talleres, no puede verificar su seriedad y '
      'corre el riesgo de pagar un anticipo sin garantía de entrega. El fabricante, a su vez, no tiene un canal ordenado '
      'para recibir pedidos del exterior. Si las partes se contactan directamente, JCB pierde el control de la operación y '
      'de su comisión o margen. JCB entregó un prototipo navegable (versión de escritorio y de celular) con las pantallas '
      'esperadas, pero con datos fijos, reglas contradictorias en algunos puntos y sin servidor.')
subtitulo('Solución desarrollada')
vinetas(doc, [
    'Antes de programar se analizó el prototipo y se respondieron 42 preguntas de negocio (P-01 a P-42) en la Fase 1 y '
    '20 más (P-43 a P-62) en la Fase 2; cada decisión quedó escrita y aprobada.',
    'Solo los fabricantes evaluados (documentos verificados y puntaje mínimo) publican, y solo los compradores aprobados '
    'cotizan. Los productos pasan por moderación.',
    'La cotización termina en una orden con la modalidad elegida: A · Intermediación (comisión) o B · Trading (margen), '
    'con el porcentaje congelado. Cada parte ve solo los montos que le corresponden.',
    'El chat retiene teléfonos, correos, canales externos y enlaces para que las partes no se salten la plataforma.',
    'El anticipo se verifica y se vincula a la orden; la producción no empieza sin los términos aceptados por ambas '
    'partes, y la entrega se registra con el envío.',
    'Los pagos al fabricante se solicitan y los aprueba otra persona: nadie aprueba lo que solicitó.',
    'Todo cambio queda en la bitácora y lo eliminado pasa a la Papelera, desde donde se puede restaurar.',
], col=TEXTO)

titulo('REQUISITOS DEL SISTEMA')
subtitulo('Requisitos funcionales implementados')
vinetas(doc, [
    ('Acceso y seguridad: ', 'ingreso con correo y contraseña, verificación en dos pasos obligatoria para el personal de '
     'JCB, recuperación y creación de contraseña por enlace, sesiones activas y cierre por inactividad.'),
    ('Roles y permisos: ', '9 roles (7 internos, Comprador y Fabricante); menú armado desde la base; permisos por módulo '
     'con niveles Ver, Editar y Aprobar para el personal interno.'),
    ('Empresas y membresías: ', 'registro público en 4 pasos con documentos, invitación de fabricantes, evaluación con '
     '6 documentos y 4 criterios, aprobación de compradores, planes con límites y solicitudes de cambio de plan.'),
    ('Catálogo: ', 'productos con fotos, video, variantes color por talla, especificaciones y precios por volumen; '
     'moderación, favoritos, fabricantes verificados, recomendaciones con pesos configurables y búsqueda global (Ctrl+K).'),
    ('Motor comercial: ', 'cotización simple o por tallas y colores, respuesta con escalas, contraoferta, aceptación con '
     'modalidad A o B, vencimiento automático, muestras y chat protegido con revisión y apelación.'),
    ('Operación: ', 'órdenes con expediente 360°, seis hitos TRADE PROTECT, términos aceptados, evidencias de producción, '
     'ADVANCE CONTROL de anticipos, planificación y capacidad, recepción, almacén, embalaje y envío, y documentos PDF.'),
    ('Finanzas: ', 'pagos al fabricante con solicitud y aprobación, ajustes al saldo, cadena de compras y trading para la '
     'modalidad B, estado de cuenta del comprador y «Mis pagos y saldos» del fabricante.'),
    ('Postventa: ', 'casos de reclamo, devolución y cancelación con área responsable, plazo en días hábiles (con feriados) '
     'y conversación; cancelación de órdenes con reembolso del anticipo; calificación del fabricante.'),
    ('Red y relación: ', 'centro de control, reportes con exportación a Excel, inicio por rol, programa «Recomienda y gana» '
     'con puntos y premios, comunicados, ayuda con preguntas frecuentes y tickets de soporte.'),
    ('Apoyo al usuario: ', 'autoayuda en cada pantalla, filtros desplegables y tarjetas dinámicas que filtran las listas.'),
], col=TEXTO)
subtitulo('Requisitos no funcionales implementados')
vinetas(doc, [
    ('Seguridad: ', 'tokens de Sanctum con vencimiento, cierre por inactividad de 30 minutos, límites de intentos por '
     'correo, por IP y por cuenta, límite de códigos del segundo paso, CORS limitado al dominio del frontend y archivos en '
     'disco privado servidos con permiso o con URL firmada.'),
    ('Privacidad comercial: ', 'cada parte ve solo sus registros y sus montos: el fabricante no ve el total del comprador '
     'ni su anticipo, y en la modalidad B el comprador ve solo su total.'),
    ('Trazabilidad: ', 'bitácora inmutable (incluye la lectura de conversaciones por JCB), borrado lógico con cascada y '
     'Papelera con restauración.'),
    ('Idioma y formato: ', 'todo en español, también los errores del servidor; zona horaria de Lima; montos en US$ con '
     'un solo formato y precios mostrados siempre sin impuesto.'),
    ('Configuración: ', 'comisión, margen, impuesto, costeo, filtros, puntos y nueve umbrales de operación se cambian en '
     'Configuración, sin tocar el código.'),
    ('Usabilidad: ', 'una sola aplicación adaptable a computadora y celular, con pestañas inferiores en pantallas chicas, '
     'autoayuda por pantalla y mensajes de validación claros.'),
    ('Independencia: ', 'la tipografía Archivo viene incluida en el proyecto; los PDF se generan en el servidor (dompdf) '
     'y la duración de los videos se mide en el servidor (getID3), sin servicios externos.'),
    ('Mantenibilidad: ', 'lógica de negocio en servicios del backend y en hooks del frontend, catálogo único de estados y '
     'cambios de base de datos en migraciones repetibles y en un SQL documentado por secciones.'),
], col=TEXTO)

# ------------------------------------------------------------------ diseno
titulo('DISEÑO DEL SISTEMA')
subtitulo('Arquitectura y flujos técnicos')
texto('El sistema separa una API JSON en Laravel (jcb-conecta-backend) y una aplicación de una sola página en React '
      '(jcb-conecta-frontend). En el servidor, nginx sirve el frontend compilado y envía /api a PHP-FPM 8.4 con un pool '
      'propio. Los controladores solo reciben y validan; las reglas viven en servicios (por ejemplo CotizacionService, '
      'OrdenService, AnticipoService o PagoFabricanteService). Los flujos clave son:')
recuadro_jcb('FLUJO 1: PETICIÓN, SESIÓN Y PERMISOS', [
    ('Paso 1 [Petición] ➔', 'El frontend envía la petición a /api con el token de Sanctum, desde una sola instancia de axios.'),
    ('Paso 2 [Sesión] ➔', 'El middleware ControlarSesion rechaza los tokens vencidos o inactivos por más de 30 minutos y '
     'los usuarios desactivados.'),
    ('Paso 3 [Permiso] ➔', 'VerificarPermisoRuta busca la ruta en config/permisos_rutas.php y exige el módulo y el nivel '
     '(Ver, Editar o Aprobar) del rol; una prueba comprueba que todas las rutas estén declaradas.'),
    ('Paso 4 [Alcance] ➔', 'El servicio filtra por la empresa del usuario (nunca por un id enviado por el frontend) y '
     'arma la respuesta con los montos que esa parte puede ver, con mensajes en español.'),
])
recuadro_jcb('FLUJO 2: DE LA COTIZACIÓN A LA ORDEN', [
    ('Paso 1 [Solicitud] ➔', 'El comprador cotiza desde la ficha (cantidad mínima, límite mensual del plan, sin datos de '
     'contacto); se crea CT-0001 y, si la pidió, la muestra.'),
    ('Paso 2 [Respuesta] ➔', 'El fabricante responde con escalas de precio, plazo, validez, condición de pago e indicador '
     'de impuesto; el comprador puede enviar una contraoferta.'),
    ('Paso 3 [Aceptación] ➔', 'El comprador elige la modalidad A o B; se bloquea la fila, se congela el porcentaje de JCB '
     'y se crea la orden OC-AAMM-NNN con el total que paga.'),
    ('Paso 4 [Vencimiento] ➔', 'La tarea cotizaciones:vencer marca cada hora las cotizaciones cuya validez pasó.'),
])
recuadro_jcb('FLUJO 3: ORDEN, ANTICIPO Y TRADE PROTECT', [
    ('Paso 1 [Anticipo] ➔', 'El comprador registra el anticipo; Finanzas lo verifica, lo confirma y lo vincula si cubre la '
     'condición de pago (hito 1).'),
    ('Paso 2 [Producción] ➔', 'Con los términos aceptados por ambas partes, el fabricante marca los hitos 2 a 4 y sube '
     'evidencias.'),
    ('Paso 3 [Lima] ➔', 'JCB registra la recepción con el ingreso al almacén (hito 5), arma la ficha de embalaje y envío '
     'y registra la salida a despacho.'),
    ('Paso 4 [Entrega] ➔', 'La fecha de entrega del envío marca el hito 6, el anticipo pasa solo a Aplicado y el '
     'comprador califica al fabricante.'),
])
recuadro_jcb('FLUJO 4: PAGO AL FABRICANTE CON APROBACIÓN (F2-2)', [
    ('Paso 1 [Solicitud] ➔', 'Compras pide un pago (adelanto al taller o saldo) por hasta lo que aún se puede solicitar: '
     'saldo = valor ± ajustes aprobados − pagos.'),
    ('Paso 2 [Aprobación] ➔', 'Otra persona con nivel Aprobar la aprueba o la rechaza con motivo; nadie decide lo que '
     'solicitó.'),
    ('Paso 3 [Pago] ➔', 'Finanzas registra el pago de la solicitud aprobada con su número de operación; la orden y la '
     'solicitud se bloquean dentro de la transacción para evitar pagos dobles.'),
    ('Paso 4 [Aviso] ➔', 'El fabricante recibe el aviso y lo ve en «Mis pagos y saldos»; en la modalidad B el pago completo '
     'cumple el paso 2 de la cadena de trading.'),
])
subtitulo('Diseño de la interfaz (UI)')
vinetas(doc, [
    'Paleta tomada del logo: dorado #b88f51 como acento y azul noche #1b2430 como base; contraste de los textos AA '
    '(texto 14.8:1, texto suave 5.5:1).',
    'Tipografía Archivo en todas las pantallas, con títulos y cifras en su versión expandida.',
    'Menú lateral oscuro con el logo, agrupado por secciones (Operación, Plataforma, Control y las del comprador y el '
    'fabricante), con la pantalla activa marcada con la «puntada» dorada y contadores de pendientes. Desde el 10/12/2026 '
    'los grupos se pliegan.',
    'Pantallas de acceso con un panel de marca que muestra una costura dorada que une las seis etapas de una orden.',
    'Barra superior con la sección y la pantalla actual, buscador, campana de notificaciones e iniciales del usuario.',
    'Componentes comunes (botón, campo, tabla con paginación, modal, confirmación, tarjeta de indicador, insignias de '
    'estado, pestañas) para que todas las pantallas se vean igual.',
], col=TEXTO)
figura('diseno/04_ingreso_costura.jpg', 'Pantalla de ingreso con el panel de marca y la costura de las seis etapas.')
figura('menu/01-grupos-plegados.jpg', 'Menú lateral con los grupos «Operación» y «Plataforma» plegados (10/12/2026).')
subtitulo('Experiencia de usuario (UX)')
vinetas(doc, [
    'Cada pantalla tiene el botón «Ayuda», que abre para qué sirve, los pasos de sus tareas, sus preguntas frecuentes y '
    '«Escribir a soporte», que crea un ticket con la pantalla indicada.',
    'Filtros desplegables, búsqueda y «Limpiar filtros» en las listas; las tarjetas de indicadores filtran la lista al '
    'pulsarlas y se recalculan con los filtros.',
    'Los indicadores del Inicio llevan a su pantalla, algunos ya filtrada (por ejemplo, «Por aceptar»).',
    'Confirmaciones antes de acciones delicadas, botones que se bloquean mientras guardan y avisos con el motivo real del '
    'servidor, con «Reintentar» si algo no carga.',
    'En el celular, el comprador y el fabricante usan pestañas inferiores (Inicio, Catálogo o Productos, Pedidos, Chat, '
    'Cuenta) y los indicadores pasan a dos columnas.',
], col=TEXTO)
figura('autoayuda/01_ayuda_mis_ordenes.jpg', 'Panel de autoayuda de «Mis órdenes» del comprador.')

titulo('TECNOLOGÍAS UTILIZADAS')
t_tabla(['Ámbito', 'Tecnología'], [
    ['Lenguajes', 'PHP 8.4 (backend) y JavaScript con JSX (frontend)'],
    ['Backend', 'Laravel 13, Laravel Sanctum 4, barryvdh/laravel-dompdf 3, maatwebsite/excel 4, pragmarx/google2fa 9, '
     'james-heinrich/getid3 (duración de videos)'],
    ['Frontend', 'React 19, Vite 8, Tailwind CSS 4, React Router 7, axios, recharts, exceljs, lucide-react y la '
     'tipografía @fontsource-variable/archivo'],
    ['Pruebas automatizadas', 'PHPUnit de Laravel (tests/Feature) y oxlint para el frontend'],
    ['Base de datos', 'MySQL 8.0 (en desarrollo, en Docker en el puerto 3307)'],
    ['Servidor de desarrollo', 'Ubuntu 24.04, nginx, PHP-FPM 8.4 con pool propio, Composer 2.9, Node 20, cron para las '
     'tareas programadas y certificado de Let’s Encrypt'],
    ['Control de versiones', 'Git y GitHub (despliegue con clave de solo lectura)'],
], [1.6, 4.9])

# ------------------------------------------------------------------ desarrollo
titulo('DESARROLLO E IMPLEMENTACIÓN')
subtitulo('Etapas desarrolladas')
texto('El trabajo se organizó en entregas. Cada una partió de un análisis aprobado y terminó con migraciones repetibles, '
      'su sección en docs/DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql, pruebas automatizadas, notas de versión y un documento de '
      'cambios con capturas. Los errores encontrados se informaron con un código (E1, E2…) y se corrigieron después de su '
      'aprobación.')
t_tabla(['Entrega', 'Alcance desarrollado', 'Sección SQL', 'Estado'], [
    ['Análisis', 'Análisis del prototipo: pantallas por rol, modelo de datos, flujos, indicadores y preguntas P-01 a P-42',
     '—', 'Aprobado (06/12/2026)'],
    ['E0', 'Base: proyecto, idioma, ingreso con dos pasos, sesiones, roles y permisos, bitácora, configuración, Papelera, '
     'Mi cuenta', '1 a 4', 'Completado'],
    ['E1', 'Empresas y membresías: registro, invitación, evaluación de fabricantes, compradores, planes, Mi cuenta de '
     'empresa', '5 y 6', 'Completado'],
    ['E2', 'Catálogo: productos, moderación, catálogo del comprador, ficha, favoritos, recomendaciones, búsqueda global',
     '7 y 8', 'Completado'],
    ['E3', 'Motor comercial: cotizaciones, escalas, contraoferta, aceptación A/B, muestras, chat protegido y revisión',
     '9 y 10', 'Completado'],
    ['E4', 'Operación: órdenes, expediente 360°, hitos, términos, ADVANCE CONTROL, recepción, planificación, PDF, '
     'calificación', '11 y 12', 'Completado'],
    ['E5', 'Logística y finanzas: almacén, embalaje y envío, pagos al fabricante, estado de cuenta, proveedores, clientes',
     '13 y 14', 'Completado'],
    ['E6', 'Paneles y red: centro de control, reportes, inicio por rol, referidos, premios, ayuda, tickets, comunicados, '
     'celular', '15 y 16', 'Completado'],
    ['Revisión', 'Corrección de los hallazgos E7 a E35 de la revisión general', '17', 'Completado'],
    ['Diseño', 'Marca JCB, logo procesado, pantallas de acceso, estructura de la aplicación y panel temporal de diseño',
     '—', 'Completado (panel temporal activo)'],
    ['Análisis F2', 'Análisis de la Fase 2 y preguntas P-43 a P-62', '—', 'Aprobado (08/12/2026)'],
    ['F2-1', 'Control interno y postventa: permisos por nivel, casos, cancelación de órdenes, días hábiles y feriados',
     '18', 'Completado'],
    ['Autoayuda', 'Autoayuda en las 46 pantallas (etapa 1) y filtros y tarjetas dinámicas en JCB (etapa 2) y en comprador '
     'y fabricante (etapa 3)', '19', 'Completado'],
    ['F2-2', 'Pagos al fabricante con aprobación, ajustes, compras y trading, Mis pagos y saldos', '20', 'Completado'],
    ['Menú', 'Grupos plegables en el menú lateral', '—', 'Hecho, sin publicar'],
    ['F2-3 a F2-6', 'Almacén con inspección y Kardex, exportación, membresías pagadas y publicidad, chatbot y WhatsApp',
     '—', 'Pendiente'],
], [0.9, 3.75, 0.8, 1.05])

subtitulo('Cronograma de entregas (según el repositorio)')
t_tabla(['Commit', 'Fecha', 'Contenido'], [
    ['0ffcede', '06/12/2026', 'Commit inicial del repositorio, el mismo día de la aprobación del análisis del prototipo.'],
    ['a1339ab', '07/12/2026', 'Fase 1 de JCB CONECTA (E0 a E6) y correcciones de la revisión general (E7 a E35).'],
    ['63fc1e2', '08/12/2026', 'Diseño con la marca JCB y panel temporal de logo y colores.'],
    ['7cb4649', '08/12/2026', 'Guía de despliegue; publicación en el servidor de desarrollo.'],
    ['7a14ce3, daf9fd8', '08/12/2026', 'F2-1: permisos por nivel, reclamos y casos, cancelación de órdenes y feriados; '
     'limpieza de código.'],
    ['0d07487, 8f01c62', '08/12/2026', 'Pantallas de acceso con la costura y estructura de la aplicación (tipografía '
     'Archivo, fondos fríos, puntada en el menú).'],
    ['7f24211', '08/12/2026', 'Revisión general del diseño y autoayuda por pantalla (etapa 1).'],
    ['bad8ebb, 660144e', '08/12/2026', 'Filtros desplegables y tarjetas dinámicas en las pantallas de JCB (etapa 2) y de '
     'comprador y fabricante (etapa 3).'],
    ['ad6ca4e', '08/12/2026', 'F2-2: pagos al fabricante con aprobación, ajustes, trading y Mis pagos.'],
    ['497de6e', '09/12/2026', 'F2-2: bloqueo al pagar, aprobar y rechazar solicitudes de pago simultáneas.'],
    ['Sin commit', '10/12/2026', 'Menú lateral con grupos plegables (cambio en el área de trabajo, sin publicar).'],
], [1.25, 1.0, 4.25])

subtitulo('Trazabilidad de requisitos')
t_tabla(['Req.', 'Alcance', 'Componentes principales', 'Verificación'], [
    ['RF-01', 'Acceso, dos pasos y sesión', 'AuthController, DosPasosService, SesionService, ControlarSesion',
     'AccesoTest, RevisionGeneralTest, navegador'],
    ['RF-02', 'Roles, permisos por nivel y menú', 'EquipoController, MenuService, VerificarPermisoRuta, '
     'config/permisos_rutas.php', 'EquipoTest, PermisosYMenuTest, RutasDeclaradasTest'],
    ['RF-03', 'Empresas, evaluación y membresías', 'RegistroController, EvaluacionController, EmpresaService, '
     'MembresiaService', 'EmpresasTest, navegador'],
    ['RF-04', 'Catálogo, recomendaciones y búsqueda', 'MisProductosController, CatalogoService, RecomendacionService, '
     'BusquedaService, MediaService', 'CatalogoTest, navegador'],
    ['RF-05', 'Cotizaciones, contraoferta y muestras', 'CotizacionController, CotizacionService, MuestraService',
     'MotorComercialTest, navegador'],
    ['RF-06', 'Chat protegido', 'ChatController, ChatRevisionController, FiltroContactoService', 'ChatTest, navegador'],
    ['RF-07', 'Órdenes, hitos, anticipos y PDF', 'OrdenService, ExpedienteService, AnticipoService, '
     'DocumentoOrdenService', 'OrdenesTest, navegador'],
    ['RF-08', 'Recepción, almacén, envío y estado de cuenta', 'RecepcionController, AlmacenService, EnvioService, '
     'EstadoCuentaService', 'LogisticaFinanzasTest, navegador'],
    ['RF-09', 'Paneles, reportes, referidos y soporte', 'PanelService, IndicadoresService, ReferidoService, '
     'SoporteService', 'PanelesRedTest, navegador'],
    ['RF-10', 'Casos, cancelaciones y feriados', 'CasoController, CasoService, FeriadoController',
     'ControlInternoPostventaTest, navegador'],
    ['RF-11', 'Pagos al fabricante y trading', 'PagoFabricanteService, TradingService, TradingController',
     'PagosTradingTest, navegador'],
    ['RF-12', 'Bitácora, Papelera y configuración', 'BitacoraService, PapeleraService, ConfiguracionService',
     'ConfiguracionYBitacoraTest, PapeleraTest'],
    ['RF-13', 'Autoayuda, filtros y tarjetas', 'src/ayuda/contenido, useAyudaPantalla, useFiltrosLista',
     'Script de cobertura y navegador'],
], [0.6, 1.7, 2.75, 1.45])

subtitulo('Módulos desarrollados')
texto('A continuación se describe cada módulo con su funcionamiento y su implementación. Las figuras se tomaron entre el '
      '07/12/2026 y el 10/12/2026 durante la verificación de cada entrega, en la base local con usuarios y empresas de '
      'prueba («Confecciones Prueba SAC», «Contacto Prueba», códigos OC-2612-001 y siguientes); no son datos reales de '
      'clientes. Las capturas de E0 a E3 son anteriores al diseño con la marca JCB y muestran los estilos provisionales.')

modulo('Ingreso, verificación en dos pasos y Mi cuenta',
       'La persona ingresa con su correo y su contraseña, con la opción «Mantener sesión». El personal de JCB debe '
       'confirmar un código de seis dígitos de su aplicación autenticadora. Las cuentas nuevas crean su contraseña desde '
       'un enlace, con un medidor de fortaleza. En «Mi cuenta y seguridad» cada usuario cambia su contraseña, ve y cierra '
       'sus sesiones activas, elige qué avisos recibe en la aplicación y por correo, y acepta la política de privacidad; '
       '«Solicitar mis datos» abre un ticket de soporte.',
       'AuthController con tres límites de intentos (correo con IP, cuenta desde cualquier IP con bloqueo de 15 minutos '
       'e IP con cualquier correo), DosPasosService (google2fa, cinco códigos errados como máximo y sin reutilizar un '
       'código), tokens de Sanctum con vencimiento de 720 minutos y cierre por inactividad de 30 minutos (ControlarSesion).',
       'e0/07-cuenta-seguridad.jpg', 'Mi cuenta y seguridad: contraseña, dos pasos, sesión actual y privacidad (estilos '
       'provisionales de E0).')
modulo('Equipo y permisos',
       'El administrador agrega usuarios internos con su rol (Administrador, Gerencia, Comercial, Finanzas, Compras, '
       'Almacén o Exportaciones), los activa o desactiva y reenvía el acceso. La matriz de permisos asigna a cada rol el '
       'nivel Ver, Editar o Aprobar en cada módulo; Aprobar se exige para aprobar cancelaciones, reembolsar anticipos y '
       'aprobar pagos al fabricante, y nadie aprueba lo que solicitó.',
       'EquipoController y EquipoService, tablas modulos y rol_modulo con la columna de nivel, menú servido por '
       'GET /api/menu (MenuService) y middleware VerificarPermisoRuta. No se puede desactivar al último administrador '
       'activo ni a uno mismo; al desactivar se cierran las sesiones.',
       'f2-1/07_matriz_niveles.jpg', 'Matriz de permisos con los niveles Ver, Editar y Aprobar.')
modulo('Bitácora, configuración y Papelera',
       'La bitácora registra quién hizo qué, cuándo y desde qué IP, incluidas las descargas de documentos y la lectura de '
       'conversaciones por JCB, y no se puede editar ni borrar. Configuración agrupa la comisión A, el margen B, la tasa '
       'de impuesto, el costeo referencial, los límites de video, los feriados y las nueve «Reglas de operación». La '
       'Papelera reúne lo eliminado (usuarios, productos, fotos, variantes y documentos de empresas) para restaurarlo.',
       'BitacoraService, ConfiguracionService (validación de rango y registro del cambio en la bitácora), FeriadoController '
       'y PapeleraService con el borrado lógico en cascada por fecha; no se restaura lo que choca con lo vigente.',
       'revision/01_configuracion_reglas.jpg', 'Configuración: grupo «Reglas de operación» con los umbrales ajustables.')
figura('revision/02_papelera_entidades.jpg', 'Papelera con las pestañas de fotos, variantes y documentos de empresas.')
modulo('Crear cuenta e invitación de fabricantes',
       'El registro público tiene cuatro pasos: tipo de cuenta, datos de la empresa (RIF para el comprador, RUC y punto '
       'de producción para el fabricante), documentos y confirmación con la aceptación de términos y privacidad. El '
       'comprador queda Pendiente y el fabricante En revisión, con su usuario desactivado hasta la aprobación. JCB también '
       'puede invitar a un fabricante con un enlace que precarga sus datos y vence según la configuración.',
       'RegistroController y RegistroService; archivos PDF hasta 10 MB e imágenes hasta 5 MB en storage/app/private, '
       'servidos solo a la empresa dueña o al personal con el módulo de empresas; consentimientos con versión, fecha e IP.',
       'e1/03-registro-confirmar.jpg', 'Crear cuenta: confirmación con el resumen y la aceptación de términos.')
modulo('Fabricantes, evaluación y compradores',
       'JCB filtra a los fabricantes por estado, cambia su plan, los suspende o reactiva y los evalúa: revisa y verifica '
       'sus seis documentos y puntúa cuatro criterios de 1 a 5. Aprobar exige un mínimo de documentos verificados y un '
       'promedio mínimo (4 y 3,0 por defecto, configurables). Los compradores se aprueban después de verificar sus '
       'documentos. Al aprobar se activa el usuario y se envía el enlace para crear la contraseña.',
       'FabricanteController, EvaluacionController, CompradorController y EmpresaService; el evento updated de la empresa '
       'habilita o bloquea a sus usuarios y cierra sus sesiones.',
       'e1/12-evaluacion-regla.jpg', 'Evaluación de un fabricante: con 3 documentos verificados la regla impide aprobar.')
figura('e1/13-evaluacion-aprobado.jpg', 'Fabricante aprobado con 4 documentos verificados.')
modulo('Membresías, Mi verificación y Mi cuenta de empresa',
       'Los planes de comprador y de fabricante tienen precio, límites de cotizaciones, productos y duración de video, '
       'nivel de recomendación y capacidad. La empresa solicita el cambio de plan y JCB lo aplica con la referencia de '
       'pago. En Mi cuenta la empresa ve sus datos, sus documentos verificados, sus direcciones de entrega (comprador) y su '
       'plan; el fabricante completa sus documentos en «Mi verificación» y ve la evaluación de JCB.',
       'MembresiaController y MembresiaService (tablas planes y solicitudes_plan), MiEmpresaController; todas las rutas '
       'de la empresa usan la empresa del usuario autenticado.',
       'e1/14-membresias-aplicada.jpg', 'Membresías: solicitud de cambio de plan aplicada con su referencia de pago.')
modulo('Mis productos y moderación del catálogo',
       'El fabricante sube productos con hasta 4 fotos, un video (MP4 o WebM de hasta 100 MB, con la duración máxima de su '
       'plan), variantes color por talla con stock, especificaciones (composición, gramaje, tejido, cuidado, capacidad '
       'mensual, días de producción) y precio con indicador de impuesto; los pausa, reactiva o elimina. JCB revisa la '
       'ficha completa y publica o rechaza con motivo.',
       'MisProductosController, ProductoService (filtro de contacto en nombre y descripción), CatalogoAdminController, '
       'DuracionVideoService (getID3) y MediaService con URL firmada de 60 minutos.',
       'e2/03-moderacion-ficha.jpg', 'Catálogo y videos: JCB revisa la ficha y puede publicar o rechazar.')
modulo('Catálogo del comprador, ficha y recomendaciones',
       'El comprador busca por producto o fabricante, ordena por recomendación o precio y filtra por precio máximo, '
       'fabricante, favoritos y categoría. La ficha muestra galería, video, precio sin impuesto, pedido mínimo, variantes '
       'con disponibilidad, precios por volumen, especificaciones y productos similares. JCB ajusta los pesos del algoritmo '
       'de recomendación y ve una vista previa por comprador; el mismo cálculo ordena el catálogo. La búsqueda global '
       '(Ctrl+K) encuentra productos, fabricantes, compradores, órdenes y cotizaciones según el rol.',
       'CatalogoController, CatalogoService, RecomendacionService (afinidad, novedad, calificación y plan), '
       'BusquedaService y producto_vistas para «más vistos».',
       'e2/09-ficha-variantes-escalas.jpg', 'Ficha del producto: variantes con stock, precios por volumen y especificaciones.')
figura('e2/05-recomendaciones.jpg', 'Recomendaciones: pesos del algoritmo y vista previa con el puntaje calculado.')
modulo('Cotizaciones y contraoferta',
       'El comprador pide una cotización simple o por tallas y colores (matriz, Incoterm, fecha requerida, muestra y '
       'especificaciones), dentro del límite mensual de su plan. El fabricante responde con escalas de volumen, plazo, '
       'validez, condición de pago e indicador de impuesto. El comprador puede hacer una contraoferta y luego acepta '
       'eligiendo la modalidad A o B, o rechaza. Al pasar la validez la cotización queda Vencida.',
       'CotizacionController y CotizacionService: códigos CT-0001 sin huecos (SecuenciaService), escala vigente según la '
       'cantidad, fila bloqueada al aceptar, porcentaje congelado en la orden y límites de cantidad y total (E27).',
       'e3/05-responder-con-escalas.jpg', 'El fabricante responde con escalas, plazo, validez y condición de pago.')
figura('revision/05_comprador_ve_sin_impuesto.jpg', 'El comprador ve precio, escalas y contraoferta sugerida sin '
       'impuesto (corrección E24).')
modulo('Muestras y chat protegido',
       'Las muestras pasan por Solicitada, Enviada (con courier y guía), Recibida y Aprobada o Rechazada. El chat une al '
       'comprador y al fabricante en una conversación general o ligada a una cotización; si un mensaje trae un teléfono, '
       'un correo, un canal externo o un enlace, se retiene y su autor puede apelar. En «Chat · revisión» JCB aprueba '
       'ocultando el dato o bloquea, resuelve apelaciones y supervisa en solo lectura.',
       'MuestraService, ChatController, ChatRevisionController y FiltroContactoService, que distingue fechas y cantidades '
       'de teléfonos; cada lectura de una conversación por JCB queda en la bitácora (E30).',
       'e3/04-chat-mensaje-retenido.jpg', 'Chat: el mensaje con WhatsApp queda retenido y se ofrece apelar.')
figura('e3/09-supervision-dato-oculto.jpg', 'Supervisión de JCB: mensaje original y versión publicada con «[dato oculto]».')
modulo('Órdenes y expediente 360°',
       'JCB y cada parte ven sus órdenes con indicadores (valor en curso, atrasadas, entregadas, con caso), vista de tabla '
       'con vistas rápidas y exportación a Excel, y vista de tablero por etapa. El expediente tiene las pestañas Resumen, '
       'Costeo, Producción, Documentos, Pagos, Términos y Auditoría, cada una solo para quien corresponde: el fabricante ve '
       'el valor de su mercadería y no el total del comprador. Los hitos muestran fecha plan, fecha real y desvío.',
       'OrdenController, OrdenService, ExpedienteService y RiesgoService (En plazo, Riesgo, Atrasada, Cancelada); '
       'evidencias de producción en disco privado; términos aceptados por cada parte con fecha e IP.',
       'diseno/09_ordenes_avance_costura.jpg', 'Órdenes de JCB con el avance de hitos en forma de costura.')
figura('e4/09-produccion-evidencia.jpg', 'Expediente: hitos 1 a 4 con fecha real y desvío, y evidencia de producción.')
modulo('ADVANCE CONTROL y anticipos',
       'El comprador registra su anticipo con el monto sugerido según la condición de pago, la referencia y un comprobante '
       'opcional. JCB lo verifica, lo confirma y lo vincula a la orden, lo que marca el hito 1; también puede '
       'reembolsarlo. El paso a «Aplicado» es automático al entregar la orden.',
       'AnticipoController y AnticipoService: solo se vincula si cubre la condición de pago (E12) y no se acepta un '
       'anticipo para una orden iniciada o que ya tiene uno (E6); comprobante protegido por permisos.',
       'e4/06-vincular-anticipo.jpg', 'ADVANCE CONTROL: vincular el anticipo AN-0001 a la orden OC-2612-001.')
modulo('Planificación y capacidad',
       'JCB y el fabricante ven el cronograma por hitos de las órdenes activas, la capacidad del mes frente a lo '
       'planificado (con niveles alto y medio configurables) y el calendario de entregas.',
       'PlanificacionController e IndicadoresService; la misma regla de carga alimenta el Centro de control (E14) y la '
       'API entrega el nivel de capacidad ya calculado.',
       'e4/10-planificacion-fabricante.jpg', 'Planificación y capacidad del fabricante: 600 de 1,500 unidades (40 %).')
modulo('Recepción, almacén, embalaje y envío',
       'JCB registra la recepción en Lima con bultos, peso, estado, unidades recibidas y ubicación, lo que crea el ingreso '
       'al almacén y marca el hito 5. El almacén muestra el saldo por orden y los movimientos (MV-0001…). La ficha de '
       'embalaje y envío guarda bultos, peso, dimensiones, foto, consignatario, destino, ruta, vía, transportista, guía y '
       'fechas; la salida a despacho exige la ficha y no supera el saldo, y la fecha de entrega marca el hito 6.',
       'RecepcionController, AlmacenService (los ingresos no superan la orden, E32) y EnvioService con el estado '
       'calculado Sin datos, Embalada, En tránsito o Entregada.',
       'e5/05-almacen-ingreso.jpg', 'Almacén: ingreso MV-0001 de 600 unidades en la ubicación A-01.')
figura('e5/07-ficha-embalaje.jpg', 'Ficha de embalaje y envío con la foto de los bultos.')
modulo('Documentos PDF',
       'El sistema genera la proforma, la orden de compra al fabricante, el acta de recepción, la constancia de entrega, '
       'el packing list, la factura comercial informativa, la guía de remisión Gamarra y el estado de cuenta, cada uno solo '
       'para la parte que corresponde. Cada descarga queda en la bitácora.',
       'DocumentoOrdenService con dompdf, fuente reducida a los caracteres usados (unos 25 KB por documento) y el mismo '
       'formato de montos que las pantallas. Los datos legales de JCB se leen del .env (pendiente Q3).',
       'e4/22-pdf-proforma.png', 'Proforma en PDF.')
figura('e5/19-pdf-packing-list.png', 'Packing list en PDF con los bultos de la ficha de embalaje.')
modulo('Estado de cuenta, proveedores y clientes',
       'El comprador ve sus cargos (órdenes) y abonos (anticipos válidos y pago del saldo), el saldo por pagar y el saldo a '
       'favor, y lo exporta a Excel o PDF. En «Mis proveedores» recompra con la misma cantidad, tallas e Incoterm. El '
       'fabricante ve en «Mis clientes» a sus compradores con sus órdenes y el valor de su mercadería.',
       'EstadoCuentaService, CuentaComercialController y la columna de orden de origen en las cotizaciones de recompra.',
       'e5/17-estado-cuenta.jpg', 'Estado de cuenta del comprador después de un reembolso.')
modulo('Calificación del fabricante',
       'El comprador califica al fabricante una vez por orden entregada. El promedio, las opiniones (sin la razón social '
       'del comprador) y los pedidos entregados aparecen en el perfil público, en Fabricantes y en la ficha, y la '
       'calificación entra al puntaje de recomendaciones.',
       'CalificacionService con índice único por orden; el promedio se recalcula al registrar cada calificación.',
       'e4/21-perfil-opiniones.jpg', 'Perfil público del fabricante con calificación y opinión.')
modulo('Centro de control y reportes',
       'El Centro de control muestra a JCB el valor transado, el ingreso de JCB, el pipeline y las alertas, lo que '
       'requiere atención hoy, el embudo comercial, el valor por mes, la red de fabricantes (carga, horas de respuesta y '
       'cumplimiento de hitos) y la actividad reciente. Reportes muestra volumen, ingreso, conversión, casos abiertos, '
       'órdenes por mes, fabricantes por plan, modalidad A/B y los mejores fabricantes, con rango de fechas y exportación '
       'a Excel.',
       'PanelService e IndicadoresService: cada indicador tiene una regla escrita y un único método usado por el panel y '
       'por el módulo de detalle; ninguna serie lleva valores fijos.',
       'diseno/06_estructura_centro_control.jpg', 'Centro de control con la estructura y la marca JCB.')
figura('e6/14-reportes.jpg', 'Reportes con rango de fechas y exportación a Excel.')
modulo('Inicio del comprador y del fabricante',
       'El comprador ve sus cotizaciones del mes frente al límite, órdenes en curso, cotizaciones por aceptar, anticipos '
       'activos, compras por mes, favoritos y recomendados. El fabricante ve solicitudes, órdenes activas, productos frente '
       'al límite, calificación, ventas por mes, productos más vistos y el uso de su plan. Los indicadores llevan a su '
       'pantalla.',
       'PanelController con los mismos servicios de indicadores; ContadoresService alimenta los pendientes del menú.',
       'e6/01-inicio-comprador.jpg', 'Inicio del comprador.')
figura('e6/17-movil-inicio.jpg', 'Inicio en el celular: indicadores en dos columnas y pestañas inferiores.')
modulo('Recomienda y gana, premios y comunicados',
       'Cada empresa tiene su código y enlace para recomendar a otras (también por WhatsApp). JCB avanza a cada referido '
       '(Invitado, Registrado, En evaluación, Calificado o Rechazado), configura los puntos y el vencimiento, y la empresa '
       'canjea sus puntos por un plan superior por 1, 3 o 12 meses o por beneficios. JCB envía comunicados a compradores, '
       'fabricantes o ambos, que llegan a la campana.',
       'ReferidoService (respuesta neutra y límite de 20 recomendaciones por hora, E31), tarea diaria premios:vencer que '
       'devuelve el plan base y NotificacionService para los comunicados.',
       'e6/16-canje-plan-superior.jpg', 'Canje de puntos por un plan superior con fecha de vencimiento.')
modulo('Ayuda y soporte',
       'Preguntas frecuentes, primeros pasos (5 por rol) y tickets TK-0001… con conversación. JCB los atiende en «Soporte '
       '(tickets)», responde y cierra.',
       'SoporteController y SoporteService con aislamiento entre empresas y aviso al responder.',
       'e6/11-ticket-respondido.jpg', 'Soporte responde un ticket del comprador.')
modulo('Reclamos, devoluciones y cancelaciones (F2-1)',
       'Un solo módulo de casos reemplaza a las incidencias. Cada caso tiene tipo, área responsable, plazo en días hábiles '
       '(5, 7 y 3 por defecto, sin fines de semana ni feriados) y una conversación con evidencias. La cancelación antes de '
       'la producción reembolsa todo el anticipo; con la producción iniciada requiere además la aceptación del fabricante '
       'y descuenta lo pagado al taller. La orden cancelada no avanza ni suma en los indicadores.',
       'CasoController, CasoService y FeriadoController; la aprobación exige el nivel Aprobar y rechaza las solicitudes de '
       'pago pendientes de esa orden.',
       'f2-1/02_caso_cancelacion_comprador.jpg', 'Caso de cancelación del comprador con el plazo en días hábiles y el '
       'reembolso previsto.')
figura('f2-1/06_expediente_orden_cancelada.jpg', 'Expediente de una orden cancelada con el caso vinculado.')
modulo('Pagos al fabricante con aprobación (F2-2)',
       'Cada pago al fabricante nace como solicitud (SP-0001) de adelanto al taller o de saldo. La aprueba o rechaza otra '
       'persona con nivel Aprobar y luego se registra con fecha, número de operación y comprobante. Los ajustes (AJ-0001) '
       'suman o descuentan al saldo por diferencias, calidad, devoluciones o penalidades, también con aprobación. La '
       'bandeja «Pendientes de aprobar o pagar» reúne lo de todas las órdenes.',
       'PagoFabricanteController y PagoFabricanteService (tablas solicitudes_pago_fabricante y ajustes_fabricante); las '
       'acciones bloquean la orden y la solicitud y vuelven a comprobar el estado dentro de la transacción.',
       'f2-2/02_bandeja_por_aprobar.jpg', 'Finanzas ve la solicitud y el ajuste por aprobar.')
figura('f2-2/03_pago_registrado.jpg', 'Pago registrado; el saldo baja con el ajuste aprobado.')
modulo('Compras y trading, modalidad B (F2-2)',
       'Para cada orden B con anticipo confirmado se sigue una cadena de cinco pasos: orden de compra nacional (ON-0001), '
       'pago al proveedor (se cumple solo al llegar el saldo a cero), propiedad de JCB (con la factura del fabricante), '
       'ingreso a inventario y factura de exportación (número y PDF del facturador de JCB). Se ven costo, venta, margen y '
       'dueño de la mercadería.',
       'TradingController y TradingService (tabla ordenes_compra_nacionales); cada paso guarda quién lo hizo y la fecha.',
       'f2-2/04_cadena_trading.jpg', 'Cadena de trading de OC-2612-001 con los pasos 1 a 4 cumplidos.')
modulo('Mis pagos y saldos (F2-2)',
       'El fabricante ve por orden el valor de su mercadería, los ajustes aprobados, lo cobrado, lo que falta cobrar y el '
       'estado (Por pagar, Solicitado, Aprobado, Pagado o Cancelada), con los comprobantes de cada pago.',
       'Mismo PagoFabricanteService con el alcance de la empresa del fabricante; módulo mis_pagos.',
       'f2-2/05_mis_pagos_fabricante.jpg', 'Mis pagos y saldos del fabricante.')
modulo('Filtros desplegables y tarjetas dinámicas',
       'Las pantallas de JCB, del comprador y del fabricante tienen filtros desplegables, búsqueda y «Limpiar filtros». '
       'Las tarjetas de indicadores filtran la lista al pulsarlas y se recalculan con los filtros; Mis cotizaciones y '
       'Solicitudes cambiaron sus pestañas por tarjetas.',
       'Componentes comunes BarraFiltros y hook useFiltrosLista; los estados salen de utils/estados.js.',
       'autoayuda/05_advance_control_filtros.jpg', 'ADVANCE CONTROL con filtros desplegables y tarjetas.')
modulo('Panel temporal de diseño',
       'Solo en el servidor de desarrollo, un panel permite probar otro logo y otros colores: la paleta se arma sola con '
       'los colores del logo, hay combinaciones listas y un botón para volver al diseño JCB. La prueba se guarda solo en el '
       'navegador de quien la hace. Se quitará cuando JCB elija el diseño final.',
       'Carpeta src/desarrollo, compilada solo con VITE_CONTROLES_DISENO=true; utils/marca.js arma la paleta con '
       'paletaDesde().',
       'diseno/02_panel_temporal.jpg', 'Panel temporal de diseño con otra combinación de colores.')

# ------------------------------------------------------------------ pruebas
titulo('PRUEBAS Y VALIDACIÓN')
subtitulo('Metodología')
texto('Cada entrega se verificó antes de darla por terminada, siempre en la base local o en una copia temporal. El backend '
      'tiene 16 archivos de pruebas automatizadas en tests/Feature con 100 pruebas. La última ejecución registrada en los '
      'documentos de cambios (F2-2, 09/12/2026) dio 100 de 100 correctas con 1231 comprobaciones; para este informe se '
      'contaron los archivos y las pruebas, sin volver a ejecutarlas.')
t_tabla(['Archivo de pruebas', 'Pruebas', 'Qué cubre'], [
    ['AccesoTest', '10', 'Credenciales, límites de intentos, vencimiento del token, dos pasos obligatorio, inactividad, '
     'recuperación sin revelar cuentas'],
    ['PermisosYMenuTest, RutasDeclaradasTest', '3 + 2', 'Menú por rol, 403 sin permiso y todas las rutas declaradas en '
     'permisos_rutas.php'],
    ['EquipoTest', '5', 'Alta de usuarios, rol inválido, último administrador, cierre de sesiones al desactivar'],
    ['ConfiguracionYBitacoraTest, PapeleraTest', '3 + 3', 'Rangos de configuración, bitácora inmutable, borrado en '
     'cascada y restauración'],
    ['EmpresasTest', '11', 'Registro, documentos, evaluación, invitación, planes y aislamiento entre empresas'],
    ['CatalogoTest', '14', 'Productos, límites del plan, moderación, favoritos, URL firmada, recomendaciones, búsqueda'],
    ['MotorComercialTest', '9', 'Ciclo de cotización, contraoferta, vencimiento, muestras, montos y % congelado'],
    ['ChatTest', '5', 'Filtro de contacto, retención, aprobación con dato oculto, apelación y supervisión'],
    ['OrdenesTest', '5', 'Flujo completo de la orden, montos y documentos por rol, anticipos e incidencias'],
    ['LogisticaFinanzasTest', '6', 'Almacén, envío, pagos, estado de cuenta, recompra y documentos de despacho'],
    ['PanelesRedTest', '5', 'Centro de control, reportes, inicio por rol, referidos, premios, tickets y comunicados'],
    ['RevisionGeneralTest', '10', 'Reglas nuevas de la revisión E7 a E35'],
    ['ControlInternoPostventaTest', '5', 'Niveles y matriz, días hábiles, cancelaciones y reglas de los casos'],
    ['PagosTradingTest', '4', 'Aprobación por otra persona, rechazo con motivo, ajustes, cadena de trading y permisos'],
], [2.3, 0.7, 3.5])
texto('Además de las pruebas automatizadas:')
vinetas(doc, [
    ('Recorridos en el navegador: ', 'cada flujo se recorrió con usuarios de cada rol (administrador, Finanzas, Compras, '
     'comprador y fabricante), revisando la consola. En la revisión general se abrieron las 56 pantallas del menú (26 de '
     'JCB, 16 del comprador y 14 del fabricante) sin errores. Los usuarios temporales se borraron al terminar.'),
    ('Verificación del SQL documentado: ', 'cada sección de docs/DOCUMENTACION_CAMBIOS_BD_COMPLETA.sql se ejecutó en una '
     'base temporal, dos veces sin duplicar datos, y se comparó con la base de desarrollo; las migraciones se probaron '
     'con migrate, rollback y migrate otra vez.'),
    ('Documentos PDF: ', 'se descargaron con la sesión de cada parte, se revisaron como imagen y se comprobó el 403 para '
     'quien no debe verlos.'),
    ('Frontend: ', 'el build compila en cada entrega y oxlint no suma avisos nuevos (bajó de 14 a 12 con F2-2).'),
    ('Cobertura de la autoayuda: ', 'un script comprobó que los 46 módulos activos tienen ayuda, sin claves duplicadas ni '
     'sobrantes.'),
    ('Errores numerados: ', 'cada error se informó con su código, dónde ocurre y qué ve el usuario, y se corrigió después '
     'de la aprobación.'),
], col=TEXTO)
subtitulo('Controles verificados en el servidor de desarrollo (08/12/2026)')
t_tabla(['Control', 'Resultado'], [
    ['https://conecta-peru.intelectalab.com/up', 'Responde 200 por HTTPS; HTTP redirige a HTTPS'],
    ['Pantalla de ingreso y rutas profundas del frontend', 'Responden 200'],
    ['auth/yo, menu y menu/contadores', '200 con tokens temporales de un usuario interno, un comprador y un fabricante; '
     'cada rol recibe su propio menú (tokens borrados al terminar)'],
    ['/.env', 'Responde 403'],
    ['CORS', 'Un origen ajeno no recibe la cabecera'],
    ['Migraciones', 'migrate --force sin migraciones pendientes'],
    ['Registros de errores', 'Sin errores en storage/logs ni en el log de nginx'],
    ['Certificado', 'Let’s Encrypt válido hasta el 07/03/2027, con renovación automática'],
    ['Tareas programadas', 'schedule:run cada minuto: cotizaciones:vencer cada hora y premios:vencer cada día a las 00:10'],
], [2.6, 3.9])
texto('Las entregas posteriores (F2-1, diseño, autoayuda y F2-2) se publicaron en el mismo servidor de desarrollo, según '
      'las notas de versión. No se ingresó con contraseña en el navegador sobre ese dominio. El menú con grupos '
      'plegables (10/12/2026) se verificó solo en local y no está publicado.')
subtitulo('Lo que no se pudo comprobar')
vinetas(doc, [
    'El envío real de correos: no hay servidor SMTP y los correos se escriben en el log.',
    'La subida de archivos con el selector del sistema operativo, la apertura de PDF en otra pestaña y las descargas de '
    'Excel en el navegador de pruebas; se comprobó que la API los entrega (200) y su contenido.',
    'La verificación en dos pasos con una aplicación autenticadora real: los códigos se calcularon con la misma clave.',
    'Copiar el enlace de referido y compartir por WhatsApp, y el vencimiento real de puntos y premios (cubierto por '
    'pruebas que adelantan la fecha).',
], col=TEXTO)

# ------------------------------------------------------------------ hallazgos
titulo('HALLAZGOS Y ERRORES ENCONTRADOS (Y SU RESOLUCIÓN)')
subtitulo('Errores numerados de las entregas (E1 a E6)')
hallazgos = [
    ('E1 y E2 · Creación de contraseña (E0)',
     'Al crear la contraseña desde el enlace, la sesión quedaba abierta y el texto del aviso no era claro.',
     'Tras crear la contraseña se llega a Ingresar con el mensaje nuevo. Corregido en E1.'),
    ('E3 · Fabricante sin forma de completar los documentos (E1)',
     'La aprobación exigía 4 documentos verificados, pero el registro ofrecía 3 y el fabricante no podía ingresar para '
     'subir el cuarto. El prototipo tenía la misma contradicción.',
     'El registro muestra los 6 documentos y un fabricante en revisión al que se le pide información entra solo a Mi '
     'verificación y Mi cuenta. Corregido en E2.'),
    ('E4 · «Punto de producción» sin pantalla de carga (E1)',
     'El campo se mostraba, pero ninguna pantalla lo pedía.',
     'Se agregó al registro del fabricante y a Mi cuenta. Corregido en E2.'),
    ('E5 · Límite de subida del PHP local (E2)',
     'El PHP local aceptaba archivos de hasta 2 MB y los documentos de entre 2 y 10 MB fallaban.',
     'Se ajustó el arranque local y se documentó el requisito del servidor (nginx y php-fpm para 100 MB de video).'),
    ('E6 · Anticipo para una orden que no corresponde (E5)',
     'La API aceptaba un anticipo para una orden ya entregada o con anticipo; la pantalla no lo permitía, pero una llamada '
     'directa sí.',
     'El registro del anticipo aplica la misma regla que al vincular. Corregido en E6 y cubierto en OrdenesTest.'),
]
for i, (t, h, s) in enumerate(hallazgos, 1):
    parrafo(doc, f'{i}. {t}', 11, True, NOCHE, antes=6, despues=2).paragraph_format.keep_with_next = True
    parrafo_mixto(doc, [('Hallazgo detectado: ', True), (h, False)], col=TEXTO,
                  alineacion='justificado').paragraph_format.keep_with_next = True
    parrafo_mixto(doc, [('Solución y estado actual: ', True), (s, False)], col=TEXTO, alineacion='justificado')

subtitulo('Revisión general de la Fase 1 (E7 a E35, 07/12/2026)')
texto('La revisión cubrió la seguridad y los permisos de la API, las reglas obligatorias, la arquitectura del frontend, la '
      'cobertura del análisis y la coherencia de los indicadores. Se encontraron 29 hallazgos (5 de severidad alta, 14 media '
      'y 10 baja). Todos se corrigieron en cinco lotes; las pruebas pasaron de 77 a 91.')
t_tabla(['Código', 'Sev.', 'Hallazgo', 'Corrección'], [
    ['E7', 'Alta', 'El expediente enviaba al fabricante el anticipo del comprador (monto y referencia).',
     'El expediente ya no lo envía.'],
    ['E8', 'Alta', 'En la modalidad B el comprador veía el valor del fabricante y el margen de JCB al aceptar.',
     'Con la pregunta Q4 aprobada, en B el comprador ve solo su total.'],
    ['E9', 'Alta', 'El botón quedaba activo mientras guardaba: un doble clic duplicaba operaciones.',
     'El botón respeta disabled y cargando.'],
    ['E10', 'Alta', 'Límite de ingreso solo por correo e IP.',
     'Tres límites (correo con IP, cuenta con bloqueo de 15 minutos, IP) y aviso por correo.'],
    ['E11', 'Alta', 'El segundo paso sin límite por usuario y con códigos reutilizables.',
     'Cinco códigos errados, bloqueo de 15 minutos y sin reutilizar un código.'],
    ['E12', 'Media', 'Se vinculaba un anticipo de cualquier monto.', 'Solo si cubre la condición de pago.'],
    ['E13', 'Media', 'El filtro de contacto no revisaba nombre, descripción ni guía de la muestra.',
     'Se aplica también a esos campos.'],
    ['E14', 'Media', 'La carga de capacidad se calculaba de dos formas.', 'Una sola regla en ambos lugares.'],
    ['E15', 'Media', 'Errores 405, 500 y enlaces vencidos en inglés.', 'Todos responden en español.'],
    ['E16', 'Media', 'Los errores al enviar un mensaje del chat no se mostraban.', 'Se conserva el texto y se avisa.'],
    ['E17', 'Media', 'La búsqueda global no incluía órdenes ni cotizaciones.', 'Las incluye.'],
    ['E18', 'Media', 'Faltaba «Solicitar mis datos».', 'Abre un ticket de soporte.'],
    ['E19', 'Media', 'Al editar, los campos vaciados no se enviaban.', 'Se envían y se puede borrar un dato.'],
    ['E20', 'Media', 'Enlaces a pantallas que el rol no tiene y ruta del usuario anterior al ingresar.',
     'Enlaces según el menú; tras ingresar se abre el Inicio.'],
    ['E21', 'Media', 'La cascada de borrado incluía evaluaciones sin borrado lógico.', 'Evaluaciones con borrado lógico.'],
    ['E22', 'Media', 'Umbrales escritos en el código.', 'Nueve umbrales en Configuración > Reglas de operación.'],
    ['E23', 'Media', 'Estados escritos a mano en servicios y pantallas.', 'Catálogo único de estados en ambos lados.'],
    ['E24', 'Media', 'No se podía cotizar un precio con impuesto incluido.',
     'Indicador en la cotización y en cada escala; todo se calcula sin impuesto.'],
    ['E25', 'Media', 'Montos sin separador de miles en avisos y bitácora.', 'Formato único US$ 12,500.00.'],
    ['E26', 'Baja', 'Dos clics simultáneos daban error 500.', 'Respuesta 422 en español y filas bloqueadas.'],
    ['E27', 'Baja', 'Cantidades y precios muy grandes desbordaban columnas.', 'Máximos en cantidades, precios y totales.'],
    ['E28', 'Baja', 'Descargas con tildes en el nombre podían fallar.', 'Cabecera armada con makeDisposition.'],
    ['E29', 'Baja', 'Documentos guardados con la extensión declarada.', 'Extensión según el contenido real.'],
    ['E30', 'Baja', 'La lectura de conversaciones por JCB no quedaba registrada.', 'Queda en la bitácora.'],
    ['E31', 'Baja', 'La recomendación revelaba qué empresas están registradas.', 'Mensaje neutro y 20 por hora.'],
    ['E32', 'Baja', 'Se podía ingresar al almacén más que la orden.', 'Los ingresos no superan la orden.'],
    ['E33', 'Baja', 'La Papelera solo tenía usuarios y productos.', 'Suma fotos, variantes y documentos de empresas.'],
    ['E34', 'Baja', 'Detalles del frontend (pantallas cargando sin fin, límites de archivo distintos, símbolos como '
     'iconos).', 'Errores con «Reintentar», límites unificados e iconos lucide.'],
    ['E35', 'Baja', 'Unas 25 pantallas llamaban a los servicios sin pasar por un hook.', 'Toda la lógica pasa por hooks.'],
], [0.55, 0.55, 2.8, 2.6])

subtitulo('Hallazgos posteriores')
posteriores = [
    ('Etiqueta de la vigencia de invitaciones (autoayuda, etapa 1)',
     'En Configuración, «Vigencia de una invitación al equipo» en realidad definía la duración del enlace de un '
     'fabricante invitado.',
     'Se renombró a «Vigencia de la invitación a un fabricante (días)» (SQL, sección 19).'),
    ('Orden cancelada con saldo por pagar (autoayuda, etapa 2)',
     'Después de F2-1, una orden cancelada seguía mostrando saldo por pagar al fabricante y admitía pagos.',
     'Su saldo es cero y registrar un pago responde «La orden está cancelada.», con una prueba nueva.'),
    ('Acciones simultáneas sobre una solicitud de pago (F2-2, 09/12/2026)',
     'Registrar, aprobar y rechazar comprobaban el estado antes de bloquear: dos acciones a la vez podían pagar dos veces '
     'o rechazar una solicitud ya pagada.',
     'Las tres acciones bloquean la orden y la solicitud y vuelven a comprobar el estado dentro de la transacción.'),
    ('Migración de E6 que revirtió datos de E5 (entorno de desarrollo)',
     'La primera versión de la migración de E6 volvía a agregar columnas existentes y falló; al revertirla se borraron '
     'módulos y permisos de E5 del menú.',
     'Se volvió a aplicar la migración de datos de E5 (repetible) y los down de E5 y E6 ya no borran datos en uso. No se '
     'perdieron datos de operación.'),
    ('Precio con impuesto mezclado en los PDF (ajuste tras la revisión)',
     'La orden de compra, la proforma y la factura mostraban el precio con impuesto junto a un importe sin impuesto.',
     'Todo usa el precio sin impuesto congelado en la orden, que no cambia si después se modifica la tasa.'),
]
for i, (t, h, s) in enumerate(posteriores, 1):
    parrafo(doc, f'{i}. {t}', 11, True, NOCHE, antes=6, despues=2).paragraph_format.keep_with_next = True
    parrafo_mixto(doc, [('Hallazgo detectado: ', True), (h, False)], col=TEXTO,
                  alineacion='justificado').paragraph_format.keep_with_next = True
    parrafo_mixto(doc, [('Solución y estado actual: ', True), (s, False)], col=TEXTO, alineacion='justificado')

# ------------------------------------------------------------------ resultados
titulo('RESULTADOS Y CONCLUSIONES')
subtitulo('Estado del proyecto')
texto('JCB CONECTA está publicado en el servidor de desarrollo https://conecta-peru.intelectalab.com con la Fase 1 completa '
      '(E0 a E6), las correcciones E7 a E35, el diseño con la marca JCB, la autoayuda, los filtros y las tarjetas '
      'dinámicas en todas las pantallas, y las entregas F2-1 y F2-2 de la Fase 2. El cambio del menú con grupos '
      'plegables (10/12/2026) está hecho y verificado en local, pero no tiene commit ni está publicado. La base de datos '
      'está documentada hasta la sección 20 del SQL.')
subtitulo('Pendientes')
vinetas(doc, [
    ('Correo (SMTP): ', 'sin servidor SMTP los avisos, las invitaciones y la recuperación de contraseña se escriben en el '
     'log y no llegan a las personas.'),
    ('Datos legales de JCB (Q3): ', 'razón social, RUC, dirección y almacén para los PDF; mientras tanto salen como «JCB '
     'CONECTA», sin RUC ni dirección.'),
    ('Pasarela de pagos (P-43) y WhatsApp (P-50): ', 'dependen de contratos de JCB; F2-5 y F2-6 se construirán sin ellos '
     '(transferencia con voucher y WhatsApp en modo de prueba).'),
    ('Fase 2 restante: ', 'F2-3 Almacén (inspección y Kardex), F2-4 Exportación, F2-5 Membresías y publicidad y F2-6 '
     'Atención y comunicación.'),
    ('Panel temporal de diseño: ', 'sigue activo en el servidor de desarrollo; se quitará cuando JCB elija el diseño final.'),
    ('Umbrales por validar con el cliente: ', 'los de las tarjetas del comprador y el fabricante (pedido mínimo bajo hasta '
     '50 unidades, muy afín desde 70 %, precio bajo hasta US$ 5, bien calificado desde 4 estrellas, cliente activo si '
     'compró en 90 días).'),
    ('Ajustes menores conocidos: ', 'ocultar los botones de acción a los usuarios con nivel Ver en las 26 pantallas '
     'internas (hoy el servidor rechaza la acción con un mensaje), mostrar la factura de exportación al comprador y '
     'mostrar un código QR al configurar el segundo paso (hoy se muestra la clave y el enlace de configuración, pregunta '
     'Q1).'),
], col=TEXTO)
subtitulo('Conclusión')
texto('El sistema cubre el ciclo completo de una compra entre un comprador venezolano y un fabricante de Gamarra: alta y '
      'verificación de las empresas, catálogo moderado, cotización con escalas y contraoferta, chat protegido, orden con '
      'anticipo controlado y seis hitos con evidencia, recepción, almacén y envío desde Lima, pagos al fabricante con '
      'aprobación, postventa con casos y cancelaciones, e indicadores para cada rol. El acceso se controla por rol, módulo '
      'y nivel; cada parte ve solo sus datos y sus montos; cada cambio queda en la bitácora; y la base de datos se '
      'actualiza con migraciones y un SQL documentado y verificado. Cada entrega se construyó sobre un análisis aprobado y '
      'se cerró con pruebas automatizadas, recorridos en el navegador y un registro honesto de lo que no se pudo comprobar. '
      'Para pasar a producción faltan sobre todo datos y servicios externos de JCB (SMTP, datos legales y, para la Fase 2, '
      'pasarela y WhatsApp) y las entregas F2-3 a F2-6.')

os.makedirs(os.path.dirname(SALIDA), exist_ok=True)
doc.save(SALIDA)
print('ok', SALIDA, 'figuras:', FIG[0])
print('capturas:', ', '.join(USADAS))
