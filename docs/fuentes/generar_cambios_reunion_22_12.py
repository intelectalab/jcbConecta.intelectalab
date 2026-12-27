"""Genera entregables/Cambios_JCB_Conecta_Reunion_22_12.docx. Uso: python docs/fuentes/generar_cambios_reunion_22_12.py"""
from datetime import datetime
from io import BytesIO
from pathlib import Path

import pymupdf
from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor
from PIL import Image

DOCS = Path(__file__).resolve().parent.parent
A, B, P = DOCS / 'capturas/reunion-22-12', DOCS / 'capturas/reunion-22-12-v5-v8', DOCS / 'capturas/plantillas-documentos'
N, R = DOCS / 'capturas/pendientes-reunion', DOCS / 'capturas/registro-y-pagos'
T = DOCS / 'capturas/cambio-tecnologia'
G = DOCS / 'capturas/configuracion-y-diseno'
AZUL, DORADO, GRIS = RGBColor(0x1B, 0x24, 0x30), RGBColor(0x91, 0x6F, 0x3B), RGBColor(0x5C, 0x65, 0x70)
ANCHO = 17.0

d = Document()
s = d.sections[0]
s.page_width, s.page_height = Cm(21), Cm(29.7)
s.left_margin = s.right_margin = Cm(2)
s.top_margin = s.bottom_margin = Cm(2)
cp = d.core_properties
cp.author = cp.last_modified_by = 'IntelectaLab'
cp.title, cp.comments, cp.language = 'JCB CONECTA: cambios de la reunión del 22/12/2026 y posteriores', '', 'es-PE'
cp.created, cp.modified = datetime(2026, 12, 23, 12), datetime(2026, 12, 27, 12)


def fuente(estilo, tam, color=None, negrita=None):
    e = d.styles[estilo]
    e.font.name, e.font.size = 'Calibri', Pt(tam)
    rf = e.element.get_or_add_rPr().get_or_add_rFonts()
    for k in list(rf.attrib):
        if 'Theme' in k:
            del rf.attrib[k]
    for k in ('w:ascii', 'w:hAnsi', 'w:cs', 'w:eastAsia'):
        rf.set(qn(k), 'Calibri')
    if color is not None:
        e.font.color.rgb = color
    if negrita is not None:
        e.font.bold = negrita
    return e.paragraph_format


f = fuente('Normal', 11); f.space_after, f.line_spacing = Pt(6), 1.1
f = fuente('Title', 26, AZUL, True); f.space_before, f.space_after = Pt(14), Pt(2)
borde = d.styles['Title'].element.pPr.find(qn('w:pBdr'))
if borde is not None:
    d.styles['Title'].element.pPr.remove(borde)
f = fuente('Heading 1', 17, AZUL, True); f.space_before, f.space_after, f.keep_with_next = Pt(18), Pt(6), True
f = fuente('Heading 2', 12.5, DORADO, True); f.space_before, f.space_after, f.keep_with_next = Pt(10), Pt(3), True
f = fuente('Caption', 9, GRIS, False); f.space_after = Pt(10)
f = fuente('List Bullet', 11); f.space_after = Pt(3)
lang = OxmlElement('w:lang'); lang.set(qn('w:val'), 'es-PE'); d.styles['Normal'].element.rPr.append(lang)


def texto(p, t):
    """Escribe el texto; lo que va entre ** queda en negrita."""
    for i, x in enumerate(t.split('**')):
        if x:
            p.add_run(x).bold = True if i % 2 else None
    return p


def par(t): return texto(d.add_paragraph(), t)
def vin(*ts):
    for t in ts:
        texto(d.add_paragraph(style='List Bullet'), t)


def fondo(c, hexa):
    x = OxmlElement('w:shd')
    for k, v in (('val', 'clear'), ('color', 'auto'), ('fill', hexa)):
        x.set(qn('w:' + k), v)
    c._tc.get_or_add_tcPr().append(x)


