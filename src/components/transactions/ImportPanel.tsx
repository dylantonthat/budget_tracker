import { useRef, useState } from 'react'
import AppleButton from '@/components/ui/AppleButton'

type Format = 'wells-fargo' | 'chase' | 'amex' | 'discover' | 'ofx'

interface Institution {
  id: string
  name: string
  csvFormat: Format
}

const INSTITUTIONS: Institution[] = [
  { id: 'Wells Fargo', name: 'Wells Fargo', csvFormat: 'wells-fargo' },
  { id: 'Chase',       name: 'Chase',       csvFormat: 'chase' },
  { id: 'Amex',        name: 'American Express', csvFormat: 'amex' },
  { id: 'Discover',    name: 'Discover',    csvFormat: 'discover' },
]


interface Preview {
  parsed: number
  toImport: number
  skipped: number
  dateRange: { from: string; to: string } | null
  sample: Array<{ date: string; merchant: string; amount: number }>
}

type State =
  | { type: 'idle' }
  | { type: 'previewing' }
  | { type: 'preview'; preview: Preview; content: string; format: Format; institution: string }
  | { type: 'importing' }
  | { type: 'done'; imported: number; skipped: number }
  | { type: 'error'; message: string }

function formatAmount(amount: number) {
  const abs = Math.abs(amount)
  const sign = amount < 0 ? '+' : '-'
  return `${sign}$${abs.toFixed(2)}`
}

function detectFormat(filename: string, institution: Institution): Format {
  const ext = filename.split('.').pop()?.toLowerCase()
  if (ext === 'ofx' || ext === 'qfx') return 'ofx'
  return institution.csvFormat
}

export default function ImportPanel() {
  const [institution, setInstitution] = useState<Institution>(INSTITUTIONS[0])
  const [state, setState] = useState<State>({ type: 'idle' })
  const fileRef = useRef<HTMLInputElement>(null)
  const pendingFile = useRef<{ content: string; format: Format } | null>(null)

  const reset = () => {
    setState({ type: 'idle' })
    pendingFile.current = null
    if (fileRef.current) fileRef.current.value = ''
  }

  const onFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setState({ type: 'previewing' })
    const content = await file.text()
    const format = detectFormat(file.name, institution)
    pendingFile.current = { content, format }

    try {
      const res = await fetch('/api/import?preview=true', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, format, institution: institution.id }),
      })
      if (!res.ok) throw new Error(await res.text())
      const preview = await res.json() as Preview
      setState({ type: 'preview', preview, content, format, institution: institution.id })
    } catch (err) {
      setState({ type: 'error', message: err instanceof Error ? err.message : 'Failed to parse file' })
    }
  }

  const onImport = async () => {
    if (state.type !== 'preview') return
    setState({ type: 'importing' })
    try {
      const res = await fetch('/api/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: state.content, format: state.format, institution: state.institution }),
      })
      if (!res.ok) throw new Error(await res.text())
      const { imported, skipped } = await res.json() as { imported: number; skipped: number }
      setState({ type: 'done', imported, skipped })
    } catch (err) {
      setState({ type: 'error', message: err instanceof Error ? err.message : 'Import failed' })
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-caption text-ink-48 mb-4">
          Download your transaction history from your bank's website and import it here.
          Existing transactions won't be duplicated.
        </p>

        <div className="space-y-4">
          <div>
            <label className="block text-caption text-ink-48 mb-1.5">Institution</label>
            <div className="flex flex-wrap gap-2">
              {INSTITUTIONS.map((inst) => (
                <button
                  key={inst.id}
                  onClick={() => { setInstitution(inst); reset() }}
                  className={`px-3 py-1.5 rounded-pill text-caption border transition-all ${
                    institution.id === inst.id
                      ? 'bg-apple-blue text-white border-apple-blue'
                      : 'border-divider text-ink-48 hover:text-ink hover:border-ink-48'
                  }`}
                >
                  {inst.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-caption text-ink-48 mb-1.5">
              Statement file <span className="text-ink-32">(.csv, .ofx, .qfx)</span>
            </label>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.ofx,.qfx"
              onChange={onFileChange}
              disabled={state.type === 'previewing' || state.type === 'importing'}
              className="block text-caption text-ink-48 file:mr-3 file:rounded-pill file:border file:border-divider file:bg-surface-pearl file:px-3 file:py-1.5 file:text-caption file:text-ink-80 file:cursor-pointer hover:file:bg-canvas disabled:opacity-40"
            />
          </div>
        </div>
      </div>

      {state.type === 'previewing' && (
        <div className="flex items-center gap-2 text-caption text-ink-48">
          <span className="w-4 h-4 border-2 border-apple-blue border-t-transparent rounded-full animate-spin" />
          Parsing file…
        </div>
      )}

      {state.type === 'preview' && (
        <div className="rounded-xl border border-hairline bg-surface-pearl p-4 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-caption-strong font-semibold text-ink">
                {state.preview.toImport} transaction{state.preview.toImport !== 1 ? 's' : ''} ready to import
              </p>
              {state.preview.dateRange && (
                <p className="text-fine-print text-ink-48 mt-0.5">
                  {state.preview.dateRange.from} → {state.preview.dateRange.to}
                </p>
              )}
              {state.preview.skipped > 0 && (
                <p className="text-fine-print text-ink-32 mt-0.5">
                  {state.preview.skipped} already imported, skipping
                </p>
              )}
            </div>
          </div>

          {state.preview.sample.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-fine-print text-ink-32 uppercase tracking-wider">Sample</p>
              {state.preview.sample.map((row, i) => (
                <div key={i} className="flex items-center justify-between gap-4 text-caption">
                  <span className="text-ink-48 tabular-nums w-24 shrink-0">{row.date}</span>
                  <span className="text-ink flex-1 truncate">{row.merchant}</span>
                  <span className={`tabular-nums shrink-0 ${row.amount < 0 ? 'text-status-green' : 'text-ink'}`}>
                    {formatAmount(row.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <AppleButton
              size="sm"
              onClick={onImport}
              disabled={state.preview.toImport === 0}
            >
              Import {state.preview.toImport} transactions
            </AppleButton>
            <AppleButton size="sm" variant="ghost" onClick={reset}>
              Cancel
            </AppleButton>
          </div>
        </div>
      )}

      {state.type === 'importing' && (
        <div className="flex items-center gap-2 text-caption text-ink-48">
          <span className="w-4 h-4 border-2 border-apple-blue border-t-transparent rounded-full animate-spin" />
          Importing…
        </div>
      )}

      {state.type === 'done' && (
        <div className="rounded-xl border border-status-green/30 bg-status-green/5 p-4 space-y-3">
          <p className="text-caption-strong font-semibold text-ink">
            Imported {state.imported} transaction{state.imported !== 1 ? 's' : ''}
            {state.skipped > 0 && `, ${state.skipped} skipped (already existed)`}
          </p>
          <AppleButton size="sm" variant="ghost" onClick={reset}>
            Import another file
          </AppleButton>
        </div>
      )}

      {state.type === 'error' && (
        <div className="rounded-xl border border-status-red/30 bg-status-red/5 p-4 space-y-3">
          <p className="text-caption text-status-red">{state.message}</p>
          <AppleButton size="sm" variant="ghost" onClick={reset}>
            Try again
          </AppleButton>
        </div>
      )}
    </div>
  )
}
