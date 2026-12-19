import type { CSSProperties } from 'react'
import type { Fill, Table, Worksheet } from 'exceljs'
import Image from 'next/image'
import { formatPreviewValue } from '@/documents/excel/cells'
import { excelBrand, excelTokens as tokens } from '@/documents/excel/tokens'

function color(argb?: string) {
  return argb ? `#${argb.slice(-6)}` : undefined
}

function background(fill?: Fill) {
  return fill?.type === 'pattern' && fill.pattern === 'solid' ? color(fill.fgColor?.argb) : undefined
}

export function ExcelWorksheetPreview({ sheet }: { sheet: Worksheet }) {
  const maxRows = 32
  const rowCount = Math.min(sheet.rowCount, maxRows)
  const columns = Array.from({ length: sheet.columnCount }, (_, index) => sheet.getColumn(index + 1))
  const filters = new Set<string>()
  // ExcelJS returns Table[] at runtime. Its declaration describes tuples.
  for (const table of sheet.getTables() as unknown as Array<Table & { width: number }>) {
    const start = sheet.getCell(table.ref)
    for (let index = 0; index < table.width; index++) {
      if (table.getColumn(index).filterButton) filters.add(sheet.getCell(Number(start.row), Number(start.col) + index).address)
    }
  }
  const pixelWidth = (width: number | undefined) => (width ?? tokens.width.identifier) * 7 + 5

  return <figure className="min-w-0 space-y-2">
    <div className="overflow-auto rounded-md border border-border">
      <table className="relative table-fixed border-collapse" aria-label={sheet.name} style={{
        fontFamily: `${tokens.font.family}, Arial, sans-serif`,
        color: color(tokens.color.text),
        background: color(tokens.color.background),
        width: 36 + columns.reduce((sum, column) => sum + pixelWidth(column.width), 0),
      }}>
        <colgroup>
          <col style={{ width: 36 }} />
          {columns.map((column) => <col key={column.letter} style={{ width: pixelWidth(column.width) }} />)}
        </colgroup>
        <thead className="bg-muted text-xs text-muted-foreground">
          <tr><th scope="col" aria-label="Row number" />{columns.map((column) => <th key={column.letter} scope="col" className="border border-border py-1 font-normal">{column.letter}</th>)}</tr>
        </thead>
        <tbody>
          {Array.from({ length: rowCount }, (_, index) => {
            const row = sheet.getRow(index + 1)
            return <tr key={row.number} style={{ height: (row.height ?? tokens.row.body) * 4 / 3 }}>
              <th scope="row" className="border border-border bg-muted text-xs font-normal text-muted-foreground">{row.number}</th>
              {columns.map((column) => {
                const cell = row.getCell(column.number)
                if (cell.isMerged && cell.master.address !== cell.address) return null
                let span = 1
                if (cell.isMerged) {
                  while (column.number + span <= columns.length && row.getCell(column.number + span).master.address === cell.address) span++
                }
                const style: CSSProperties = {
                  backgroundColor: background(cell.fill),
                  color: color(cell.font?.color?.argb),
                  fontSize: `${cell.font?.size ?? tokens.font.body}pt`,
                  fontWeight: cell.font?.bold ? 700 : 400,
                  textAlign: cell.alignment?.horizontal === 'center' ? 'center' : cell.alignment?.horizontal === 'right' ? 'right' : 'left',
                  borderTop: cell.border?.top ? `1px solid ${color(cell.border.top.color?.argb)}` : undefined,
                  borderBottom: cell.border?.bottom ? `1px solid ${color(cell.border.bottom.color?.argb)}` : undefined,
                }
                const hasFilter = filters.has(cell.address)
                return <td key={cell.address} colSpan={span} style={style} className="relative whitespace-pre-wrap wrap-break-word px-1.5 align-middle">
                  {row.number === 1 && column.number === 1 && sheet.getImages().length > 0 && (
                    <Image src={excelBrand.logo} alt={excelBrand.name} width={excelBrand.logoWidth} height={excelBrand.logoHeight} className="absolute top-1 left-0 max-w-none" />
                  )}
                  {cell.value && typeof cell.value === 'object' && 'hyperlink' in cell.value
                    ? <a href={cell.value.hyperlink} className="underline">{cell.value.text}</a>
                    : formatPreviewValue(cell.value, cell.numFmt)}
                  {hasFilter && <span aria-label="Filter available in Excel" className="ml-1 text-xs">▾</span>}
                </td>
              })}
            </tr>
          })}
        </tbody>
      </table>
    </div>
    <figcaption className="text-xs text-muted-foreground">
      {sheet.rowCount > maxRows ? `Previewing the first ${maxRows} worksheet rows. The download contains all ${sheet.rowCount} rows.` : `Worksheet preview · ${sheet.pageSetup.orientation} print layout`}
    </figcaption>
  </figure>
}