def tabla(cab, filas, anchos, junta=False):
    t = d.add_table(rows=1, cols=len(cab)); t.style, t.alignment, t.autofit = 'Table Grid', WD_TABLE_ALIGNMENT.CENTER, False
    for g, w in zip(t._tbl.tblGrid.findall(qn('w:gridCol')), anchos):
        g.set(qn('w:w'), str(int(w * 567)))
    b = OxmlElement('w:tblBorders')
    for k in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
        x = OxmlElement('w:' + k)
        for a, v in (('val', 'single'), ('sz', '4'), ('space', '0'), ('color', 'D9DDE3')):
            x.set(qn('w:' + a), v)
        b.append(x)
    t._tbl.tblPr.append(b)
    for n, fila in enumerate([cab] + filas):
        r = t.rows[0] if n == 0 else t.add_row()
        pr = r._tr.get_or_add_trPr(); pr.append(OxmlElement('w:cantSplit'))
        if n == 0:
            pr.append(OxmlElement('w:tblHeader'))
        for c, v, w in zip(r.cells, fila, anchos):
            c.width = Cm(w)
            p = c.paragraphs[0]; p.paragraph_format.space_before = p.paragraph_format.space_after = Pt(3)
            p.paragraph_format.keep_with_next = junta and n < len(filas)
            texto(p, v)
            for run in p.runs:
                run.font.size = Pt(10)
                if n == 0:
                    run.bold, run.font.color.rgb = True, RGBColor(255, 255, 255)
            if n == 0:
                fondo(c, '1B2430')
    d.add_paragraph().paragraph_format.space_after = Pt(2)


nfig = 0
def recorte(ruta, caja):
    """Captura completa, o solo la zona (izquierda, arriba, derecha, abajo) en píxeles."""
    if ruta.suffix == '.pdf':  # formato de una hoja: se inserta como imagen
        return BytesIO(pymupdf.open(ruta)[0].get_pixmap(dpi=150).tobytes('png'))
    if not caja:
        return str(ruta)
    b = BytesIO(); Image.open(ruta).crop(caja).save(b, 'JPEG', quality=95); b.seek(0)
    return b


def fig(ruta, pie, ancho=14.5, caja=None):
    global nfig
    nfig += 1
    p = d.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.keep_with_next, p.paragraph_format.space_before, p.paragraph_format.space_after = True, Pt(6), Pt(3)
    p.add_run().add_picture(recorte(ruta, caja), width=Cm(ancho))
    p._p.find('.//' + qn('wp:docPr')).set('descr', pie)
    c = d.add_paragraph(f'Figura {nfig}. {pie}', style='Caption'); c.alignment = WD_ALIGN_PARAGRAPH.CENTER


def par_de_figuras(*figs):
    global nfig
    t = d.add_table(rows=1, cols=2); t.alignment, t.autofit = WD_TABLE_ALIGNMENT.CENTER, False
    t.rows[0]._tr.get_or_add_trPr().append(OxmlElement('w:cantSplit'))
    for c, (ruta, pie, caja) in zip(t.rows[0].cells, figs):
        nfig += 1
        c.width = Cm(ANCHO / 2)
        p = c.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER; p.paragraph_format.space_after = Pt(3)
        p.add_run().add_picture(recorte(ruta, caja), width=Cm(7.2))
        p._p.find('.//' + qn('wp:docPr')).set('descr', pie)
        c.add_paragraph(f'Figura {nfig}. {pie}', style='Caption').alignment = WD_ALIGN_PARAGRAPH.CENTER


def campo(p, codigo):
    for tipo, v in (('begin', None), (None, codigo), ('end', None)):
        r = p.add_run(); r.font.size, r.font.color.rgb = Pt(9), GRIS
        x = OxmlElement('w:fldChar' if tipo else 'w:instrText')
        if tipo:
            x.set(qn('w:fldCharType'), tipo)
        else:
            x.text = v
        r._r.append(x)


pie = s.footer.paragraphs[0]; pie.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = pie.add_run('JCB CONECTA · Cambios de la reunión del 22/12/2026 y posteriores · Página '); r.font.size, r.font.color.rgb = Pt(9), GRIS
campo(pie, 'PAGE')

# Encabezado
t = d.add_table(rows=1, cols=1); t.autofit, t.alignment = False, WD_TABLE_ALIGNMENT.CENTER
c = t.rows[0].cells[0]; c.width = Cm(ANCHO); fondo(c, '1B2430')
p = c.paragraphs[0]; p.paragraph_format.space_before = p.paragraph_format.space_after = Pt(8)
p.add_run().add_picture(str(DOCS.parent / 'jcb-conecta-frontend/src/assets/marca/logo-jcb.png'), width=Cm(4))
p._p.find('.//' + qn('wp:docPr')).set('descr', 'Logo de JCB')
d.add_paragraph('Cambios realizados en JCB CONECTA', style='Title')
p = par('Pedidos de la reunión de revisión del 22/12/2026 y cambios posteriores. Documento actualizado el 27/12/2026, preparado por IntelectaLab.')
p.runs[0].font.color.rgb = GRIS

