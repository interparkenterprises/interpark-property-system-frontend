import { getPropertyStatementRecords, type ExportSection } from '@/lib/excelGenerator'
import type { Property, PropertyCollectionStatement } from '@/types'

export function getPropertyStatementSectionCounts(property: Property, statement: PropertyCollectionStatement) {
  const records = getPropertyStatementRecords(property, statement)
  return new Map<string, number>(Object.entries(records).map(([section, rows]) => [section, rows.length]))
}

export function toggleAllPropertyStatementSections(sections: ExportSection[], counts: ReadonlyMap<string, number>) {
  const availableSections = sections.filter((section) => counts.get(section.id) !== 0)
  const allSelected = availableSections.length > 0 && availableSections.every((section) => section.selected)
  return sections.map((section) => ({
    ...section,
    selected: counts.get(section.id) !== 0 && !allSelected,
  }))
}
