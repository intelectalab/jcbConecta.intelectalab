"""Funciones comunes para generar los documentos Word del proyecto (python-docx)."""
from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


def nuevo_documento(fuente, tamano_base=10.5):
    doc = Document()
    sec = doc.sections[0]
    sec.page_width, sec.page_height = Inches(8.5), Inches(11)
    for lado in ('left_margin', 'right_margin', 'top_margin', 'bottom_margin'):
        setattr(sec, lado, Inches(1))
    normal = doc.styles['Normal']
    normal.font.name = fuente
    normal.font.size = Pt(tamano_base)
    normal.element.rPr.rFonts.set(qn('w:eastAsia'), fuente)
    normal.paragraph_format.space_after = Pt(4)
    normal.paragraph_format.line_spacing = 1.15
    return doc


def color(hexa):
    return RGBColor.from_string(hexa)


def parrafo(doc, texto='', tamano=None, negrita=False, col=None, alineacion=None, antes=None, despues=None, cursiva=False, estilo=None):
    p = doc.add_paragraph(style=estilo) if estilo else doc.add_paragraph()
    if texto:
        r = p.add_run(texto)
        r.bold = negrita
        r.italic = cursiva
        if tamano:
            r.font.size = Pt(tamano)
        if col:
            r.font.color.rgb = color(col)
    if alineacion == 'centro':
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    elif alineacion == 'justificado':
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    if antes is not None:
        p.paragraph_format.space_before = Pt(antes)
    if despues is not None:
        p.paragraph_format.space_after = Pt(despues)
    return p


def parrafo_mixto(doc, partes, tamano=None, col=None, alineacion=None):
    """partes: lista de (texto, negrita)."""
    p = doc.add_paragraph()
    for texto, negrita in partes:
        r = p.add_run(texto)
        r.bold = negrita
        if tamano:
            r.font.size = Pt(tamano)
        if col:
            r.font.color.rgb = color(col)
    if alineacion == 'justificado':
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    return p


def numeracion_nueva(doc):
    """Numeración que empieza en 1: sin esto, Word sigue contando desde la lista anterior."""
    base = doc.styles['List Number'].element.pPr.numPr.numId.val
    lista = doc.part.numbering_part.element
    abstracto = lista.num_having_numId(base).abstractNumId.val
    num = lista.add_num(abstracto)
    num.add_lvlOverride(ilvl=0).add_startOverride(1)
    return num.numId


def vinetas(doc, items, tamano=None, col=None, numerada=False):
    estilo = 'List Number' if numerada else 'List Bullet'
    num = numeracion_nueva(doc) if numerada else None
    for it in items:
        p = doc.add_paragraph(style=estilo)
        if num:
            numPr = p._p.get_or_add_pPr().get_or_add_numPr()
            numPr.get_or_add_ilvl().val, numPr.get_or_add_numId().val = 0, num
        if isinstance(it, tuple):
            r = p.add_run(it[0])
            r.bold = True
            r2 = p.add_run(it[1])
            runs = [r, r2]
        else:
            runs = [p.add_run(it)]
        for r in runs:
            if tamano:
                r.font.size = Pt(tamano)
            if col:
                r.font.color.rgb = color(col)
        p.paragraph_format.space_after = Pt(2)


def sombrear(celda, hexa):
    tcPr = celda._tc.get_or_add_tcPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear')
    shd.set(qn('w:color'), 'auto')
    shd.set(qn('w:fill'), hexa)
    tcPr.append(shd)


def bordes_tabla(tabla, hexa='BFBFBF'):
    tblPr = tabla._tbl.tblPr
    bordes = OxmlElement('w:tblBorders')
    for lado in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
        b = OxmlElement(f'w:{lado}')
        b.set(qn('w:val'), 'single')
        b.set(qn('w:sz'), '4')
        b.set(qn('w:space'), '0')
        b.set(qn('w:color'), hexa)
        bordes.append(b)
    tblPr.append(bordes)


