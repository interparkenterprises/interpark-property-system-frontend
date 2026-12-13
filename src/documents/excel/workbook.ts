import ExcelJS, { type PageSetup, type Worksheet, type Workbook } from 'exceljs'
import { excelBrand, excelTokens as tokens } from './tokens'
import { cellFont } from './cells'

export function createExcelWorkbook(title: string, created = new Date()): Workbook {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = excelBrand.name
  workbook.lastModifiedBy = excelBrand.name
  workbook.company = excelBrand.name
  workbook.title = title
  workbook.created = created
  workbook.modified = created
  workbook.properties.date1904 = false
  workbook.calcProperties.fullCalcOnLoad = true
  return workbook
}

export function addExcelWorksheet(
  workbook: Workbook,
  name: string,
  widths: readonly number[],
  { orientation = 'portrait', wide = false, printScale }: {
    orientation?: 'portrait' | 'landscape'
    wide?: boolean
    printScale?: number
  } = {},
) {
  const sheet = workbook.addWorksheet(name, {
    properties: { defaultRowHeight: tokens.row.body },
    views: [{ state: 'normal', showGridLines: false }],
    pageSetup: {
      // Excel supports A3 (8). ExcelJS serializes the code but omits it from its type union.
      paperSize: (wide ? tokens.print.a3 : tokens.print.a4) as PageSetup['paperSize'],
      orientation,
      margins: { ...tokens.print.margins },
      ...(printScale == null
        ? { fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
        : { fitToPage: false, scale: printScale }),
      showGridLines: false,
    },
    headerFooter: { oddFooter: `&L${excelBrand.name}&C${excelBrand.website}&RPage &P of &N` },
  })
  widths.forEach((width, index) => {
    const column = sheet.getColumn(index + 1)
    column.width = width
    column.font = cellFont
  })
  return sheet
}

export function freezeTableHeadings(sheet: Worksheet, row: number, identifierColumns: number) {
  sheet.views = [{ state: 'frozen', showGridLines: false, xSplit: identifierColumns, ySplit: row }]
  sheet.pageSetup.printTitlesRow = `${row}:${row}`
}

export function setPrintArea(sheet: Worksheet, lastRow: number, lastColumn: number) {
  sheet.pageSetup.printArea = `A1:${sheet.getCell(lastRow, lastColumn).address}`
}