par('De los once pedidos de la reunión, **diez se hicieron y están publicados** en el servidor de desarrollo, https://conecta-peru.intelectalab.com, y uno ya existía (V11). Los impuestos (V9) no se muestran hasta que JCB defina las tasas. Después de la reunión se agregaron más controles en los pagos, plantillas para los documentos y varias correcciones, también publicados. El 26/12 la plataforma pasó a su **nueva tecnología**, con las mismas pantallas y los mismos datos.')
d.add_heading('Pedidos de la reunión', 2)
tabla(['N.°', 'Pedido', 'Resultado', 'Estado'], [
    ['V1', 'Registro que dé confianza', 'Más datos y documentos obligatorios; JCB los revisa antes de aprobar', 'Publicado'],
    ['V2', 'Ficha del producto más clara', 'Secciones con título, stock por color y talla, y total estimado', 'Publicado'],
    ['V3', 'Reclamos y tickets con más datos', 'Tema, prioridad, unidades afectadas y orden relacionada', 'Publicado'],
    ['V4', 'Saber quién hizo qué en una orden', 'Historial visible para JCB, el comprador y el fabricante', 'Publicado'],
    ['V5', 'Entrar como un comprador o fabricante', '«Ver como otro usuario», solo de consulta', 'Publicado'],
    ['V6', 'Que el nombre del usuario haga algo', 'Menú con cuenta, soporte y cierre de sesión', 'Publicado'],
    ['V7', 'Carrito de compras', 'Reúne productos y pide una cotización por cada uno', 'Publicado'],
    ['V8', 'Tarjetas e íconos con enlaces', 'Los indicadores abren su detalle; íconos con color', 'Publicado'],
    ['V9', 'Impuestos de Perú y Venezuela', 'Estimado al aceptar y en la orden; JCB define las tasas', 'Publicado'],
    ['V10', 'Pago de la membresía fuera de la app', 'Enlace para pagar sin ingresar y subir el voucher', 'Publicado'],
    ['V11', 'Autoayuda en cada pantalla', 'Botón «Ayuda», arriba a la derecha', 'Ya existía'],
], [1.2, 5.0, 8.3, 2.5])
d.add_heading('Cambios posteriores', 2)
tabla(['Fecha', 'Cambio', 'Resultado', 'Estado'], [
    ['23/12', 'Plantillas para los documentos', 'Siete formatos para llenar, y qué debe tener cada documento', 'Publicado'],
    ['25/12', 'Pagos con más control', 'Dos personas por pago, sin operaciones repetidas ni pagos de más', 'Publicado'],
    ['25/12', 'Detalle y siguiente paso', 'Los nombres abren su detalle y se ve a quién le toca actuar', 'Publicado'],
    ['26/12', 'Correcciones', 'Pantallas que no abrían, direcciones, feriados y factura', 'Publicado'],
    ['26/12', 'Nueva tecnología', 'Mismas pantallas y reglas sobre una base nueva', 'Publicado'],
    ['26/12', 'Más personas y más datos', 'Ingresos simultáneos sin bloqueos y listas de JCB por páginas', 'Publicado'],
    ['27/12', 'Diseño para todos', 'El administrador publica el logo y los colores para todos', 'Publicado'],
    ['27/12', 'Configuración simple o avanzada', 'Lo de uso frecuente a la vista, y el detalle aparte', 'Publicado'],
    ['27/12', 'Alertas por páginas y ayuda en la app', 'Centro de control más liviano; la app 1.0.5 indica qué debe tener cada documento', 'Por publicar'],
], [1.5, 4.7, 7.8, 3.0], junta=True)

d.add_heading('V1. Registro de empresas', 1)
par('El registro ahora pide lo necesario para que JCB valide a cada empresa a mano antes de darle acceso.')
vin('**Los fabricantes solo ingresan con invitación de JCB.** El comprador se registra solo y espera la aprobación.',
    '**Datos personales:** documento, nombres, apellidos, cargo, teléfono, correo y país. El tipo de documento depende del país.',
    '**Se aceptan por separado** los términos, que se abren en PDF, el uso de datos personales y la veracidad de lo declarado.',
    '**Aprobación:** JCB no puede aprobar a una empresa sin verificar antes sus documentos obligatorios.',
    '**Para JCB:** el contacto y la cuenta bancaria se ven en «Evaluación de fabricantes», y la cuenta también en «Pagos y registro económico». El comprador nunca recibe la cuenta del fabricante.')
tabla(['Documento o dato', 'Comprador', 'Fabricante'], [
    ['Ficha RUC, o registro mercantil / RIF', 'Obligatorio', 'Obligatorio'],
    ['Documento del representante', 'Obligatorio', 'Obligatorio'],
    ['Carta de responsabilidad, que se descarga con los datos ya escritos', 'Obligatorio', 'Obligatorio'],
    ['Foto del local, taller o tienda', 'Opcional', 'Obligatorio'],
    ['Cuenta bancaria', 'No se pide', 'Obligatorio'],
    ['Cuenta de detracciones', 'No aplica', 'Obligatorio, o marcar que no tiene'],
], [8.0, 3.5, 5.5], junta=True)
par_de_figuras((R / '02-datos-personales.jpg', 'Datos personales de quien representa a la empresa.', (690, 150, 1270, 820)),
               (R / '08-documentos-fabricante.jpg', 'Documentos del fabricante y aceptaciones.', (680, 270, 1270, 1230)))
