import AppleButton from '@/components/ui/AppleButton'
import AppleFormattedInput from '@/components/ui/AppleFormattedInput'
import AppleInput from '@/components/ui/AppleInput'
import { useIncome } from '@/hooks/useIncome'
import { useSaveFeedback } from '@/hooks/useSaveFeedback'
import { COMPENSATION_DEFAULTS } from '@/lib/compensationDefaults'
import { calcIncome } from '@/lib/income'
import type { IncomeConfig } from '@/types'
import { forwardRef, useEffect, useImperativeHandle } from 'react'
import { Controller, useForm } from 'react-hook-form'

export interface IncomeFormHandle {
  save: () => Promise<boolean>
  isValid: () => boolean
}

interface IncomeFormProps {
  year?: number
  showSubmit?: boolean
  submitLabel?: string
  onSaved?: () => void
}

const TAX_JURISDICTIONS = ['DC', 'MD', 'VA', 'NY', 'CA', 'Other'] as const
const FILING_STATUSES = [
  { value: 'single', label: 'Single' },
  { value: 'married_joint', label: 'Married filing jointly' },
] as const

function formatDate(d: string | null | undefined) {
  return d ? String(d).split('T')[0] : COMPENSATION_DEFAULTS.employmentStartDate
}

function toPercentRate(decimal: number): number {
  return Math.round(decimal * 100)
}

function toDecimalRate(percent: number): number {
  return (parseFloat(String(percent)) || 0) / 100
}

function toStoredConfig(data: IncomeConfig): IncomeConfig {
  return {
    ...data,
    effectiveTaxRate: toDecimalRate(data.effectiveTaxRate),
    rsuGrowthRate: toDecimalRate(data.rsuGrowthRate),
    salaryGrowthRate: toDecimalRate(data.salaryGrowthRate),
  }
}

function toFormDefaults(year: number, config: IncomeConfig | null): IncomeConfig {
  let merged: IncomeConfig

  if (config && config.baseSalary > 0) {
    merged = {
      ...COMPENSATION_DEFAULTS,
      ...config,
      employmentStartDate: formatDate(config.employmentStartDate),
    }
  } else if (config) {
    merged = {
      ...config,
      ...COMPENSATION_DEFAULTS,
      employmentStartDate: formatDate(config.employmentStartDate),
      birthDate: config.birthDate,
    }
  } else {
    merged = {
      id: '',
      year,
      ...COMPENSATION_DEFAULTS,
    }
  }

  return {
    ...merged,
    effectiveTaxRate: toPercentRate(merged.effectiveTaxRate),
    rsuGrowthRate: toPercentRate(merged.rsuGrowthRate),
    salaryGrowthRate: toPercentRate(merged.salaryGrowthRate ?? 0.03),
    birthDate: merged.birthDate ? String(merged.birthDate).split('T')[0] : undefined,
  }
}

const selectClass =
  'input-editable w-full appearance-none bg-canvas text-body-apple text-ink'

