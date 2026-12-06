'use client'

import { Download, FileStack } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Workbook } from 'exceljs'
import { ExcelWorksheetPreview } from '@/components/excel/ExcelWorksheetPreview'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { PageHeader } from '@/components/ui/page-header'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { createExcelCatalogue, excelSections, type ExcelSection } from '@/documents/excel/catalogue'
import { downloadExcelWorkbook, loadExcelBrandLogo } from '@/documents/excel/export'
import { excelTokens } from '@/documents/excel/tokens'

export default function ExcelComponentsPage() {
  const [active, setActive] = useState<ExcelSection>('foundations')
  const [includeProviders, setIncludeProviders] = useState(true)
  const [printOrientation, setPrintOrientation] = useState<'portrait' | 'landscape'>('landscape')
  const [preview, setPreview] = useState<{ key: string; workbook: Workbook }>()
  const [generated] = useState(() => new Date())
  const [previewError, setPreviewError] = useState<string>()
  const [exportError, setExportError] = useState<string>()
  const [exporting, setExporting] = useState<'example' | 'catalogue'>()
  const [attempt, setAttempt] = useState(0)
  const item = excelSections.find(({ id }) => id === active)!
  const previewKey = [active, includeProviders, printOrientation, attempt].join(':')
  const workbook = preview?.key === previewKey ? preview.workbook : undefined
  const worksheet = workbook?.worksheets[0]

  useEffect(() => {
    let cancelled = false
    const logo = active === 'cover' ? loadExcelBrandLogo() : Promise.resolve('')
    void logo.then((logoBase64) => {
      if (cancelled) return
      const workbook = createExcelCatalogue({ section: active, logoBase64, generated, includeProviders, printOrientation })
      setPreview({ key: previewKey, workbook })
    }).catch((error: unknown) => {
      if (!cancelled) setPreviewError(error instanceof Error ? error.message : 'Unable to build the worksheet.')
    })
    return () => { cancelled = true }
  }, [active, generated, includeProviders, previewKey, printOrientation])

  async function download(kind: 'example' | 'catalogue') {
    setExportError(undefined)
    setExporting(kind)
    try {
      if (kind === 'catalogue') {
        const logoBase64 = await loadExcelBrandLogo()
        const catalogue = createExcelCatalogue({ logoBase64, generated })
        await downloadExcelWorkbook(catalogue, 'Interpark', 'Excel', 'Component Catalogue')
      } else if (workbook) {
        await downloadExcelWorkbook(workbook, 'Interpark', 'Excel', item.label)
      }
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Unable to download the Excel workbook.')
    } finally {
      setExporting(undefined)
    }
  }

  return <div className="space-y-6 pb-12">
    <PageHeader
      title="Excel Components"
      description="Review Interpark’s reusable Excel workbook components and download working examples."
      actions={<Button onClick={() => void download('catalogue')} loading={exporting === 'catalogue'} disabled={Boolean(exporting)}>
        <FileStack className="size-4" />Download catalogue
      </Button>}
    />
    {exportError && <p role="alert" className="text-sm text-destructive">{exportError}</p>}
    <Tabs
      value={active}
      onValueChange={(value) => {
        setPreviewError(undefined)
        setActive(value as ExcelSection)
      }}
      className="gap-4"
    >
      <TabsList variant="line">
        {excelSections.map(({ id, label }) => <TabsTrigger key={id} value={id}>{label}</TabsTrigger>)}
      </TabsList>
      <TabsContent value={active} className="min-w-0">
        <Card>
          <CardHeader>
            <CardTitle>{item.label}</CardTitle>
            <CardDescription>{item.description}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="font-medium">Design specifications</dt>
                <dd className="text-muted-foreground">{excelTokens.font.family}, {excelTokens.font.title} pt title, {excelTokens.font.section} pt headings, {excelTokens.font.body} pt body</dd>
              </div>
              <div>
                <dt className="font-medium">Variants</dt>
                <dd className="text-muted-foreground">{item.variants}</dd>
              </div>
            </dl>
            {active === 'foundations' && <ul className="flex flex-wrap gap-4 text-sm text-muted-foreground">
              {[['Text', excelTokens.color.text], ['Background', excelTokens.color.background], ['Table headings', excelTokens.color.header], ['Borders', excelTokens.color.border]].map(([label, argb]) => (
                <li key={label} className="flex items-center gap-2"><span className="size-4 rounded-sm border border-border" style={{ backgroundColor: `#${argb.slice(2)}` }} />{label} <code>#{argb.slice(2)}</code></li>
              ))}
            </ul>}
            <div className="flex flex-wrap items-center gap-4">
              <Button variant="outline" onClick={() => void download('example')} disabled={!worksheet || Boolean(exporting)} loading={exporting === 'example'}>
                <Download className="size-4" />Download this example
              </Button>
              {active === 'collection' && <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={includeProviders} onChange={(event) => setIncludeProviders(event.target.checked)} />Include Service Providers
              </label>}
              {active === 'print' && <Select value={printOrientation} onValueChange={(value) => setPrintOrientation(value as 'portrait' | 'landscape')}>
                <SelectTrigger aria-label="Print orientation" className="w-40"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="landscape">Landscape</SelectItem><SelectItem value="portrait">Portrait</SelectItem></SelectContent>
              </Select>}
            </div>
            {previewError ? <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">
              {previewError}
              <Button variant="outline" size="sm" onClick={() => { setPreviewError(undefined); setAttempt((value) => value + 1) }}>Retry preview</Button>
            </div> : worksheet
              ? <ExcelWorksheetPreview sheet={worksheet} />
              : <p role="status" className="text-sm text-muted-foreground">Preparing worksheet preview…</p>}
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  </div>
}