fig(R / '17-evaluacion.jpg', 'Evaluación: JCB ve el contacto, la cuenta y cada documento por verificar.', 14.5, (256, 0, 1366, 760))

d.add_heading('V2. Ficha del producto', 1)
par('La información está separada en secciones con título, para que el comprador encuentre rápido lo que busca.')
vin('**Stock por color y talla:** verde si hay, ámbar si queda menos que el pedido mínimo y rojo si está agotado, con el total por color.',
    '**Precios por volumen:** se resalta el precio que corresponde a la cantidad escrita.',
    '**Total estimado:** se calcula al escribir la cantidad, antes de pedir la cotización. No incluye impuestos ni envío.',
    '**Fotos:** la galería tiene flechas y contador.')
fig(A / '04-ficha-producto.jpg', 'Stock por color y talla, y precios por volumen.', 12.5, (176, 46, 1010, 882))
fig(A / '05-ficha-cotizacion.jpg', 'Total estimado para 1000 unidades.', 12.5, (176, 560, 1010, 882))

d.add_heading('V3. Reclamos y tickets', 1)
vin('**Reclamos:** indican sobre qué son, la prioridad y las unidades afectadas. JCB también puede abrirlos, desde «Reclamos y casos».',
    '**Tickets de soporte:** indican el área, la prioridad y la orden relacionada.',
    '**Filtros:** los reclamos se filtran por prioridad y los tickets por área.')
fig(A / '06-nuevo-caso.jpg', 'Reclamo abierto por JCB: 25 unidades dañadas, prioridad alta.', 6.4, (357, 54, 830, 875))
fig(A / '08-tickets.jpg', 'Tickets con área, prioridad y orden relacionada.', 12, (240, 80, 1186, 810))

d.add_heading('V4. Historial de la orden', 1)
par('La pestaña «Auditoría», que solo veía JCB, ahora es «Historial» y la ven las tres partes. Muestra cada paso con su fecha y si lo hizo JCB, el comprador o el fabricante.')
vin('Ninguna parte ve montos ni acciones internas de otra.',
    'JCB ve además la bitácora con el nombre de cada usuario.',
    'Una orden no se borra: se solicita su cancelación y queda en el historial.')
fig(A / '07-historial.jpg', 'Historial de una orden, como lo ve el comprador.', 14, (240, 60, 1160, 926))

d.add_heading('V5. Ver como otro usuario', 1)
par('El administrador puede ver la plataforma como la ve un comprador, un fabricante o alguien del equipo, para comprobar lo que le reportan.')
d.add_heading('Cómo se usa', 2)
for x in ('Pulsa tu nombre, arriba a la derecha, y elige «Ver como otro usuario». También está el botón «Ver como» en Compradores y Fabricantes.',
          'Busca a la persona y pulsa «Ver».', 'Para salir, pulsa «Volver a mi cuenta» en la franja dorada.'):
    q = d.add_paragraph(x, style='List Number'); q.paragraph_format.space_after = Pt(3)
d.add_heading('Reglas', 2)
vin('**Solo consulta:** el servidor rechaza cualquier cambio. Una cotización, un pago o una aceptación siempre son de quien los hizo.',
    '**Privacidad:** no se abren el chat ni las sesiones del usuario.',
    '**Registro:** el inicio y el fin quedan en la bitácora con el nombre del administrador. Dura 60 minutos como máximo.',
    '**Límite:** no sirve para repetir una acción, por ejemplo subir un video. Se ven el plan, el límite de duración y los productos del fabricante, pero la subida debe probarla el fabricante o JCB con una cuenta de prueba.')
fig(B / '04-ver-como-elegir.jpg', 'Elegir a quién ver.', 12, (323, 277, 957, 521))
fig(B / '05-viendo-como-fabricante.jpg', 'Inicio del fabricante, con la franja que avisa a quién se está viendo.', 15.5)

d.add_heading('V6. Menú del usuario', 1)
par('Al pulsar el nombre, arriba a la derecha, se abre un menú con los datos del usuario, «Mi cuenta y seguridad», «Ver como otro usuario» (solo el administrador), soporte y «Cerrar sesión». Funciona igual en el ancho de un celular.')
fig(B / '01-menu-usuario.jpg', 'Menú del usuario.', 6, (918, 0, 1280, 300))