const IncomeForm = forwardRef<IncomeFormHandle, IncomeFormProps>(
  ({ year = new Date().getFullYear(), showSubmit = true, submitLabel = 'Save Income', onSaved }, ref) => {
    const { config, loading, save } = useIncome(year)
    const { saved, triggerSaved } = useSaveFeedback()
    const { register, control, handleSubmit, reset, watch, formState: { isSubmitting } } = useForm<IncomeConfig>()

    useEffect(() => {
      reset(toFormDefaults(year, config))
    }, [config, reset, year])

    const watched = watch()
    const stored = toStoredConfig({
      ...watched,
      year,
      id: watched.id ?? '',
    })
    const derived = calcIncome(stored)

    const taxRate = stored.effectiveTaxRate
    const baseSalary = parseFloat(String(watched.baseSalary)) || 0
    const k401 = parseFloat(String(watched.k401Contribution)) || 0
    const bonusDayOne = parseFloat(String(watched.bonusDayOne)) || 0
    const bonusAnniversary = parseFloat(String(watched.bonusAnniversary)) || 0
    const rsuAnnual = parseFloat(String(watched.rsuAnnualValue)) || 0
    const cliffMonths = parseInt(String(watched.rsuCliffMonths)) || 12

    const startDate = watched.employmentStartDate
    const monthsEmployed = startDate
      ? (() => {
          const start = new Date(startDate)
          const now = new Date()
          return (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth())
        })()
      : 0
    const beforeCliff = monthsEmployed < cliffMonths

    const fmt = (n: number) =>
      new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n)

    const onSubmit = async (data: IncomeConfig) => {
      await save({
        ...toStoredConfig(data),
        employmentStartDate: data.employmentStartDate || null,
        birthDate: data.birthDate || null,
      })
      triggerSaved()
      onSaved?.()
    }

    useImperativeHandle(ref, () => ({
      isValid: () => baseSalary > 0,
      save: () =>
        new Promise<boolean>((resolve) => {
          handleSubmit(
            async (data) => {
              await save({
                ...toStoredConfig(data),
                employmentStartDate: data.employmentStartDate || null,
                birthDate: data.birthDate || null,
              })
              resolve(true)
            },
            () => resolve(false)
          )()
        }),
    }))

    return (
      <form onSubmit={handleSubmit(onSubmit)}>
        <p className="text-caption-strong text-ink font-semibold mb-3">Tax Profile</p>
        <div className="flex flex-col sm:flex-row sm:items-end gap-3 mb-6">
          <div className="flex-shrink-0 sm:max-w-xs">
            <AppleInput
              label="Birth Date"
              type="date"
              hint="Used for age-at-FIRE calculation"
              {...register('birthDate')}
            />
          </div>
          <div className="flex-shrink-0 sm:max-w-xs">
            <AppleInput
              label="Employment Start Date"
              type="date"
              hint="Used for RSU cliff calculation"
              {...register('employmentStartDate')}
            />
          </div>
          <div className="flex-1 min-w-0 flex flex-col gap-1">
            <label className="text-caption-strong text-ink-80 font-semibold">Tax Jurisdiction</label>
            <select className={selectClass} {...register('taxJurisdiction')}>
              {TAX_JURISDICTIONS.map((j) => (
                <option key={j} value={j}>
                  {j === 'DC' ? 'Washington DC' : j}
                </option>
              ))}
            </select>
            <p className="text-fine-print text-ink-48">Where you pay income tax</p>
          </div>
          <div className="flex-1 min-w-0 flex flex-col gap-1">
            <label className="text-caption-strong text-ink-80 font-semibold">Filing Status</label>
            <select className={selectClass} {...register('filingStatus')}>
              {FILING_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <p className="text-fine-print text-ink-48">Used for tax planning estimates</p>
          </div>
          <div className="flex-shrink-0 sm:max-w-[8rem]">
            <AppleInput
              label="Effective Tax Rate"
              type="number"
              step="1"
              suffix="%"
              hint="Federal rate"
              {...register('effectiveTaxRate', { valueAsNumber: true })}
            />
          </div>
        </div>

        <p className="text-caption-strong text-ink font-semibold mb-3">Compensation</p>
        <div className="flex flex-col sm:flex-row sm:items-end gap-3 mb-6">
          <div className="flex-shrink-0">
            <Controller
              name="baseSalary"
              control={control}
              render={({ field }) => (
                <AppleFormattedInput
                  label="Base Salary"
                  prefix="$"
                  hint="Annual gross base salary"
                  value={field.value ?? 0}
                  onChange={field.onChange}
                />
              )}
            />
          </div>
          <div className="flex-shrink-0">
            <Controller
              name="bonusDayOne"
              control={control}
              render={({ field }) => (
                <AppleFormattedInput
                  label="Day-1 Bonus"
                  prefix="$"
                  hint="Paid on your first day"
                  value={field.value ?? 0}
                  onChange={field.onChange}
                />
              )}
            />
          </div>
          <div className="flex-shrink-0">
            <Controller
              name="bonusAnniversary"
              control={control}
              render={({ field }) => (
                <AppleFormattedInput
                  label="Anniversary Bonus"
                  prefix="$"
                  hint="Paid after 1-year anniversary"
                  value={field.value ?? 0}
                  onChange={field.onChange}
                />
              )}
            />
          </div>
          <div className="flex-shrink-0">
            <Controller
              name="k401Contribution"
              control={control}
              render={({ field }) => (
                <AppleFormattedInput
                  label="401k Contribution"
                  prefix="$"
                  hint="Annual pre-tax deferral"
                  value={field.value ?? 0}
                  onChange={field.onChange}
                />
              )}
            />
          </div>
        </div>

        <p className="text-caption-strong text-ink font-semibold mb-3">RSU Value</p>
        <div className="flex flex-col sm:flex-row sm:items-end gap-3 mb-4">
          <div className="flex-shrink-0">
            <Controller
              name="rsuAnnualValue"
              control={control}
              render={({ field }) => (
                <AppleFormattedInput
                  label="Annual Grant Value"
                  prefix="$"
                  hint="Total grant value per year on paper"
                  value={field.value ?? 0}
                  onChange={field.onChange}
                />
              )}
            />
          </div>
          <div className="flex-shrink-0 sm:w-32">
            <AppleInput
              label="Cliff (months)"
              type="number"
              hint="Months before any shares vest"
              {...register('rsuCliffMonths', { valueAsNumber: true })}
            />
          </div>
          <div className="flex-shrink-0 sm:w-28">
            <AppleInput
              label="Growth Rate"
              type="number"
              step="1"
              suffix="%"
              hint="For net worth projections (e.g. 5)"
              {...register('rsuGrowthRate', { valueAsNumber: true })}
            />
          </div>
          <div className="flex-shrink-0 sm:w-32">
            <AppleInput
              label="Annual Raise %"
              type="number"
              step="1"
              suffix="%"
              hint="Expected yearly salary increase"
              {...register('salaryGrowthRate', { valueAsNumber: true })}
            />
          </div>
        </div>

        <div className="flex items-center gap-3 mb-6 p-4 bg-canvas-parchment rounded-md">
          <input
            type="checkbox"
            id="includeRSU"
            className="w-4 h-4 accent-apple-blue"
            {...register('includeRSU')}
          />
          <label htmlFor="includeRSU" className="text-body-apple text-ink">
            Include RSU in monthly cash flow
          </label>
          <span className="text-caption text-ink-48 ml-2 hidden sm:inline">
            (Only after cliff; default OFF)
          </span>
        </div>

        <div className="bg-canvas-parchment rounded-md p-4 mb-6">
          <p className="text-caption-strong font-semibold text-ink mb-3">Offer Summary</p>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div>
              <p className="text-caption text-ink-48 mb-1">Recurring on paper</p>
              <p className="text-body-strong font-semibold text-ink">
                {fmt(baseSalary + rsuAnnual)}
              </p>
              <p className="text-fine-print text-ink-48">Base + RSU grant</p>
            </div>
            <div>
              <p className="text-caption text-ink-48 mb-1">FY Year 1 total</p>
              <p className="text-body-strong font-semibold text-ink">
                {fmt(baseSalary + rsuAnnual + bonusDayOne + bonusAnniversary)}
              </p>
              <p className="text-fine-print text-ink-48">Includes one-time bonuses</p>
            </div>
            <div>
              <p className="text-caption text-ink-48 mb-1">Net monthly (recurring)</p>
              <p className="text-body-strong font-semibold text-ink">
                {fmt(derived.netMonthlyBase)}
              </p>
              <p className="text-fine-print text-ink-48">Base − 401k, after tax</p>
            </div>
            <div>
              <p className="text-caption text-ink-48 mb-1">Day-1 bonus (net)</p>
              <p className="text-body-strong font-semibold text-ink">
                {fmt(bonusDayOne * (1 - taxRate))}
              </p>
            </div>
            <div>
              <p className="text-caption text-ink-48 mb-1">Anniversary bonus (net)</p>
              <p className="text-body-strong font-semibold text-ink">
                {fmt(bonusAnniversary * (1 - taxRate))}
              </p>
            </div>
            <div>
              <p className="text-caption text-ink-48 mb-1">RSU monthly cash flow</p>
              <p className="text-body-strong font-semibold text-ink">
                {beforeCliff || !watched.includeRSU
                  ? '$0'
                  : fmt(derived.rsuMonthlyCashFlow)}
              </p>
              <p className="text-fine-print text-ink-48">
                {beforeCliff
                  ? `${cliffMonths - monthsEmployed} mo until cliff`
                  : watched.includeRSU
                  ? 'Included in cash flow'
                  : 'Toggle above to include'}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
          <div>
            <p className="text-caption text-ink-48 mb-1">Taxable recurring</p>
            <p className="kpi-calculated text-sm">{fmt(baseSalary - k401)}</p>
          </div>
          <div>
            <p className="text-caption text-ink-48 mb-1">Net annual (recurring)</p>
            <p className="kpi-calculated text-sm">{fmt(derived.netAnnualBase)}</p>
          </div>
          <div>
            <p className="text-caption text-ink-48 mb-1">Safe to Spend base</p>
            <p className="kpi-calculated text-sm font-bold">{fmt(derived.netMonthlyBase)}/mo</p>
          </div>
        </div>

        {showSubmit && (
          <div className="flex items-center gap-3">
            <AppleButton type="submit" loading={isSubmitting || loading}>
              {submitLabel}
            </AppleButton>
            {saved && (
              <span className="text-caption text-kpi-green-text bg-kpi-green px-2 py-1 rounded-sm">
                Saved
              </span>
            )}
          </div>
        )}
      </form>
    )
  }
)

IncomeForm.displayName = 'IncomeForm'
export default IncomeForm
