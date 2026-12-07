/**
 * Exporta filas a un archivo .xlsx. columnas: [{ titulo, valor: (fila) => valor, ancho? }]
 * exceljs se carga solo al exportar para no aumentar la carga inicial.
 */
export async function exportarExcel(nombreArchivo, hoja, columnas, filas) {
  const [{ default: ExcelJS }, { saveAs }] = await Promise.all([import('exceljs'), import('file-saver')])
  const libro = new ExcelJS.Workbook()
  const h = libro.addWorksheet(hoja)
  h.columns = columnas.map((c) => ({ header: c.titulo, width: c.ancho ?? 18 }))
  filas.forEach((f) => h.addRow(columnas.map((c) => c.valor(f))))
  h.getRow(1).font = { bold: true }
  const buffer = await libro.xlsx.writeBuffer()
  saveAs(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${nombreArchivo}.xlsx`)
}