d.add_heading('V8. Tarjetas e íconos con enlaces', 1)
par('Las tarjetas con una flecha en la esquina abren la pantalla de su detalle, y varias llegan ya filtradas. También se pueden pulsar las etapas del embudo comercial y los fabricantes de la red. Está en Centro de control, Reportes e Inicio.')
par('El color del ícono indica su estado: **rojo**, atender ya; **ámbar**, pendiente; **verde**, listo; **gris**, cerrado o en cero; **dorado**, informativo.')
fig(B / '02-centro-control.jpg', 'Centro de control con tarjetas que abren su detalle.', 15.5)
fig(B / '03-cotizaciones-desde-embudo.jpg', 'Cotizaciones ya filtradas por «Aceptadas», abiertas desde el embudo.', 13)

d.add_heading('V7. Carrito', 1)
par('El comprador agrega productos desde la ficha y los envía juntos. **No es una compra:** cada producto se convierte en una cotización para su fabricante, que responde con precio y plazo. Se respetan el pedido mínimo y el límite de cotizaciones del plan. También está en la app 1.0.3.')
fig(N / '01-carrito.jpg', 'Mi carrito, con la entrega y las indicaciones para todos los fabricantes.', 15.5)

d.add_heading('V9. Impuestos de Perú y Venezuela', 1)
par('Al aceptar una cotización y en la orden, el comprador ve un estimado de los impuestos de cada país. Es informativo: no cambia lo que paga a JCB, y el monto final lo determina la aduana.')
vin('**JCB debe definir las tasas** con su contador y su agente de aduana, en «Configuración». Mientras no active ninguna, el comprador no ve nada.', '**El 10 % de las imágenes es solo un ejemplo.**')
fig(N / '06-aceptar-con-impuestos.jpg', 'Impuestos estimados al aceptar. Tasas de ejemplo.', 13)

d.add_heading('V10. Pago de la membresía fuera de la plataforma', 1)
par('JCB o la propia empresa genera un enlace y lo envía a quien hará el pago. Esa persona ve el monto, transfiere y sube el voucher sin ingresar. JCB verifica el pago como siempre.')
vin('**Seguridad:** el enlace sirve una sola vez y vence a los 7 días.', '**Límite:** se copia y se envía a mano, porque falta el correo de envío, y el pago es por transferencia. Para cobrar con tarjeta hace falta una pasarela.')
fig(N / '09-pagar-sin-sesion.jpg', 'Página de pago, sin ingresar a la plataforma.', 13)

d.add_heading('V11. Autoayuda en cada pantalla', 1)
par('Ya estaba en la plataforma antes de la reunión. El botón «Ayuda», arriba a la derecha, explica para qué sirve la pantalla, los pasos de sus tareas y las preguntas frecuentes, y permite escribir a soporte. Se actualizó con los cambios de este documento.')

d.add_heading('Plantillas para los documentos', 1)
par('Para que las empresas no manden su documentación de cualquier forma, los 14 documentos de verificación indican «Qué debe tener». Los que redacta la propia empresa tienen además un formato en PDF para llenar y firmar.')
tabla(['Formato', 'Quién lo llena'], [
    ['Carta de responsabilidad', 'Fabricante y comprador, cada uno con su formato'],
    ['Autorización de uso de marca', 'El titular de la marca, si no es del fabricante'],
    ['Ficha de muestras de producto', 'Fabricante, hasta 5 productos'],
    ['Declaración de cumplimiento', 'Fabricante'],
    ['Referencias comerciales', 'Fabricante y comprador, cada uno con su formato; 3 empresas'],
], [6.5, 10.5], junta=True)
vin('**Solo con indicaciones:** los que emite otra entidad, como la ficha RUC, las constancias del banco o el RIF, y las fotos, el logo y el documento de identidad.',
    '**Dónde se ven:** al crear la cuenta y, para el fabricante, en «Mi verificación». JCB los ve en «Evaluación de fabricantes» y «Compradores», para revisar con el mismo criterio o reenviar el formato.',
    '**Límite:** el sistema no revisa el contenido del archivo. JCB sigue verificando cada documento a mano.')
fig(P / '01-registro.jpg', 'Documentos al crear la cuenta: formato para descargar y qué debe tener (captura del 23/12).', 11, (640, 125, 1185, 690))
par_de_figuras((P / '04-registro_marca.pdf', 'Autorización de uso de marca.', None), (P / '05-muestras_producto.pdf', 'Ficha de muestras de producto.', None))

