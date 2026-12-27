'use client'
import { useState } from 'react'
import { FileChartColumn } from 'lucide-react'
import { buildReport } from '@/lib/report'
import { usePrefs } from '@/lib/prefs'
import { errorToast, useMoney } from '@/lib/use-money'
import { monthISO } from '@/lib/utils'
import { Btn, Chip, Modal } from './kit'

const PERIODS = [[1, '1 month'], [3, '3 months'], [6, '6 months'], [12, '12 months'], [null, 'All time']] as const

/** Downloads the analytics report for the months ending at `end` (yyyy-mm). */
export function ExportReport({ end = monthISO() }: { end?: string }) {
  const { data, entries, loading } = useMoney()
  const budget = usePrefs(s => s.monthlyBudget)
  const [open, setOpen] = useState(false)
  const [months, setMonths] = useState<number | null>(3)

  const [busy, setBusy] = useState(false)

  async function download() {
    setBusy(true)
    try {
      // Loaded on demand: the PDF engine and its font are large
      const [{ default: pdfMake }, { default: fonts }] = await Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts')])
      pdfMake.addVirtualFileSystem(fonts)
      await pdfMake.createPdf(buildReport(data, { end, months, budget })).download(`money-report-${end}-${months ?? 'all'}.pdf`)
      setOpen(false)
    } catch (e) {
      errorToast(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Btn variant="soft" disabled={loading || entries.length === 0} onClick={() => setOpen(true)}><FileChartColumn />Export report</Btn>
      <Modal open={open} onClose={() => setOpen(false)} title="Export report">
        <p className="mb-3 text-sm text-muted-foreground">Charts and analysis of where your money goes. Downloads as a PDF. It shows real amounts, even when they are hidden in the app.</p>
        <p className="mb-1.5 text-xs font-semibold text-muted-foreground">Period, ending {new Date(`${end}-01T00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</p>
        <div className="mb-4 flex flex-wrap gap-2">
          {PERIODS.map(([value, label]) => <Chip key={label} active={months === value} onClick={() => setMonths(value)}>{label}</Chip>)}
        </div>
        <Btn className="w-full" disabled={busy} onClick={download}>{busy ? 'Preparing PDF…' : 'Download PDF'}</Btn>
      </Modal>
    </>
  )
}
