"""Convierte MANUAL_DE_USO.md a HTML imprimible (A4) y verifica enlaces internos e imágenes."""
import re
import sys
from pathlib import Path

import markdown

origen = Path(sys.argv[1])
destino = Path(sys.argv[2])
texto = origen.read_text(encoding="utf-8")

md = markdown.Markdown(extensions=["tables", "toc", "sane_lists", "attr_list"], output_format="html5")
cuerpo = md.convert(texto)

# Párrafos que solo contienen una imagen -> figura con pie (el texto alternativo).
def a_figura(m):
    alt, src = m.group(1), m.group(2)
    return f'<figure><img src="{src}" alt="{alt}"><figcaption>{alt}</figcaption></figure>'

cuerpo = re.sub(r'<p><img alt="([^"]*)" src="([^"]*)"\s*/?></p>', a_figura, cuerpo)

# Portada: el H1 y el párrafo siguiente.
estilo = """
@page { size: A4; margin: 18mm 16mm 18mm 16mm; }
* { box-sizing: border-box; }
body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 10.5pt; line-height: 1.5; color: #1b2430; }
h1 { font-size: 26pt; color: #1b2430; margin: 0 0 6mm; padding-bottom: 4mm; border-bottom: 3px solid #b88f51; }
h2 { font-size: 17pt; color: #1b2430; border-bottom: 2px solid #b88f51; padding-bottom: 2mm; margin-top: 0; page-break-before: always; break-before: page; }
h3 { font-size: 13pt; color: #1b2430; margin-top: 7mm; page-break-after: avoid; break-after: avoid; }
h4 { font-size: 11.5pt; color: #8a6a3a; margin-top: 6mm; page-break-after: avoid; break-after: avoid; }
a { color: #8a6a3a; text-decoration: none; }
strong { color: #1b2430; }
table { border-collapse: collapse; width: 100%; margin: 3mm 0 4mm; font-size: 9.5pt; page-break-inside: auto; }
tr { page-break-inside: avoid; break-inside: avoid; }
th { background: #1b2430; color: #fff; text-align: left; padding: 1.8mm 2.2mm; }
td { border-bottom: 1px solid #d9dde3; padding: 1.6mm 2.2mm; vertical-align: top; }
tr:nth-child(even) td { background: #f5f6f8; }
blockquote { margin: 4mm 0; padding: 2.5mm 4mm; border-left: 4px solid #b88f51; background: #faf6ef; color: #3a4350; }
blockquote p { margin: 1mm 0; }
code { font-family: Consolas, monospace; font-size: 9pt; background: #f0f1f3; padding: 0 1mm; }
figure { margin: 4mm 0 5mm; text-align: center; page-break-inside: avoid; break-inside: avoid; }
figure img { max-width: 100%; max-height: 125mm; border: 1px solid #d9dde3; border-radius: 2px; }
figcaption { font-size: 8.8pt; color: #5a6473; margin-top: 1.5mm; font-style: italic; }
hr { display: none; }
ul, ol { padding-left: 6mm; }
li { margin: 0.6mm 0; }
.portada { height: 250mm; display: flex; flex-direction: column; justify-content: center; }
.portada .marca { font-size: 11pt; letter-spacing: 0.3em; color: #b88f51; font-weight: 600; margin-bottom: 6mm; }
.portada h1 { font-size: 34pt; border-bottom: 4px solid #b88f51; }
.portada .pie { margin-top: 10mm; color: #3a4350; font-size: 11pt; }
"""

# Separar la portada: todo lo anterior al primer <h2> va en la portada (H1 + datos), salvo las notas.
partes = cuerpo.split("<h2", 1)
inicio, resto = partes[0], "<h2" + partes[1]
m = re.search(r"(<h1[^>]*>.*?</h1>)\s*(<p>.*?</p>)", inicio, re.S)
portada = (
    '<section class="portada"><div class="marca">JCB EXPORT &amp; IMPORT</div>'
    f'{m.group(1)}<div class="pie">{m.group(2)}</div></section>'
)
intro = inicio[m.end():]
# La introducción (descripción y notas) va al inicio del índice.
html = f"""<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>Manual de uso de JCB CONECTA</title>
<style>{estilo}</style></head><body>
{portada}
<div style="page-break-before: always; break-before: page;">{intro}</div>
{resto.replace('<h2', '<h2', 1)}
</body></html>"""
# El índice general (primer h2) no necesita salto extra: ya lo tiene la sección de introducción.
html = html.replace('<h2 id="indice-general">', '<h2 id="indice-general" style="page-break-before: auto; break-before: auto;">', 1)
destino.write_text(html, encoding="utf-8")

# Verificaciones
ids = set(re.findall(r'id="([^"]+)"', html))
rotos = [h for h in re.findall(r'href="#([^"]+)"', html) if h not in ids]
imgs = re.findall(r'<img[^>]+src="([^"]+)"', html)
faltan = [s for s in imgs if not (destino.parent / s).resolve().exists()]
print("anclas rotas:", rotos)
print("imagenes:", len(imgs), "faltan:", faltan)