d.add_heading('Pagos con más control', 1)
par('Se cerraron los casos en los que el dinero podía salir o registrarse sin el respaldo debido.')
vin('**Dos personas por pago:** en los anticipos, Finanzas verifica y otra persona autorizada confirma. En el saldo, una persona lo registra y otra lo confirma. Se ve quién hizo cada paso.',
    '**Comprobante obligatorio en los anticipos.**',
    '**Número de operación:** sirve para un solo pago a JCB, sea anticipo, saldo, membresía o publicidad. En los pagos a fabricantes tampoco se repite.',
    '**Pago observado:** JCB pide corregir un pago con un motivo que el comprador lee.',
    '**Pago al fabricante:** nunca más de lo que el comprador ya pagó, y solo con los términos aceptados.',
    '**Mercadería:** no sale ni se entrega mientras la orden tenga un saldo pendiente o por confirmar.',
    '**Límite:** la cuenta de Administrador puede hacer sola todos los pasos. Conviene crear un usuario de Gerencia que confirme.')
fig(R / '15-aprobacion.jpg', 'Anticipo verificado por Finanzas, a la espera de que otra persona lo confirme.', 15.5, (256, 50, 1366, 640))
fig(N / '12-saldo-registrado.jpg', 'Saldo registrado, por confirmar por otra persona.', 15, (240, 90, 1280, 640))

d.add_heading('Detalle a un clic y siguiente paso', 1)
vin('**Nombres que abren su detalle:** al pulsar una empresa, un producto o una orden se abre una ventana con su resumen, sin salir de la pantalla.',
    '**A quién le toca:** cada orden indica si el siguiente paso es del comprador, del fabricante o de JCB.',
    '**Chat protegido:** detecta teléfonos y correos disfrazados, por ejemplo escritos con palabras.',
    '**Avisos:** las solicitudes de cotización y las muestras también generan un correo. Se enviarán cuando se configure el correo de salida.')
fig(N / '14-ventana-empresa.jpg', 'Ventana con el resumen de un fabricante.', 9.5, (322, 40, 958, 805))

d.add_heading('Correcciones del 26/12/2026', 1)
tabla(['Qué pasaba', 'Cómo queda'], [
    ['Fabricantes, Evaluación de fabricantes y Compradores no abrían desde la versión del 25/12. Los datos no se afectaron.', 'Abren con normalidad.'],
    ['Al marcar como principal la dirección que ya lo era, la empresa se quedaba sin dirección principal.', 'La dirección se mantiene como principal.'],
    ['No se podía agregar un feriado en la fecha de uno que se había quitado.', 'El feriado vuelve, con la nueva descripción.'],
    ['La factura comercial no mostraba el RIF del comprador.', 'Muestra el RIF registrado.'],
    ['Un enlace de pago incompleto mostraba un mensaje en inglés.', 'El mensaje sale en español.'],
    ['Invitar a un fabricante sin indicar su rubro podía dar error.', 'Se puede invitar, y el rubro queda «Por definir».'],
    ['Se podía registrar la salida del almacén con el saldo del comprador pendiente. Solo se bloqueaban la entrega y los envíos consolidados.', 'La salida también se bloquea hasta que el saldo esté pagado y confirmado.'],
    ['Una membresía o una publicidad se podía pagar con un número de operación ya usado.', 'El número repetido se rechaza. Si JCB rechaza el pago o la empresa lo anula, vuelve a quedar libre.'],
    ['Dos pagos a fabricantes podían llevar el mismo número de operación.', 'El número repetido se rechaza.'],
    ['En «Seguimiento de exportación», una orden ya recibida decía que se consolidaría cuando llegara a JCB.', 'Dice «JCB está preparando su envío», en la web y en la app 1.0.4.'],
], [10.0, 7.0])

d.add_heading('Nueva tecnología de la plataforma', 1)
par('La plataforma se rehízo sobre una tecnología más actual, según el paquete de documentación del 24/12. **Está publicada en el servidor de desarrollo desde el 26/12/2026.** La versión anterior quedó guardada, por si hiciera falta volver a ella.')
tabla(['Parte', 'Antes', 'Ahora'], [
    ['Páginas web', 'React con Vite', 'Next.js'],
    ['Servidor de la aplicación', 'Laravel (PHP)', 'Node.js con TypeScript'],
    ['Base de datos', 'MySQL', 'PostgreSQL, con Redis de apoyo'],
], [6.0, 5.0, 6.0], junta=True)
vin('**Para quien la usa:** mismas pantallas, reglas y permisos. Los documentos en PDF tienen los mismos datos, con otra letra.',
    '**Alcance:** los 55 módulos y todas las funciones del servidor, incluidos los PDF y las tareas automáticas, como vencer cotizaciones y membresías.',
    '**Datos:** se copiaron de la base anterior y se compararon fila por fila: todas fueron iguales. La nueva base tiene su propio respaldo diario.',
    '**Aplicación Android:** la versión 1.0.3 siguió funcionando sin actualizarla. Se probó en un emulador.',
    '**Falta:** probar el envío real de correos y WhatsApp, y los videos pesados con muchas personas a la vez.')