def tabla(doc, encabezado, filas, anchos, fondo_encabezado='004AAD', texto_encabezado='FFFFFF', tamano=9, cebra='F2F6FC'):
    t = doc.add_table(rows=1, cols=len(encabezado))
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.autofit = False
    bordes_tabla(t)
    for i, txt in enumerate(encabezado):
        c = t.rows[0].cells[i]
        c.width = Inches(anchos[i])
        sombrear(c, fondo_encabezado)
        p = c.paragraphs[0]
        r = p.add_run(txt)
        r.bold = True
        r.font.size = Pt(tamano)
        r.font.color.rgb = color(texto_encabezado)
    # El encabezado se repite si la tabla pasa a otra pagina.
    trPr = t.rows[0]._tr.get_or_add_trPr()
    rep = OxmlElement('w:tblHeader')
    rep.set(qn('w:val'), 'true')
    trPr.append(rep)
    for n, fila in enumerate(filas):
        celdas = t.add_row().cells
        for i, txt in enumerate(fila):
            c = celdas[i]
            c.width = Inches(anchos[i])
            if cebra and n % 2 == 1:
                sombrear(c, cebra)
            p = c.paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            r = p.add_run(str(txt))
            r.font.size = Pt(tamano)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)
    return t


def recuadro(doc, titulo, lineas, fondo='EFF6FF', borde='3B82F6', tamano=9.5):
    t = doc.add_table(rows=1, cols=1)
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    bordes_tabla(t, borde)
    c = t.rows[0].cells[0]
    c.width = Inches(6.5)
    sombrear(c, fondo)
    # El recuadro no se parte entre dos paginas.
    trPr = t.rows[0]._tr.get_or_add_trPr()
    trPr.append(OxmlElement('w:cantSplit'))
    p = c.paragraphs[0]
    r = p.add_run(titulo)
    r.bold = True
    r.font.size = Pt(tamano + 0.5)
    r.font.color.rgb = color('1E3A8A')
    for etiqueta, texto in lineas:
        p = c.add_paragraph()
        p.paragraph_format.space_after = Pt(2)
        r = p.add_run(etiqueta + ' ')
        r.bold = True
        r.font.size = Pt(tamano)
        r = p.add_run(texto)
        r.font.size = Pt(tamano)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)


def imagen(doc, ruta, pie, ancho=6.3, col_pie='475569'):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.keep_with_next = True
    p.add_run().add_picture(ruta, width=Inches(ancho))
    q = parrafo(doc, pie, tamano=9, col=col_pie, alineacion='centro', despues=10, cursiva=True)
    return q


def campo_pagina(parrafo_pie, prefijo='Página '):
    if prefijo:
        parrafo_pie.add_run(prefijo)
    r = parrafo_pie.add_run()
    for tipo, texto in (('begin', None), (None, 'PAGE'), ('end', None)):
        if tipo:
            f = OxmlElement('w:fldChar')
            f.set(qn('w:fldCharType'), tipo)
            r._r.append(f)
        else:
            it = OxmlElement('w:instrText')
            it.set(qn('xml:space'), 'preserve')
            it.text = texto
            r._r.append(it)


def salto_pagina(doc):
    from docx.enum.text import WD_BREAK
    doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)


def estilo_titulos(doc, fuente, col1, col2, t1=16, t2=13):
    for nombre, tam, col in (('Heading 1', t1, col1), ('Heading 2', t2, col2)):
        s = doc.styles[nombre]
        s.font.name = fuente
        s.font.size = Pt(tam)
        s.font.bold = True
        s.font.color.rgb = color(col)
        rpr = s.element.get_or_add_rPr()
        rf = rpr.find(qn('w:rFonts'))
        if rf is None:
            rf = OxmlElement('w:rFonts')
            rpr.append(rf)
        for a in ('w:ascii', 'w:hAnsi', 'w:eastAsia', 'w:cs'):
            rf.set(qn(a), fuente)
        for a in ('w:asciiTheme', 'w:hAnsiTheme', 'w:eastAsiaTheme', 'w:cstheme'):
            if rf.get(qn(a)) is not None:
                del rf.attrib[qn(a)]
        s.paragraph_format.space_before = Pt(16 if nombre == 'Heading 1' else 10)
        s.paragraph_format.space_after = Pt(6)
        s.paragraph_format.keep_with_next = True