fig(T / 'panel.png', 'Centro de control en la web nueva, con el mismo aspecto.', 15)

d.add_heading('Uso con muchas personas y muchos datos', 1)
par('El 26/12/2026 se midió la plataforma en el equipo de desarrollo, con una copia de los datos y los mismos límites de memoria del servidor. Con los datos de hoy, 280 personas navegando a la vez abren casi todas las pantallas en menos de un segundo. La prueba encontró cuatro límites, ya corregidos y publicados en el servidor de desarrollo.')
tabla(['Qué pasaba', 'Cómo queda'], [
    ['Si más de 10 personas ingresaban en el mismo momento, la plataforma podía dejar de responder.', 'Se probó con 60 ingresos a la vez y todos entran. El último espera unos 10 segundos.'],
    ['Mientras otros ingresaban, quien ya estaba navegando esperaba varios segundos.', 'Ya no espera: la demora no llega a una décima de segundo.'],
    ['Las búsquedas en la base se volverían lentas al crecer los datos.', 'Se agregaron 133 índices. Con 1,500 productos, la consulta del catálogo pasó de 350 a 7 milésimas de segundo.'],
    ['Las listas de JCB cargaban todos los registros de una vez.', 'Cargan una página a la vez. Los filtros, las tarjetas y la búsqueda siguen contando todos los registros.'],
], [8.5, 8.5])
par('Tamaño y tiempo de tres listas con 3,000 órdenes y 6,000 cotizaciones, para una persona:')
tabla(['Lista', 'Antes', 'Ahora'], [
    ['Cotizaciones', '3,556 KB en 0.29 s', '20 KB en 0.04 s'],
    ['Almacén, saldo', '3,146 KB en 0.50 s', '21 KB en 0.22 s'],
    ['Órdenes', '1,744 KB en 0.50 s', '11 KB en 0.06 s'],
], [6.0, 5.5, 5.5], junta=True)
vin('**Listas por páginas:** Cotizaciones, Órdenes, Planificación, Recepción, Almacén, Embalaje y envío, ADVANCE CONTROL, Pagos, Trading y Catálogo. «Exportar» descarga todo lo filtrado, no solo la página.',
    '**Tablero de Órdenes:** muestra hasta 20 por etapa, con el total de cada una.',
    '**Registros a la vez:** 100 cotizaciones y 100 aceptaciones simultáneas no se duplicaron. La misma cotización aceptada 30 veces crea una sola orden.',
    '**Aplicación Android:** no cambia ni hay que actualizarla.',
    '**Límite:** los tiempos son una referencia, porque el servidor es distinto y compartido. No se repitió la prueba con muchas personas después de poner páginas. Las alertas del Centro de control también pasan a mostrarse por páginas, por publicar.')

d.add_heading('Diseño para todos', 1)
par('El botón «Diseño» ahora aparece **solo a los administradores**, y lo que publican lo ven todas las personas.')
vin('**Vista previa:** el administrador elige logo y colores, y mientras prueba solo los ve él.',
    '**Publicar para todos:** el cambio llega a todos, también a la página de ingreso. Quien tenía la web abierta lo recibe en unos minutos.',
    '**Volver atrás:** «Descartar» deja todo como estaba y «Volver al diseño JCB» recupera el original.',
    '**Lectura:** si un color no dejaría leer los textos, se ajusta solo.',
    '**No cambia:** la app Android, los correos y los PDF conservan el diseño de JCB.')
fig(G / '03-panel-diseno.jpg', 'Panel de diseño con una vista previa.', 13)

d.add_heading('Configuración simple o avanzada', 1)
par('Las pantallas de configuración tienen dos vistas. Cada una recuerda la última que se eligió.')
tabla(['Pantalla', 'Simple', 'Avanzada agrega'], [
    ['Diseño', 'Logo y combinaciones de color', 'Cada color, menú, botones, fondo, esquinas y tamaño de letra'],
    ['Configuración', 'Parámetros de uso frecuente y feriados', 'Los demás parámetros, quién los cambió, impuestos, inspección, tramos y límites de video'],
    ['Recomendaciones', 'Cinco opciones listas', 'El peso de cada factor'],
    ['Referidos', 'Puntos', 'Vencimiento y premios'],
], [3.5, 5.5, 8.0])
fig(G / '02-configuracion-simple.jpg', 'Configuración en la vista simple.', 13)

d.add_heading('Aplicación Android', 1)
par('La versión actual es la 1.0.4. Incluye los datos nuevos del registro, los reclamos, los tickets y la cuenta bancaria, la pestaña «Historial», el carrito y los impuestos estimados. Los cambios V5, V6 y V8 son solo de la web. La versión 1.0.5 ya está preparada, por publicar: muestra qué debe tener cada documento y permite descargar los formatos también en «Mi verificación».')
vin('**Descarga:** https://conecta-peru.intelectalab.com/descargas/jcb-conecta.apk',
    '**Quien tenga la 1.0.3 puede seguir usándola:** la 1.0.4 solo corrige un texto del seguimiento de exportación.',
    '**Quien tenga la 1.0.0 o la 1.0.1 debe actualizarla:** ya no pueden crear cuentas. Se instala encima, sin desinstalar.')

d.add_heading('Pruebas realizadas', 1)
vin('**Automáticas:** 170 de 170 en el servidor de la aplicación y 75 de 75 en la app Android. La nueva tecnología tiene 128 pruebas propias, todas aprobadas.',
    '**En el navegador:** se recorrieron las pantallas de cada cambio con datos de prueba, en el equipo de desarrollo.',
    '**En el servidor de desarrollo:** se comprobó que los servicios respondan, que «Ver como» funcione con un comprador, un fabricante y un usuario interno, y que rechace los cambios. También que se descarguen los formatos y que el registro del comprador los muestre. Antes de publicar se respaldaron la base de datos y los archivos. **De V7, V9 y V10, en el servidor solo se revisaron las pantallas;** el envío del carrito, el pago por enlace y la confirmación del saldo se probaron en el equipo de desarrollo.',
    '**Correcciones del 26/12, en el servidor:** las 32 pantallas del administrador abren sin errores y con datos. Las que guardan información se probaron sin dejar registros. Se respaldaron antes la base y los archivos.',
    '**Nueva tecnología, en el servidor:** se recorrieron 80 pantallas con cuatro tipos de usuario, sin errores. Antes del cambio se comparó con la versión anterior: las consultas dieron los mismos datos.',
    '**Formularios de la nueva web:** se probaron pagos, almacén, membresías, compras y trading, publicidad, y consolidación y exportación en el equipo de desarrollo, con una copia de los datos. Se incluyeron casos que deben rechazarse, como archivos falsos o datos incompletos. De las pruebas de pagos, almacén y membresías salieron las tres correcciones de pagos y almacén de la tabla del 26/12, ya publicadas en el servidor de desarrollo.',
    '**Listas por páginas:** se recorrieron las diez listas y Reportes en el navegador, con 3,000 órdenes en el equipo de desarrollo y con los datos actuales en el servidor, sin errores. Antes de publicar se respaldaron la base y los archivos.',
    '**Diseño y configuración:** se comprobó en el servidor que solo el administrador ve el botón y que los demás no pueden publicar. La publicación para todos se probó en el equipo de desarrollo, con un comprador, Finanzas y la página de ingreso.',
    '**Reportes y Compradores:** los nueve enlaces de Reportes abren su pantalla, y los documentos de un comprador se ven y se verifican.',
    '**Sin comprobar:** estos cambios en un celular real (la app se probó en un emulador; la 1.0.5, solo con pruebas automáticas).')

d.add_heading('Lo que se necesita de JCB', 1)
tabla(['Tema', 'Qué falta'], [
    ['Carta, declaración de cumplimiento y autorización de marca', 'Son textos preliminares: JCB debe validarlos con su asesor legal.'],
    ['Términos y condiciones', 'Los textos propios de JCB para fabricantes y compradores.'],
    ['Confirmación de pagos', 'Decidir quién confirma los anticipos y los saldos, para crear su usuario de Gerencia.'],
    ['Pagos a fabricantes', 'Confirmar si una misma transferencia puede pagar varias órdenes. Hoy su número de operación solo se acepta en una.'],
    ['Datos de JCB en los PDF', 'Razón social, RUC y dirección. Mientras tanto, los documentos salen como «JCB CONECTA».'],
    ['V9. Impuestos', 'Definir las tasas de Perú y Venezuela con el contador y el agente de aduana, y activarlas en Configuración.'],
    ['V10. Pago de la membresía fuera de la app', 'Los datos de la cuenta bancaria de JCB que verá quien paga y los del correo de envío (SMTP). Si se quiere cobrar con tarjeta, elegir la pasarela.'],
], [5.5, 11.5], junta=True)

sal = DOCS / 'entregables/Cambios_JCB_Conecta_Reunion_22_12.docx'
d.save(sal)
print(sal)
